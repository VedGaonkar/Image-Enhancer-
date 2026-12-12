from __future__ import annotations

import math
import time
from io import BytesIO
from pathlib import Path
from typing import Callable

import cv2
import numpy as np
import torch
from PIL import Image, ImageOps
from spandrel import ImageModelDescriptor

from ..config import Settings
from ..errors import InvalidImageError
from ..schemas import EnhancementOptions, ImageMetrics
from ..security import compute_target_dimensions
from .face_restorer import restore_faces_bgr
from .image_analyzer import analyze_image_bgr
from .model_manager import ModelManager
from .model_registry import MODEL_REGISTRY


ProgressCallback = Callable[[str, int, float, str], None]
ControlCheck = Callable[[], None]


class JobCancelledError(Exception):
    pass


def _pad_to_multiple(tensor: torch.Tensor, multiple: int, min_size: int) -> tuple[torch.Tensor, int, int]:
    _, _, h, w = tensor.shape
    target_h = max(min_size, int(math.ceil(h / multiple) * multiple))
    target_w = max(min_size, int(math.ceil(w / multiple) * multiple))
    pad_h = target_h - h
    pad_w = target_w - w
    if pad_h > 0 or pad_w > 0:
        tensor = torch.nn.functional.pad(tensor, (0, pad_w, 0, pad_h), mode="reflect")
    return tensor, h, w


def _run_tiled_inference(
    img_bgr: np.ndarray,
    descriptor: ImageModelDescriptor,
    device_str: str,
    use_half: bool,
    tile_size: int,
    tile_pad: int,
    on_tile_progress: Callable[[int, int], None] | None = None,
    control_check: ControlCheck | None = None,
) -> np.ndarray:
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    h, w, _ = img_rgb.shape
    scale = descriptor.scale
    out_h, out_w = h * scale, w * scale
    output = np.zeros((out_h, out_w, 3), dtype=np.float32)

    size_req = getattr(descriptor, "size_requirements", None)
    multiple = max(1, int(getattr(size_req, "multiple_of", 1) or 1))
    min_size = max(1, int(getattr(size_req, "minimum", 1) or 1))

    device = torch.device(device_str)
    tiles_x = max(1, math.ceil(w / tile_size))
    tiles_y = max(1, math.ceil(h / tile_size))
    total_tiles = tiles_x * tiles_y
    done_tiles = 0

    for y in range(tiles_y):
        for x in range(tiles_x):
            if control_check is not None:
                control_check()

            ofs_x = x * tile_size
            ofs_y = y * tile_size

            in_start_x = ofs_x
            in_end_x = min(ofs_x + tile_size, w)
            in_start_y = ofs_y
            in_end_y = min(ofs_y + tile_size, h)

            pad_start_x = max(in_start_x - tile_pad, 0)
            pad_end_x = min(in_end_x + tile_pad, w)
            pad_start_y = max(in_start_y - tile_pad, 0)
            pad_end_y = min(in_end_y + tile_pad, h)

            tile_np = img_rgb[pad_start_y:pad_end_y, pad_start_x:pad_end_x, :]
            tile_t = torch.from_numpy(tile_np.transpose(2, 0, 1)).unsqueeze(0).to(device)
            if use_half:
                tile_t = tile_t.half()

            padded_t, orig_th, orig_tw = _pad_to_multiple(tile_t, multiple, min_size)

            with torch.no_grad():
                out_t = descriptor(padded_t)
                out_t = out_t[:, :, : orig_th * scale, : orig_tw * scale]
                out_tile = out_t.float().squeeze(0).clamp(0.0, 1.0).cpu().numpy().transpose(1, 2, 0)

            out_start_x = in_start_x * scale
            out_end_x = in_end_x * scale
            out_start_y = in_start_y * scale
            out_end_y = in_end_y * scale

            tile_crop_x0 = (in_start_x - pad_start_x) * scale
            tile_crop_x1 = tile_crop_x0 + (in_end_x - in_start_x) * scale
            tile_crop_y0 = (in_start_y - pad_start_y) * scale
            tile_crop_y1 = tile_crop_y0 + (in_end_y - in_start_y) * scale

            output[out_start_y:out_end_y, out_start_x:out_end_x, :] = out_tile[
                tile_crop_y0:tile_crop_y1, tile_crop_x0:tile_crop_x1, :
            ]

            done_tiles += 1
            if on_tile_progress is not None:
                on_tile_progress(done_tiles, total_tiles)

    out_uint8 = np.clip(output * 255.0, 0, 255).astype(np.uint8)
    return cv2.cvtColor(out_uint8, cv2.COLOR_RGB2BGR)


