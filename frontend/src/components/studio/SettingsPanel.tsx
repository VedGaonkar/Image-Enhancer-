import React from 'react';
import { Lock, Sparkles, Unlock } from 'lucide-react';
import {
  EnhancementOptions,
  ModelId,
  ModelInfo,
  PresetMode,
  UpscaleMode,
} from '../../types/resolve';
import { previewTargetResolution } from '../../lib/resolution';
import { AnimatedCounter } from '../ui/AnimatedCounter';

interface SettingsPanelProps {
  options: EnhancementOptions;
  onChange: (patch: Partial<EnhancementOptions>) => void;
  origWidth: number;
  origHeight: number;
  models: ModelInfo[];
  onRun: () => void;
  isProcessing: boolean;
  hasImage: boolean;
  hasResult: boolean;
}

const SCALE_MODES: { value: UpscaleMode; label: string }[] = [
  { value: '2x', label: '2×' },
  { value: '3x', label: '3×' },
  { value: '4x', label: '4×' },
  { value: '1080p', label: '1080p' },
  { value: '2k', label: '2K' },
  { value: '4k', label: '4K UHD' },
  { value: 'custom', label: 'Custom' },
];

const PRESETS: { value: PresetMode; label: string }[] = [
  { value: 'auto', label: 'Automatic' },
  { value: 'general', label: 'General Photography' },
  { value: 'portrait', label: 'Portrait' },
  { value: 'old_photo', label: 'Old Photo Restoration' },
  { value: 'anime', label: 'Anime & Illustration' },
  { value: 'text_doc', label: 'Text & Documents' },
  { value: 'product', label: 'Product Photography' },
];

