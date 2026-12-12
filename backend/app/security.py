from __future__ import annotations

import re
from pathlib import Path
from PIL import Image, ImageOps

from .config import Settings
from .errors import InvalidImageError
from .schemas import EnhancementOptions


ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP"}


def sanitize_filename(name: str, fallback: str = "image") -> str:
    stem = Path(name).stem if name else fallback
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", stem).strip("._-")
    return (cleaned[:80] or fallback)


def validate_magic_bytes(data: bytes) -> str:
    if len(data) < 12:
        raise InvalidImageError("Uploaded file is too small to be a valid image.")
    if data[:3] == b"\xff\xd8\xff":
        return "JPEG"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "PNG"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "WEBP"
    raise InvalidImageError(
        "Unsupported file signature. Only valid JPG, JPEG, PNG, and WebP images are allowed."
    )


def validate_and_inspect_image(
    data: bytes,
    filename: str,
    settings: Settings,
) -> tuple[int, int, str, int]:
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(data) == 0:
        raise InvalidImageError("Uploaded file is empty.")
    if len(data) > max_bytes:
        raise InvalidImageError(
            f"File exceeds the {settings.max_upload_mb} MB upload limit."
        )

    ext = Path(filename or "").suffix.lower()
    if ext and ext not in ALLOWED_EXTENSIONS:
        raise InvalidImageError(
            f"Unsupported extension '{ext}'. Allowed formats: JPG, JPEG, PNG, WebP."
        )

    validate_magic_bytes(data)

    from io import BytesIO

    old_max = Image.MAX_IMAGE_PIXELS
    Image.MAX_IMAGE_PIXELS = settings.max_input_pixels
    try:
        with Image.open(BytesIO(data)) as img:
            img.verify()
        with Image.open(BytesIO(data)) as img:
            fmt = (img.format or "").upper()
            if fmt not in ALLOWED_PIL_FORMATS:
                raise InvalidImageError(f"Unsupported image format '{fmt}'.")
            transposed = ImageOps.exif_transpose(img)
            width, height = transposed.size
            if width < 16 or height < 16:
                raise InvalidImageError("Image dimensions must be at least 16x16 pixels.")
            if width * height > settings.max_input_pixels:
                raise InvalidImageError(
                    f"Image exceeds maximum allowed input resolution ({settings.max_input_pixels:,} pixels)."
                )
            return width, height, fmt, len(data)
    except InvalidImageError:
        raise
    except Image.DecompressionBombError as exc:
        raise InvalidImageError("Image exceeds decompression safety limits.") from exc
    except Exception as exc:
        raise InvalidImageError(f"Corrupted or unreadable image file: {exc}") from exc
    finally:
        Image.MAX_IMAGE_PIXELS = old_max


def compute_target_dimensions(
    orig_w: int,
    orig_h: int,
    options: EnhancementOptions,
    settings: Settings,
) -> tuple[int, int]:
    mode = options.upscale_mode
    aspect = orig_w / orig_h
    is_landscape = orig_w >= orig_h

    if mode == "2x":
        target_w, target_h = orig_w * 2, orig_h * 2
    elif mode == "3x":
        target_w, target_h = orig_w * 3, orig_h * 3
    elif mode == "4x":
        target_w, target_h = orig_w * 4, orig_h * 4
    elif mode in ("1080p", "2k", "4k"):
        bounds = {
            "1080p": (1920, 1080),
            "2k": (2560, 1440),
            "4k": (3840, 2160),
        }[mode]
        box_w, box_h = bounds if is_landscape else (bounds[1], bounds[0])
        scale = min(box_w / orig_w, box_h / orig_h)
        target_w = max(16, int(round(orig_w * scale)))
        target_h = max(16, int(round(orig_h * scale)))
    elif mode == "custom":
        cw = options.custom_width
        ch = options.custom_height
        if cw is None and ch is None:
            raise InvalidImageError("Custom resolution requires width and/or height.")
        if options.preserve_aspect_ratio:
            if cw is not None and ch is not None:
                scale = min(cw / orig_w, ch / orig_h)
                target_w = max(16, int(round(orig_w * scale)))
                target_h = max(16, int(round(orig_h * scale)))
            elif cw is not None:
                target_w = cw
                target_h = max(16, int(round(cw / aspect)))
            else:
                assert ch is not None
                target_h = ch
                target_w = max(16, int(round(ch * aspect)))
        else:
            target_w = cw if cw is not None else orig_w
            target_h = ch if ch is not None else orig_h
    else:
        raise InvalidImageError(f"Unsupported upscale mode: {mode}")

    if (
        target_w > settings.max_output_dimension
        or target_h > settings.max_output_dimension
    ):
        raise InvalidImageError(
            f"Target dimensions {target_w}x{target_h} exceed maximum allowed dimension ({settings.max_output_dimension}px)."
        )
    if target_w * target_h > settings.max_output_pixels:
        raise InvalidImageError(
            f"Target output ({target_w * target_h:,} px) exceeds maximum allowed output pixels ({settings.max_output_pixels:,})."
        )
    return target_w, target_h
