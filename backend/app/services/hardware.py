from __future__ import annotations

import platform
from dataclasses import dataclass
import torch

from ..config import Settings


@dataclass(frozen=True)
class HardwareInfo:
    device_type: str  # "cuda" | "mps" | "cpu"
    device_name: str
    cuda_available: bool
    mps_available: bool
    vram_total_mb: int | None
    vram_free_mb: int | None
    recommended_tile_size: int
    supports_fp16: bool
    torch_version: str
    python_version: str


def detect_hardware(settings: Settings) -> HardwareInfo:
    cuda_avail = torch.cuda.is_available()
    mps_avail = bool(
        getattr(torch.backends, "mps", None) and torch.backends.mps.is_available()
    )

    pref = settings.device_preference
    if pref == "cuda" and cuda_avail:
        dev_type = "cuda"
    elif pref == "cpu":
        dev_type = "cpu"
    elif cuda_avail:
        dev_type = "cuda"
    elif mps_avail:
        dev_type = "mps"
    else:
        dev_type = "cpu"

    vram_total_mb: int | None = None
    vram_free_mb: int | None = None
    device_name = platform.processor() or "CPU"
    recommended_tile = 256
    supports_fp16 = False

    if dev_type == "cuda":
        idx = torch.cuda.current_device()
        props = torch.cuda.get_device_properties(idx)
        device_name = props.name
        vram_total_mb = int(props.total_memory // (1024 * 1024))
        try:
            free_bytes, _ = torch.cuda.mem_get_info(idx)
            vram_free_mb = int(free_bytes // (1024 * 1024))
        except Exception:
            vram_free_mb = vram_total_mb
        supports_fp16 = settings.use_fp16 and props.major >= 7
        if vram_total_mb >= 10000:
            recommended_tile = 640
        elif vram_total_mb >= 5500:
            recommended_tile = 448
        else:
            recommended_tile = 320
    elif dev_type == "mps":
        device_name = "Apple Silicon MPS"
        recommended_tile = 384
        supports_fp16 = False
    else:
        recommended_tile = 256
        supports_fp16 = False

    if settings.tile_size > 0:
        recommended_tile = settings.tile_size

    return HardwareInfo(
        device_type=dev_type,
        device_name=device_name,
        cuda_available=cuda_avail,
        mps_available=mps_avail,
        vram_total_mb=vram_total_mb,
        vram_free_mb=vram_free_mb,
        recommended_tile_size=recommended_tile,
        supports_fp16=supports_fp16,
        torch_version=torch.__version__,
        python_version=platform.python_version(),
    )
