from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ModelSpec:
    id: str
    name: str
    architecture: str
    scale: int
    filename: str
    url: str
    approx_size_mb: float
    description: str
    best_for: tuple[str, ...]
    required_for_default: bool = False
    model_type: str = "upscaler"  # "upscaler" | "face"


MODEL_REGISTRY: dict[str, ModelSpec] = {
    "realesrgan_x4plus": ModelSpec(
        id="realesrgan_x4plus",
        name="Real-ESRGAN x4 Plus",
        architecture="RRDBNet (23 blocks)",
        scale=4,
        filename="RealESRGAN_x4plus.pth",
        url="https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth",
        approx_size_mb=63.9,
        description="Flagship general-purpose photorealistic super-resolution network trained on realistic degradations.",
        best_for=("General Photography", "Portraits", "Product", "4K UHD"),
        required_for_default=True,
    ),
    "realesrgan_x2plus": ModelSpec(
        id="realesrgan_x2plus",
        name="Real-ESRGAN x2 Plus",
        architecture="RRDBNet (23 blocks)",
        scale=2,
        filename="RealESRGAN_x2plus.pth",
        url="https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.1/RealESRGAN_x2plus.pth",
        approx_size_mb=64.0,
        description="High-fidelity 2x photorealistic upscaler preserving subtle micro-contrast and film texture.",
        best_for=("2x Upscaling", "1080p", "High-Res Originals"),
        required_for_default=False,
    ),
    "realesrgan_anime_6b": ModelSpec(
        id="realesrgan_anime_6b",
        name="Real-ESRGAN Anime 6B",
        architecture="RRDBNet (6 blocks)",
        scale=4,
        filename="RealESRGAN_x4plus_anime_6B.pth",
        url="https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth",
        approx_size_mb=17.1,
        description="Lightweight line-art and cel-shaded illustration super-resolution model with crisp edges.",
        best_for=("Anime & Illustration", "Digital Art", "Vector-like Art"),
        required_for_default=False,
    ),
    "realesr_general_x4v3": ModelSpec(
        id="realesr_general_x4v3",
        name="Real-ESR General v3",
        architecture="SRVGGNetCompact",
        scale=4,
        filename="realesr-general-x4v3.pth",
        url="https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth",
        approx_size_mb=4.6,
        description="Compact, ultra-fast super-resolution model suited for typography, documents, and clean graphics.",
        best_for=("Text & Documents", "Fast Preview", "UI & Screenshots"),
        required_for_default=False,
    ),
    "swinir_realsr_x4": ModelSpec(
        id="swinir_realsr_x4",
        name="SwinIR Real-SR x4",
        architecture="SwinIR Transformer",
        scale=4,
        filename="003_realSR_BSRGAN_DFO_s64w8_SwinIR-M_x4_GAN.pth",
        url="https://github.com/JingyunLiang/SwinIR/releases/download/v0.0/003_realSR_BSRGAN_DFO_s64w8_SwinIR-M_x4_GAN.pth",
        approx_size_mb=64.2,
        description="Vision Transformer super-resolution using shifted window attention for heavily degraded & vintage photos.",
        best_for=("Old Photo Restoration", "Heavy Compression", "Complex Textures"),
        required_for_default=False,
    ),
    "gfpgan_v1_4": ModelSpec(
        id="gfpgan_v1_4",
        name="GFPGAN v1.4",
        architecture="GFPGAN StyleGAN2 Prior",
        scale=1,
        filename="GFPGANv1.4.pth",
        url="https://github.com/TencentARC/GFPGAN/releases/download/v1.3.4/GFPGANv1.4.pth",
        approx_size_mb=332.5,
        description="Generative facial prior restoration for natural eyes, hair, and skin reconstruction without plastic artifacts.",
        best_for=("Face Restoration", "Portraits", "Archival Photos"),
        required_for_default=False,
        model_type="face",
    ),
}
