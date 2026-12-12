from __future__ import annotations

from pathlib import Path
from PIL import Image
import numpy as np
import pytest

from app.config import get_settings
from app.errors import ModelUnavailableError
from app.schemas import EnhancementOptions
from app.services.model_manager import ModelManager
from app.services.upscaler import run_enhancement_pipeline


def _create_test_image(path: Path, size=(96, 64)) -> None:
    arr = np.zeros((size[1], size[0], 3), dtype=np.uint8)
    arr[:, : size[0] // 2] = [60, 110, 80]
    arr[:, size[0] // 2 :] = [210, 200, 180]
    Image.fromarray(arr, mode="RGB").save(path, format="PNG")


def test_missing_model_never_fakes_enhancement(tmp_path):
    settings = get_settings().model_copy(
        update={
            "models_dir": tmp_path / "empty_models",
            "temp_dir": tmp_path / "temp",
            "auto_download_models": False,
        }
    )
    settings.models_dir.mkdir(parents=True, exist_ok=True)
    settings.temp_dir.mkdir(parents=True, exist_ok=True)

    inp = tmp_path / "in.png"
    out = tmp_path / "out.png"
    _create_test_image(inp)

    mm = ModelManager(settings)
    opts = EnhancementOptions(upscale_mode="4x", model_id="realesrgan_x4plus", auto_enhance=False)

    with pytest.raises(ModelUnavailableError):
        run_enhancement_pipeline(
            inp,
            out,
            opts,
            settings,
            mm,
            on_progress=lambda *_args: None,
        )


def test_real_ai_upscaling_when_model_present(tmp_path):
    settings = get_settings()
    mm = ModelManager(settings)
    if not mm.is_downloaded("realesr_general_x4v3") and not mm.is_downloaded("realesrgan_x4plus"):
        pytest.skip("No local AI model weights downloaded yet.")

    model_id = "realesr_general_x4v3" if mm.is_downloaded("realesr_general_x4v3") else "realesrgan_x4plus"
    inp = tmp_path / "sample.png"
    out = tmp_path / "enhanced.webp"
    _create_test_image(inp, size=(96, 64))

    stages: list[str] = []
    opts = EnhancementOptions(
        upscale_mode="3x",
        model_id=model_id,
        output_format="webp",
        quality=92,
        auto_enhance=False,
    )

    metrics, _analysis = run_enhancement_pipeline(
        inp,
        out,
        opts,
        settings,
        mm,
        on_progress=lambda stage, *_args: stages.append(stage),
    )

    assert out.exists()
    assert metrics.enhanced_width == 288
    assert metrics.enhanced_height == 192
    assert metrics.model_used == model_id
    assert "Reconstructing details" in stages
    assert "Finalising output" in stages