def _apply_pre_conditioning(img_bgr: np.ndarray, options: EnhancementOptions) -> np.ndarray:
    work = img_bgr.copy()

    # JPEG de-blocking / smoothing before super-resolution
    if options.jpeg_artifact_removal > 0:
        strength = options.jpeg_artifact_removal / 100.0
        sigma_color = 12.0 + 38.0 * strength
        sigma_space = 4.0 + 5.0 * strength
        filtered = cv2.bilateralFilter(work, d=5, sigmaColor=sigma_color, sigmaSpace=sigma_space)
        work = cv2.addWeighted(work, 1.0 - 0.55 * strength, filtered, 0.55 * strength, 0)

    # Edge-preserving denoising
    if options.noise_reduction > 0:
        nr = options.noise_reduction / 100.0
        h_val = 2.5 + 8.5 * nr
        denoised = cv2.fastNlMeansDenoisingColored(work, None, h_val, h_val, 7, 17)
        blend = min(0.85, 0.25 + 0.6 * nr)
        work = cv2.addWeighted(work, 1.0 - blend, denoised, blend, 0)

    # Low-light luminance recovery (Lab L-channel only to protect colors)
    if options.low_light_enhancement > 0:
        ll = options.low_light_enhancement / 100.0
        lab = cv2.cvtColor(work, cv2.COLOR_BGR2LAB)
        l_ch, a_ch, b_ch = cv2.split(lab)
        l_norm = l_ch.astype(np.float32) / 255.0
        gamma = max(0.55, 1.0 - 0.42 * ll)
        l_lift = np.power(l_norm, gamma)
        # Blend shadows softly
        l_out = np.clip((l_norm * (1.0 - 0.75 * ll) + l_lift * (0.75 * ll)) * 255.0, 0, 255).astype(
            np.uint8
        )
        work = cv2.cvtColor(cv2.merge([l_out, a_ch, b_ch]), cv2.COLOR_LAB2BGR)

    # Mild blur recovery via edge-aware pre-sharpening
    if options.blur_reduction > 0:
        br = options.blur_reduction / 100.0
        blurred = cv2.GaussianBlur(work, (0, 0), sigmaX=1.0)
        work = cv2.addWeighted(work, 1.0 + 0.35 * br, blurred, -0.35 * br, 0)

    return work


