from __future__ import annotations

from io import BytesIO
from PIL import Image
import pytest

from app.config import Settings
from app.errors import InvalidImageError
from app.schemas import EnhancementOptions
from app.security import compute_target_dimensions, sanitize_filename, validate_and_inspect_image


def _make_png_bytes(w: int, h: int) -> bytes:
    img = Image.new("RGB", (w, h), color=(40, 80, 50))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_validate_rejects_malicious_payload(tmp_path):
    settings = Settings(models_dir=tmp_path / "models", temp_dir=tmp_path / "temp")
    with pytest.raises(InvalidImageError):
        validate_and_inspect_image(b"#!/bin/sh\nrm -rf /\n", "evil.png", settings)


def test_validate_accepts_valid_png(tmp_path):
    settings = Settings(models_dir=tmp_path / "models", temp_dir=tmp_path / "temp")
    raw = _make_png_bytes(120, 80)
    w, h, fmt, size = validate_and_inspect_image(raw, "photo.png", settings)
    assert (w, h, fmt) == (120, 80, "PNG")
    assert size == len(raw)


def test_4k_landscape_and_portrait_preserve_aspect_without_cropping(tmp_path):
    settings = Settings(models_dir=tmp_path / "models", temp_dir=tmp_path / "temp")
    opts = EnhancementOptions(upscale_mode="4k")

    # Landscape 16:9 -> fits 3840x2160
    lw, lh = compute_target_dimensions(960, 540, opts, settings)
    assert (lw, lh) == (3840, 2160)

    # Portrait 2:3 -> fits within 2160x3840
    pw, ph = compute_target_dimensions(600, 900, opts, settings)
    assert pw <= 2160 and ph <= 3840
    assert abs((pw / ph) - (600 / 900)) < 0.01

    # Square 1:1 -> fits 2160x2160 inside 3840x2160
    sw, sh = compute_target_dimensions(512, 512, opts, settings)
    assert (sw, sh) == (2160, 2160)


def test_sanitize_filename():
    assert sanitize_filename("../../etc/passwd.png") == "passwd"
    assert sanitize_filename("my photo (1).jpg") == "my_photo_1"
