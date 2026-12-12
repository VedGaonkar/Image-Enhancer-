export type UpscaleMode = '2x' | '3x' | '4x' | '1080p' | '2k' | '4k' | 'custom';

export type PresetMode =
  | 'auto'
  | 'general'
  | 'portrait'
  | 'old_photo'
  | 'anime'
  | 'text_doc'
  | 'product';

export type ModelId =
  | 'auto'
  | 'realesrgan_x4plus'
  | 'realesrgan_x2plus'
  | 'realesrgan_anime_6b'
  | 'realesr_general_x4v3'
  | 'swinir_realsr_x4';

export type OutputFormat = 'png' | 'jpg' | 'webp';

export type JobStatus =
  | 'queued'
  | 'paused'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type ComparisonMode = 'slider' | 'side-by-side' | 'magnifier' | 'fullscreen';

export interface EnhancementOptions {
  upscale_mode: UpscaleMode;
  custom_width: number | null;
  custom_height: number | null;
  preserve_aspect_ratio: boolean;
  preset: PresetMode;
  model_id: ModelId;
  strength: number;
  sharpening: number;
  noise_reduction: number;
  jpeg_artifact_removal: number;
  blur_reduction: number;
  face_restoration: boolean;
  face_restoration_strength: number;
  texture_enhancement: number;
  color_preservation: boolean;
  low_light_enhancement: number;
  auto_enhance: boolean;
  output_format: OutputFormat;
  quality: number;
  preserve_metadata: boolean;
  custom_filename: string | null;
}

export interface ImageMetrics {
  original_width: number;
  original_height: number;
  enhanced_width: number | null;
  enhanced_height: number | null;
  original_size_bytes: number;
  enhanced_size_bytes: number | null;
  original_megapixels: number;
  enhanced_megapixels: number | null;
  upscale_multiplier: number | null;
  pixel_increase_percent: number | null;
  processing_time_ms: number | null;
  model_used: string | null;
  model_display_name: string | null;
  face_restoration_used: boolean;
  output_format: OutputFormat;
  device_used: string | null;
}

export interface JobResponse {
  job_id: string;
  batch_id: string | null;
  original_filename: string;
  status: JobStatus;
  stage: string;
  stage_index: number;
  progress: number;
  message: string;
  options: EnhancementOptions;
  metrics: ImageMetrics;
  input_url: string;
  output_url: string | NoneOrString;
  download_url: string | null;
  created_at: number;
  updated_at: number;
  error: string | null;
  analysis: Record<string, unknown> | null;
}

type NoneOrString = string | null;

export interface JobProgressEvent {
  job_id: string;
  status: JobStatus;
  stage: string;
  stage_index: number;
  total_stages: number;
  progress: number;
  message: string;
  error: string | null;
}

export interface ModelInfo {
  id: string;
  name: string;
  architecture: string;
  scale: number;
  description: string;
  best_for: string[];
  filename: string;
  file_size_mb: number;
  downloaded: boolean;
  required_for_default: boolean;
  type: 'upscaler' | 'face';
}

export interface HardwareInfo {
  device_type: 'cuda' | 'mps' | 'cpu';
  device_name: string;
  cuda_available: boolean;
  mps_available: boolean;
  vram_total_mb: number | null;
  vram_free_mb: number | null;
  recommended_tile_size: number;
  supports_fp16: boolean;
  torch_version: string;
  python_version: string;
}

export interface HealthResponse {
  status: string;
  app: string;
  hardware: HardwareInfo;
  models_ready: string[];
  limits: {
    max_upload_mb: number;
    max_input_pixels: number;
    max_output_pixels: number;
    max_output_dimension: number;
    temp_ttl_seconds: number;
  };
}

export interface HistoryEntry {
  id: string;
  jobId: string;
  filename: string;
  createdAt: number;
  options: EnhancementOptions;
  metrics: ImageMetrics;
  beforeThumbDataUrl: string;
  afterThumbDataUrl: string;
  outputUrl: string | null;
  downloadUrl: string | null;
}

export const DEFAULT_OPTIONS: EnhancementOptions = {
  upscale_mode: '4x',
  custom_width: null,
  custom_height: null,
  preserve_aspect_ratio: true,
  preset: 'auto',
  model_id: 'auto',
  strength: 85,
  sharpening: 20,
  noise_reduction: 20,
  jpeg_artifact_removal: 15,
  blur_reduction: 10,
  face_restoration: false,
  face_restoration_strength: 65,
  texture_enhancement: 20,
  color_preservation: true,
  low_light_enhancement: 0,
  auto_enhance: true,
  output_format: 'png',
  quality: 95,
  preserve_metadata: false,
  custom_filename: null,
};
