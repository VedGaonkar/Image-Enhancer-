from __future__ import annotations

import threading
from pathlib import Path
import torch
from spandrel import ImageModelDescriptor, ModelLoader

from ..config import Settings
from ..errors import ModelUnavailableError
from .hardware import HardwareInfo, detect_hardware
from .model_registry import MODEL_REGISTRY, ModelSpec
from scripts.download_models import download_file


class ModelManager:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._lock = threading.Lock()
        self._cache: dict[tuple[str, str], ImageModelDescriptor] = {}
        self.hardware: HardwareInfo = detect_hardware(settings)

    def refresh_hardware(self) -> HardwareInfo:
        self.hardware = detect_hardware(self.settings)
        return self.hardware

    def get_model_path(self, model_id: str) -> Path:
        if model_id not in MODEL_REGISTRY:
            raise ModelUnavailableError(model_id, "Unknown model identifier.")
        return self.settings.models_dir / MODEL_REGISTRY[model_id].filename

    def is_downloaded(self, model_id: str) -> bool:
        path = self.get_model_path(model_id)
        return path.exists() and path.stat().st_size > 100_000

    def ensure_downloaded(self, model_id: str) -> Path:
        if model_id not in MODEL_REGISTRY:
            raise ModelUnavailableError(model_id, "Unknown model identifier.")
        spec: ModelSpec = MODEL_REGISTRY[model_id]
        path = self.get_model_path(model_id)
        if path.exists() and path.stat().st_size > 100_000:
            return path
        if not self.settings.auto_download_models:
            raise ModelUnavailableError(
                model_id,
                f"Model weights '{spec.filename}' not found in {self.settings.models_dir}. Run scripts/download_models.py or download from Settings.",
            )
        try:
            return download_file(spec, self.settings.models_dir)
        except Exception as exc:
            raise ModelUnavailableError(
                model_id,
                f"Could not download weights '{spec.filename}': {exc}",
            ) from exc

    def load_model(self, model_id: str, force_cpu: bool = False) -> tuple[ImageModelDescriptor, str]:
        device_str = "cpu" if force_cpu else self.hardware.device_type
        key = (model_id, device_str)
        with self._lock:
            if key in self._cache:
                return self._cache[key], device_str

            weights_path = self.ensure_downloaded(model_id)
            try:
                device = torch.device(device_str)
                loader = ModelLoader(device=device)
                descriptor = loader.load_from_file(weights_path)
                if not isinstance(descriptor, ImageModelDescriptor):
                    raise ModelUnavailableError(
                        model_id,
                        "Loaded checkpoint is not an image-to-image model.",
                    )
                descriptor.eval()
                for p in descriptor.model.parameters():
                    p.requires_grad_(False)

                if device_str == "cuda" and self.hardware.supports_fp16 and descriptor.supports_half:
                    descriptor.model.half()

                self._cache[key] = descriptor
                return descriptor, device_str
            except ModelUnavailableError:
                raise
            except Exception as exc:
                raise ModelUnavailableError(
                    model_id,
                    f"Failed to initialize neural weights: {exc}",
                ) from exc

    def list_ready_models(self) -> list[str]:
        return [mid for mid in MODEL_REGISTRY if self.is_downloaded(mid)]
