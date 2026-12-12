from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


UpscaleMode = Literal["2x", "3x", "4x", "1080p", "2k", "4k", "custom"]
PresetMode = Literal[
    "auto",
    "general",
    "portrait",
    "old_photo",
    "anime",
    "text_doc",
    "product",
]
ModelId = Literal[
    "auto",
    "realesrgan_x4plus",
    "realesrgan_x2plus",
    "realesrgan_anime_6b",
    "realesr_general_x4v3",
    "swinir_realsr_x4",
]
OutputFormat = Literal["png", "jpg", "webp"]
JobStatus = Literal[
    "queued",
    "paused",
    "processing",
    "completed",
    "failed",
    "cancelled",
]


class EnhancementOptions(BaseModel):
    upscale_mode: UpscaleMode = "4x"
    custom_width: int | None = Field(default=None, ge=16, le=12288)
    custom_height: int | None = Field(default=None, ge=16, le=12288)
    preserve_aspect_ratio: bool = True

    preset: PresetMode = "auto"
    model_id: ModelId = "auto"

    strength: int = Field(default=85, ge=0, le=100)
    sharpening: int = Field(default=20, ge=0, le=100)
    noise_reduction: int = Field(default=20, ge=0, le=100)
    jpeg_artifact_removal: int = Field(default=15, ge=0, le=100)
    blur_reduction: int = Field(default=10, ge=0, le=100)
    face_restoration: bool = False
    face_restoration_strength: int = Field(default=65, ge=0, le=100)
    texture_enhancement: int = Field(default=20, ge=0, le=100)
    color_preservation: bool = True
    low_light_enhancement: int = Field(default=0, ge=0, le=100)
    auto_enhance: bool = True

    output_format: OutputFormat = "png"
    quality: int = Field(default=95, ge=1, le=100)
    preserve_metadata: bool = False
    custom_filename: str | None = Field(default=None, max_length=120)


class ImageMetrics(BaseModel):
    original_width: int
    original_height: int
    enhanced_width: int | None = None
    enhanced_height: int | None = None
    original_size_bytes: int
    enhanced_size_bytes: int | None = None
    original_megapixels: float
    enhanced_megapixels: float | None = None
    upscale_multiplier: float | None = None
    pixel_increase_percent: float | None = None
    processing_time_ms: int | None = None
    model_used: str | None = None
    model_display_name: str | None = None
    face_restoration_used: bool = False
    output_format: OutputFormat = "png"
    device_used: str | None = None


class JobProgressEvent(BaseModel):
    job_id: str
    status: JobStatus
    stage: str
    stage_index: int
    total_stages: int = 5
    progress: float = Field(ge=0.0, le=100.0)
    message: str
    error: str | None = None


class JobResponse(BaseModel):
    job_id: str
    batch_id: str | None = None
    original_filename: str
    status: JobStatus
    stage: str
    stage_index: int
    progress: float
    message: str
    options: EnhancementOptions
    metrics: ImageMetrics
    input_url: str
    output_url: str | None = None
    download_url: str | None = None
    created_at: float
    updated_at: float
    error: str | None = None
    analysis: dict | None = None


class ModelInfo(BaseModel):
    id: str
    name: str
    architecture: str
    scale: int
    description: str
    best_for: list[str]
    filename: str
    file_size_mb: float
    downloaded: bool
    required_for_default: bool = False
    type: Literal["upscaler", "face"] = "upscaler"
