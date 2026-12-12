from __future__ import annotations

import cv2
import numpy as np
import torch

from .image_analyzer import detect_faces_bgr
from .model_manager import ModelManager


def _feathered_ellipse_mask(h: int, w: int) -> np.ndarray:
    mask = np.zeros((h, w), dtype=np.float32)
    center = (w // 2, h // 2)
    axes = (max(4, int(w * 0.42)), max(4, int(h * 0.44)))
    cv2.ellipse(mask, center, axes, 0, 0, 360, 1.0, -1)
    k = max(15, (min(h, w) // 8) | 1)
    mask = cv2.GaussianBlur(mask, (k, k), 0)
    return np.clip(mask, 0.0, 1.0)[..., None]


def restore_faces_bgr(
    img_bgr: np.ndarray,
    model_manager: ModelManager,
    strength: int = 65,
    force_cpu: bool = False,
) -> tuple[np.ndarray, bool]:
    """
    Runs GFPGAN v1.4 on detected facial regions and blends smoothly into img_bgr
    to preserve subject identity and natural skin texture.
    """
    faces = detect_faces_bgr(img_bgr)
    if not faces or strength <= 0:
        return img_bgr, False

    descriptor, device_str = model_manager.load_model("gfpgan_v1_4", force_cpu=force_cpu)
    device = torch.device(device_str)
    use_half = (
        device_str == "cuda"
        and model_manager.hardware.supports_fp16
        and descriptor.supports_half
    )

    h, w = img_bgr.shape[:2]
    out = img_bgr.astype(np.float32)
    alpha_weight = float(np.clip(strength / 100.0, 0.0, 1.0))

    for (fx, fy, fw, fh) in faces:
        side = int(max(fw, fh) * 1.45)
        cx = fx + fw // 2
        cy = fy + fh // 2
        x1 = max(0, cx - side // 2)
        y1 = max(0, cy - side // 2)
        x2 = min(w, x1 + side)
        y2 = min(h, y1 + side)
        cw = x2 - x1
        ch = y2 - y1
        if cw < 32 or ch < 32:
            continue

        crop = img_bgr[y1:y2, x1:x2]
        crop_512 = cv2.resize(crop, (512, 512), interpolation=cv2.INTER_CUBIC)
        rgb = cv2.cvtColor(crop_512, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        # GFPGAN expects [-1, 1] normalization
        rgb_norm = (rgb - 0.5) / 0.5
        tensor = torch.from_numpy(rgb_norm.transpose(2, 0, 1)).unsqueeze(0).to(device)
        if use_half:
            tensor = tensor.half()

        with torch.no_grad():
            restored = descriptor.model(tensor)
            if isinstance(restored, (tuple, list)):
                restored = restored[0]
            restored = restored.float().squeeze(0).clamp(-1.0, 1.0)
            restored_np = ((restored.cpu().numpy().transpose(1, 2, 0) + 1.0) * 0.5 * 255.0).astype(
                np.float32
            )

        restored_bgr = cv2.cvtColor(restored_np, cv2.COLOR_RGB2BGR)
        restored_crop = cv2.resize(restored_bgr, (cw, ch), interpolation=cv2.INTER_LANCZOS4)

        mask = _feathered_ellipse_mask(ch, cw) * alpha_weight
        out[y1:y2, x1:x2] = restored_crop * mask + out[y1:y2, x1:x2] * (1.0 - mask)

    return np.clip(out, 0, 255).astype(np.uint8), True