const SliderRow: React.FC<{
  label: string;
  value: number;
  onChange: (val: number) => void;
  disabled?: boolean;
}> = ({ label, value, onChange, disabled = false }) => (
  <div className={`space-y-1.5 ${disabled ? 'opacity-45 pointer-events-none' : ''}`}>
    <div className="flex items-center justify-between text-xs">
      <span className="text-text-secondary">{label}</span>
      <span className="font-mono text-[11px] text-text-primary tabular-nums">{value}%</span>
    </div>
    <input
      type="range"
      min={0}
      max={100}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="resolve-slider"
    />
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, hint, checked, onChange }) => (
  <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
    <div>
      <div className="text-xs text-text-primary">{label}</div>
      {hint && <div className="text-[11px] text-text-secondary">{hint}</div>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
        checked ? 'bg-accent' : 'bg-border'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-transform ${
          checked ? 'translate-x-4 bg-accent-ink' : 'translate-x-0 bg-text-primary'
        }`}
      />
    </button>
  </label>
);

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  options,
  onChange,
  origWidth,
  origHeight,
  models,
  onRun,
  isProcessing,
  hasImage,
  hasResult,
}) => {
  const preview = previewTargetResolution(origWidth, origHeight, options);

  const applyPreset = (preset: PresetMode) => {
    const patch: Partial<EnhancementOptions> = { preset };
    if (preset === 'portrait') {
      patch.face_restoration = true;
      patch.face_restoration_strength = 60;
      patch.sharpening = 12;
      patch.texture_enhancement = 15;
    } else if (preset === 'old_photo') {
      patch.noise_reduction = 42;
      patch.jpeg_artifact_removal = 40;
      patch.blur_reduction = 25;
      patch.model_id = 'swinir_realsr_x4';
    } else if (preset === 'anime') {
      patch.face_restoration = false;
      patch.model_id = 'realesrgan_anime_6b';
      patch.noise_reduction = 15;
    } else if (preset === 'text_doc') {
      patch.model_id = 'realesr_general_x4v3';
      patch.sharpening = 35;
      patch.blur_reduction = 25;
      patch.face_restoration = false;
    } else if (preset === 'product') {
      patch.sharpening = 26;
      patch.color_preservation = true;
      patch.face_restoration = false;
    } else if (preset === 'auto') {
      patch.auto_enhance = true;
      patch.model_id = 'auto';
    }
    onChange(patch);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto space-y-6 pr-1">
        {/* Resolution Preview */}
        {hasImage && (
          <div className="p-3.5 rounded-xl border border-border bg-bg-primary/60 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-text-secondary">
              <span>Output Target</span>
              <span className="text-accent">{preview.multiplier}× scale</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 font-mono text-xs">
              <span className="text-text-secondary">
                {origWidth} × {origHeight}
              </span>
              <span className="text-text-secondary">→</span>
              <span className="text-text-primary font-medium">
                <AnimatedCounter value={preview.width} /> ×{' '}
                <AnimatedCounter value={preview.height} />
              </span>
            </div>
            <div className="text-[11px] font-mono text-text-secondary">
              {preview.megapixels} MP · +{preview.pixelIncreasePercent}% pixels
            </div>
          </div>
        )}

        {/* Scale Selector */}
        <section className="space-y-2.5">
          <div className="text-[11px] font-mono uppercase tracking-widest text-text-secondary">
            Resolution Mode
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {SCALE_MODES.map((m) => {
              const active = options.upscale_mode === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => onChange({ upscale_mode: m.value })}
                  className={`py-2 px-1 rounded-lg text-xs font-mono transition-colors border ${
                    active
                      ? 'bg-accent text-accent-ink border-accent font-medium'
                      : 'bg-bg-primary/40 text-text-secondary border-border hover:text-text-primary'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {options.upscale_mode === 'custom' && (
            <div className="pt-2 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-text-secondary mb-1">
                    WIDTH (PX)
                  </label>
                  <input
                    type="number"
                    min={16}
                    max={12288}
                    value={options.custom_width ?? origWidth * 2}
                    onChange={(e) =>
                      onChange({ custom_width: Math.max(16, Number(e.target.value)) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-bg-primary text-xs font-mono text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-text-secondary mb-1">
                    HEIGHT (PX)
                  </label>
                  <input
                    type="number"
                    min={16}
                    max={12288}
                    value={options.custom_height ?? origHeight * 2}
                    onChange={(e) =>
                      onChange({ custom_height: Math.max(16, Number(e.target.value)) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-bg-primary text-xs font-mono text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChange({ preserve_aspect_ratio: !options.preserve_aspect_ratio })
                }
                className="flex items-center gap-1.5 text-[11px] text-text-secondary hover:text-text-primary"
              >
                {options.preserve_aspect_ratio ? (
                  <Lock className="w-3 h-3 text-accent" />
                ) : (
                  <Unlock className="w-3 h-3" />
                )}
                {options.preserve_aspect_ratio
                  ? 'Aspect ratio locked'
                  : 'Free aspect ratio'}
              </button>
            </div>
          )}
        </section>

        {/* Preset & AI Model */}
        <section className="space-y-3 border-t border-border pt-5">
          <div className="text-[11px] font-mono uppercase tracking-widest text-text-secondary">
            Preset & Neural Architecture
          </div>
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Processing Preset
            </label>
            <select
              value={options.preset}
              onChange={(e) => applyPreset(e.target.value as PresetMode)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-bg-primary text-xs text-text-primary focus:outline-none focus:border-accent"
            >
              {PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              AI Super-Resolution Model
            </label>
            <select
              value={options.model_id}
              onChange={(e) => onChange({ model_id: e.target.value as ModelId })}
              className="w-full px-3 py-2 rounded-lg border border-border bg-bg-primary text-xs text-text-primary focus:outline-none focus:border-accent"
            >
              <option value="auto">Automatic Selection</option>
              {models
                .filter((m) => m.type === 'upscaler')
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.scale}×) {m.downloaded ? '· Ready' : '· On-Demand'}
                  </option>
                ))}
            </select>
          </div>
        </section>

        {/* AI Enhancement Controls */}
        <section className="space-y-3.5 border-t border-border pt-5">
          <div className="text-[11px] font-mono uppercase tracking-widest text-text-secondary">
            AI Enhancement Controls
          </div>

          <ToggleRow
            label="Automatic Enhancement"
            hint="Tune denoising & model from image metrics"
            checked={options.auto_enhance}
            onChange={(v) => onChange({ auto_enhance: v })}
          />

          <SliderRow
            label="Enhancement Strength"
            value={options.strength}
            onChange={(v) => onChange({ strength: v })}
          />
          <SliderRow
            label="Image Sharpening"
            value={options.sharpening}
            onChange={(v) => onChange({ sharpening: v })}
          />
          <SliderRow
            label="Noise Reduction"
            value={options.noise_reduction}
            onChange={(v) => onChange({ noise_reduction: v })}
          />
          <SliderRow
            label="JPEG Artifact Removal"
            value={options.jpeg_artifact_removal}
            onChange={(v) => onChange({ jpeg_artifact_removal: v })}
          />
          <SliderRow
            label="Blur Reduction"
            value={options.blur_reduction}
            onChange={(v) => onChange({ blur_reduction: v })}
          />
          <SliderRow
            label="Texture Enhancement"
            value={options.texture_enhancement}
            onChange={(v) => onChange({ texture_enhancement: v })}
          />
          <SliderRow
            label="Low-Light Enhancement"
            value={options.low_light_enhancement}
            onChange={(v) => onChange({ low_light_enhancement: v })}
          />

          <ToggleRow
            label="Face Restoration (GFPGAN)"
            hint="Optional facial detail recovery"
            checked={options.face_restoration}
            onChange={(v) => onChange({ face_restoration: v })}
          />
          {options.face_restoration && (
            <SliderRow
              label="Face Restoration Strength"
              value={options.face_restoration_strength}
              onChange={(v) => onChange({ face_restoration_strength: v })}
            />
          )}

          <ToggleRow
            label="Colour Preservation"
            hint="Lock original chromatic profile"
            checked={options.color_preservation}
            onChange={(v) => onChange({ color_preservation: v })}
          />
        </section>
      </div>

      {/* Action Footer */}
      <div className="pt-4 mt-3 border-t border-border">
        <button
          type="button"
          disabled={!hasImage || isProcessing}
          onClick={onRun}
          className="w-full py-3 px-4 rounded-full bg-accent text-accent-ink font-medium text-xs tracking-wide flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-40 transition-opacity"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {isProcessing
            ? 'Processing...'
            : hasResult
              ? 'Reprocess with Settings'
              : 'Enhance Image'}
        </button>
      </div>
    </div>
  );
};