def _match_color_lab(source_bgr: np.ndarray, target_bgr: np.ndarray) -> np.ndarray:
    """Matches target's a/b chromatic statistics to source_bgr while keeping target luminance."""
    src_small = cv2.resize(
        source_bgr,
        (min(512, target_bgr.shape[1]), min(512, target_bgr.shape[0])),
        interpolation=cv2.INTER_AREA,
    )
    tgt_small = cv2.resize(
        target_bgr,
        (src_small.shape[1], src_small.shape[0]),
        interpolation=cv2.INTER_AREA,
    )
    src_lab = cv2.cvtColor(src_small, cv2.COLOR_BGR2LAB).astype(np.float32)
    tgt_lab_full = cv2.cvtColor(target_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    tgt_lab_small = cv2.cvtColor(tgt_small, cv2.COLOR_BGR2LAB).astype(np.float32)

    for ch in (1, 2):
        s_mean, s_std = src_lab[:, :, ch].mean(), max(1e-3, src_lab[:, :, ch].std())
        t_mean, t_std = tgt_lab_small[:, :, ch].mean(), max(1e-3, tgt_lab_small[:, :, ch].std())
        tgt_lab_full[:, :, ch] = (tgt_lab_full[:, :, ch] - t_mean) * (s_std / t_std) + s_mean

    tgt_lab_full = np.clip(tgt_lab_full, 0, 255).astype(np.uint8)
    return cv2.cvtColor(tgt_lab_full, cv2.COLOR_LAB2BGR)


def _apply_post_finishing(
    orig_bgr: np.ndarray,
    enhanced_bgr: np.ndarray,
    options: EnhancementOptions,
) -> np.ndarray:
    th, tw = enhanced_bgr.shape[:2]
    work = enhanced_bgr

    # Blend strength against clean Lanczos baseline
    if options.strength < 100:
        alpha = float(np.clip(options.strength / 100.0, 0.0, 1.0))
        baseline = cv2.resize(orig_bgr, (tw, th), interpolation=cv2.INTER_LANCZOS4)
        work = cv2.addWeighted(baseline, 1.0 - alpha, work, alpha, 0)

    if options.color_preservation:
        work = _match_color_lab(orig_bgr, work)

    # Texture micro-contrast & luminance-only unsharp mask (prevents color halos)
    if options.texture_enhancement > 0 or options.sharpening > 0:
        lab = cv2.cvtColor(work, cv2.COLOR_BGR2LAB)
        l_ch, a_ch, b_ch = cv2.split(lab)

        if options.texture_enhancement > 0:
            te = options.texture_enhancement / 100.0
            clahe = cv2.createCLAHE(clipLimit=1.0 + 1.4 * te, tileGridSize=(8, 8))
            l_clahe = clahe.apply(l_ch)
            l_ch = cv2.addWeighted(l_ch, 1.0 - 0.35 * te, l_clahe, 0.35 * te, 0)

        if options.sharpening > 0:
            sh = options.sharpening / 100.0
            blur_l = cv2.GaussianBlur(l_ch, (0, 0), sigmaX=1.15)
            l_ch = cv2.addWeighted(l_ch, 1.0 + 0.55 * sh, blur_l, -0.55 * sh, 0)

        work = cv2.cvtColor(cv2.merge([l_ch, a_ch, b_ch]), cv2.COLOR_LAB2BGR)

    return work


def _select_model_id(
    options: EnhancementOptions,
    analysis_model_id: str,
    target_scale: float,
) -> str:
    if options.model_id != "auto":
        return options.model_id

    preset = options.preset
    if preset == "anime":
        return "realesrgan_anime_6b"
    if preset == "old_photo":
        return "swinir_realsr_x4" if "swinir_realsr_x4" in MODEL_REGISTRY else "realesrgan_x4plus"
    if preset == "text_doc":
        return "realesr_general_x4v3"
    if preset in ("general", "portrait", "product"):
        return "realesrgan_x2plus" if target_scale <= 2.15 else "realesrgan_x4plus"

    return analysis_model_id


def run_enhancement_pipeline(
    input_path: Path,
    output_path: Path,
    options: EnhancementOptions,
    settings: Settings,
    model_manager: ModelManager,
    on_progress: ProgressCallback,
    control_check: ControlCheck | None = None,
) -> tuple[ImageMetrics, dict]:
    started = time.perf_counter()

    # Stage 1: Analysing image
    on_progress("Analysing image", 1, 5.0, "Inspecting resolution, sharpness, noise, and faces...")
    if control_check:
        control_check()

    raw_bytes = input_path.read_bytes()
    with Image.open(BytesIO(raw_bytes)) as pil_raw:
        exif_bytes = pil_raw.info.get("exif") if options.preserve_metadata else None
        icc_bytes = pil_raw.info.get("icc_profile") if options.preserve_metadata else None
        pil_img = ImageOps.exif_transpose(pil_raw)
        has_alpha = pil_img.mode in ("RGBA", "LA") or (
            pil_img.mode == "P" and "transparency" in pil_img.info
        )
        alpha_channel: np.ndarray | None = None
        if has_alpha:
            rgba = pil_img.convert("RGBA")
            np_rgba = np.array(rgba)
            alpha_channel = np_rgba[:, :, 3]
            bgr = cv2.cvtColor(np_rgba[:, :, :3], cv2.COLOR_RGB2BGR)
        else:
            rgb = pil_img.convert("RGB")
            bgr = cv2.cvtColor(np.array(rgb), cv2.COLOR_RGB2BGR)

    orig_h, orig_w = bgr.shape[:2]
    target_w, target_h = compute_target_dimensions(orig_w, orig_h, options, settings)
    target_scale = max(target_w / orig_w, target_h / orig_h)

    analysis = analyze_image_bgr(bgr, target_scale=target_scale)
    effective_opts = options.model_copy()
    if options.auto_enhance:
        if options.preset == "auto":
            effective_opts.noise_reduction = max(options.noise_reduction, analysis.suggested_noise_reduction)
            effective_opts.jpeg_artifact_removal = max(
                options.jpeg_artifact_removal, analysis.suggested_jpeg_removal
            )
            if options.low_light_enhancement == 0 and analysis.suggested_low_light > 0:
                effective_opts.low_light_enhancement = analysis.suggested_low_light
            if analysis.suggested_face_restoration and not options.face_restoration:
                effective_opts.face_restoration = True

    selected_model_id = _select_model_id(effective_opts, analysis.suggested_model_id, target_scale)
    model_spec = MODEL_REGISTRY[selected_model_id]

    # Stage 2: Reducing noise
    on_progress("Reducing noise", 2, 20.0, "Applying edge-preserving noise and artifact conditioning...")
    if control_check:
        control_check()
    conditioned_bgr = _apply_pre_conditioning(bgr, effective_opts)

    # Stage 3: Reconstructing details (Real AI inference)
    on_progress(
        "Reconstructing details",
        3,
        30.0,
        f"Loading {model_spec.name} and running tiled super-resolution...",
    )
    descriptor, device_str = model_manager.load_model(selected_model_id)
    tile_size = model_manager.hardware.recommended_tile_size
    use_half = (
        device_str == "cuda"
        and model_manager.hardware.supports_fp16
        and descriptor.supports_half
    )

    def _tile_cb(done: int, total: int) -> None:
        pct = 30.0 + (done / max(1, total)) * 46.0
        on_progress(
            "Reconstructing details",
            3,
            pct,
            f"Neural tile {done}/{total} ({model_spec.name} · {device_str.upper()})",
        )

    try:
        sr_bgr = _run_tiled_inference(
            conditioned_bgr,
            descriptor=descriptor,
            device_str=device_str,
            use_half=use_half,
            tile_size=tile_size,
            tile_pad=settings.tile_pad,
            on_tile_progress=_tile_cb,
            control_check=control_check,
        )
    except torch.cuda.OutOfMemoryError:
        torch.cuda.empty_cache()
        on_progress(
            "Reconstructing details",
            3,
            35.0,
            "VRAM tile limit reached — retrying with smaller tiles...",
        )
        try:
            sr_bgr = _run_tiled_inference(
                conditioned_bgr,
                descriptor=descriptor,
                device_str=device_str,
                use_half=use_half,
                tile_size=max(128, tile_size // 2),
                tile_pad=16,
                on_tile_progress=_tile_cb,
                control_check=control_check,
            )
        except torch.cuda.OutOfMemoryError:
            torch.cuda.empty_cache()
            on_progress(
                "Reconstructing details",
                3,
                35.0,
                "Falling back to CPU inference for memory safety...",
            )
            descriptor, device_str = model_manager.load_model(selected_model_id, force_cpu=True)
            sr_bgr = _run_tiled_inference(
                conditioned_bgr,
                descriptor=descriptor,
                device_str="cpu",
                use_half=False,
                tile_size=256,
                tile_pad=16,
                on_tile_progress=_tile_cb,
                control_check=control_check,
            )

    # Stage 4: Upscaling resolution (Face restoration + Exact target sizing)
    on_progress("Upscaling resolution", 4, 80.0, "Fitting target resolution & facial restoration...")
    if control_check:
        control_check()

    face_used = False
    if effective_opts.face_restoration:
        try:
            sr_bgr, face_used = restore_faces_bgr(
                sr_bgr,
                model_manager=model_manager,
                strength=effective_opts.face_restoration_strength,
                force_cpu=(device_str == "cpu"),
            )
        except Exception:
            # Keep super-resolved frame if face restoration weights are not present
            face_used = False

    if sr_bgr.shape[1] != target_w or sr_bgr.shape[0] != target_h:
        interp = (
            cv2.INTER_AREA
            if (target_w < sr_bgr.shape[1] and target_h < sr_bgr.shape[0])
            else cv2.INTER_LANCZOS4
        )
        sr_bgr = cv2.resize(sr_bgr, (target_w, target_h), interpolation=interp)

    # Stage 5: Finalising output
    on_progress("Finalising output", 5, 92.0, "Applying chromatic lock, micro-contrast & encoding...")
    if control_check:
        control_check()

    final_bgr = _apply_post_finishing(bgr, sr_bgr, effective_opts)
    final_rgb = cv2.cvtColor(final_bgr, cv2.COLOR_BGR2RGB)

    if alpha_channel is not None and options.output_format in ("png", "webp"):
        alpha_up = cv2.resize(alpha_channel, (target_w, target_h), interpolation=cv2.INTER_LANCZOS4)
        out_pil = Image.fromarray(np.dstack([final_rgb, alpha_up]), mode="RGBA")
    else:
        out_pil = Image.fromarray(final_rgb, mode="RGB")

    save_kwargs: dict = {}
    if icc_bytes:
        save_kwargs["icc_profile"] = icc_bytes
    if exif_bytes and options.output_format in ("jpg", "webp"):
        save_kwargs["exif"] = exif_bytes

    fmt = options.output_format
    if fmt == "png":
        out_pil.save(output_path, format="PNG", compress_level=4, **save_kwargs)
    elif fmt == "jpg":
        if out_pil.mode != "RGB":
            out_pil = out_pil.convert("RGB")
        out_pil.save(
            output_path,
            format="JPEG",
            quality=options.quality,
            subsampling=0 if options.quality >= 92 else 1,
            optimize=True,
            **save_kwargs,
        )
    elif fmt == "webp":
        out_pil.save(
            output_path,
            format="WEBP",
            quality=options.quality,
            lossless=(options.quality == 100),
            method=4,
            **save_kwargs,
        )
    else:
        raise InvalidImageError(f"Unsupported output format: {fmt}")

    elapsed_ms = int((time.perf_counter() - started) * 1000)
    orig_px = orig_w * orig_h
    enh_px = target_w * target_h
    metrics = ImageMetrics(
        original_width=orig_w,
        original_height=orig_h,
        enhanced_width=target_w,
        enhanced_height=target_h,
        original_size_bytes=len(raw_bytes),
        enhanced_size_bytes=output_path.stat().st_size,
        original_megapixels=round(orig_px / 1_000_000, 2),
        enhanced_megapixels=round(enh_px / 1_000_000, 2),
        upscale_multiplier=round(math.sqrt(enh_px / orig_px), 2),
        pixel_increase_percent=round(((enh_px - orig_px) / orig_px) * 100.0, 1),
        processing_time_ms=elapsed_ms,
        model_used=selected_model_id,
        model_display_name=model_spec.name,
        face_restoration_used=face_used,
        output_format=fmt,
        device_used=device_str,
    )

    on_progress("Finalising output", 5, 100.0, "Enhancement complete.")
    return metrics, analysis.to_dict()
