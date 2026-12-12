import React, { useEffect, useState } from 'react';
import { Check, Cpu, Download, HardDrive, RefreshCw, Trash2 } from 'lucide-react';
import { HealthResponse, ModelInfo, OutputFormat, PresetMode, UpscaleMode } from '../types/resolve';
import {
  cleanupTempFiles,
  downloadModelWeights,
  fetchHealth,
  fetchModels,
} from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { PageTransition } from '../components/layout/PageTransition';

export const SettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { prefs, setReducedMotion, updateDefaultOptions, resetDefaults } =
    useSettings();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const refreshBackend = async () => {
    try {
      const [h, m] = await Promise.all([fetchHealth(), fetchModels()]);
      setHealth(h);
      setModels(m);
    } catch {
      setStatusNote('Backend API unreachable. Start the FastAPI server to inspect hardware & models.');
    }
  };

  useEffect(() => {
    refreshBackend();
  }, []);

  const handleDownloadModel = async (id: string) => {
    setDownloadingId(id);
    setStatusNote(null);
    try {
      const updated = await downloadModelWeights(id);
      setModels((prev) => prev.map((m) => (m.id === id ? updated : m)));
      setStatusNote(`Downloaded ${updated.name} weights locally.`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCleanup = async () => {
    try {
      const res = await cleanupTempFiles();
      setStatusNote(`Cleaned ${res.removed} temporary storage item(s).`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Cleanup failed.');
    }
  };

  return (
    <PageTransition className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-10 py-8 space-y-10">
      <div className="pb-6 border-b border-border flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
            Configuration
          </div>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight text-text-primary">
            Engine & Workspace Settings
          </h1>
        </div>
        <button
          type="button"
          onClick={resetDefaults}
          className="px-4 py-2 rounded-full border border-border text-xs text-text-secondary hover:text-text-primary"
        >
          Reset Preferences
        </button>
      </div>

      {statusNote && (
        <div className="p-3.5 rounded-xl border border-accent/40 bg-accent/10 text-xs font-mono text-accent">
          {statusNote}
        </div>
      )}

      {/* Interface & Accessibility */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-8 border-b border-border">
        <div className="md:col-span-4">
          <h2 className="font-display text-lg font-medium text-text-primary">
            Appearance & Motion
          </h2>
          <p className="mt-1 text-xs text-text-secondary">
            Theme transitions and accessibility preferences.
          </p>
        </div>
        <div className="md:col-span-8 space-y-4">
          <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-bg-secondary/50">
            <div>
              <div className="text-sm font-medium text-text-primary">Color Theme</div>
              <div className="text-xs text-text-secondary">
                Switch between Obsidian Darkroom and Editorial Paper
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-border p-1 bg-bg-primary">
              {(['dark', 'light'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-mono capitalize ${
                    theme === t
                      ? 'bg-accent text-accent-ink font-medium'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between p-4 rounded-xl border border-border bg-bg-secondary/50 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-text-primary">Reduced Motion</div>
              <div className="text-xs text-text-secondary">
                Disable decorative particles, magnetic buttons, and non-essential motion
              </div>
            </div>
            <input
              type="checkbox"
              checked={prefs.reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="accent-[#D4E8B5] w-4 h-4"
            />
          </label>
        </div>
      </section>

      {/* Default Processing Preferences */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-8 border-b border-border">
        <div className="md:col-span-4">
          <h2 className="font-display text-lg font-medium text-text-primary">
            Default Studio Pipeline
          </h2>
          <p className="mt-1 text-xs text-text-secondary">
            Initial values applied when opening Studio or Batch Processing.
          </p>
        </div>
        <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-mono text-text-secondary mb-1.5">
              DEFAULT UPSCALE MODE
            </label>
            <select
              value={prefs.defaultOptions.upscale_mode}
              onChange={(e) =>
                updateDefaultOptions({ upscale_mode: e.target.value as UpscaleMode })
              }
              className="w-full px-3 py-2.5 rounded-lg border border-border bg-bg-secondary text-xs text-text-primary"
            >
              <option value="2x">2× Resolution</option>
              <option value="3x">3× Resolution</option>
              <option value="4x">4× Resolution</option>
              <option value="1080p">1080p Fit</option>
              <option value="2k">2K Fit</option>
              <option value="4k">4K UHD Fit</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono text-text-secondary mb-1.5">
              DEFAULT PRESET
            </label>
            <select
              value={prefs.defaultOptions.preset}
              onChange={(e) =>
                updateDefaultOptions({ preset: e.target.value as PresetMode })
              }
              className="w-full px-3 py-2.5 rounded-lg border border-border bg-bg-secondary text-xs text-text-primary"
            >
              <option value="auto">Automatic</option>
              <option value="general">General Photography</option>
              <option value="portrait">Portrait</option>
              <option value="old_photo">Old Photo Restoration</option>
              <option value="anime">Anime & Illustration</option>
              <option value="text_doc">Text & Documents</option>
              <option value="product">Product Photography</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono text-text-secondary mb-1.5">
              DEFAULT EXPORT FORMAT
            </label>
            <select
              value={prefs.defaultOptions.output_format}
              onChange={(e) =>
                updateDefaultOptions({ output_format: e.target.value as OutputFormat })
              }
              className="w-full px-3 py-2.5 rounded-lg border border-border bg-bg-secondary text-xs text-text-primary"
            >
              <option value="png">PNG (Lossless)</option>
              <option value="webp">WebP</option>
              <option value="jpg">JPG</option>
            </select>
          </div>

          <label className="flex items-center justify-between p-3 rounded-lg border border-border bg-bg-secondary cursor-pointer">
            <span className="text-xs text-text-primary">Preserve EXIF Metadata</span>
            <input
              type="checkbox"
              checked={prefs.defaultOptions.preserve_metadata}
              onChange={(e) =>
                updateDefaultOptions({ preserve_metadata: e.target.checked })
              }
              className="accent-[#D4E8B5] w-4 h-4"
            />
          </label>
        </div>
      </section>

      {/* Hardware & Storage */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-8 border-b border-border">
        <div className="md:col-span-4">
          <h2 className="font-display text-lg font-medium text-text-primary">
            Compute & Temp Storage
          </h2>
          <p className="mt-1 text-xs text-text-secondary">
            Automatic GPU detection, tiling configuration, and privacy cleanup.
          </p>
        </div>
        <div className="md:col-span-8 space-y-4">
          {health ? (
            <div className="rounded-xl border border-border bg-bg-secondary/50 p-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="text-text-secondary flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-accent" /> Device
                </div>
                <div className="mt-1 font-mono text-text-primary">
                  {health.hardware.device_type.toUpperCase()} · {health.hardware.device_name}
                </div>
              </div>
              <div>
                <div className="text-text-secondary">VRAM / Precision</div>
                <div className="mt-1 font-mono text-text-primary">
                  {health.hardware.vram_total_mb
                    ? `${health.hardware.vram_total_mb} MB`
                    : 'System RAM'}{' '}
                  · {health.hardware.supports_fp16 ? 'FP16' : 'FP32'}
                </div>
              </div>
              <div>
                <div className="text-text-secondary">Tile / Limits</div>
                <div className="mt-1 font-mono text-text-primary">
                  {health.hardware.recommended_tile_size}px · Max {health.limits.max_upload_mb}MB
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-border p-4 text-xs text-text-secondary font-mono">
              Hardware status unavailable until backend server is running.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCleanup}
              className="px-4 py-2 rounded-full border border-border text-xs text-text-primary hover:border-accent flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Purge Temporary Images Now
            </button>
            <button
              type="button"
              onClick={refreshBackend}
              className="px-4 py-2 rounded-full border border-border text-xs text-text-secondary hover:text-text-primary flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Status
            </button>
          </div>
        </div>
      </section>

      {/* AI Model Weights Manager */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-medium text-text-primary">
              Local Neural Model Weights
            </h2>
            <p className="text-xs text-text-secondary">
              Cached locally in <code className="font-mono">backend/models/</code>.
            </p>
          </div>
        </div>

        <div className="divide-y divide-border border-t border-b border-border">
          {models.map((m) => (
            <div
              key={m.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="font-display text-sm font-medium text-text-primary">
                    {m.name}
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-border text-text-secondary">
                    {m.architecture}
                  </span>
                  <span className="font-mono text-[10px] text-accent">
                    {m.file_size_mb} MB
                  </span>
                </div>
                <p className="text-xs text-text-secondary max-w-2xl">{m.description}</p>
              </div>

              <div className="shrink-0">
                {m.downloaded ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-accent/40 bg-accent/10 text-xs font-mono text-accent">
                    <Check className="w-3.5 h-3.5" />
                    Cached
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={downloadingId === m.id}
                    onClick={() => handleDownloadModel(m.id)}
                    className="px-4 py-1.5 rounded-full border border-border text-xs text-text-primary hover:border-accent flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {downloadingId === m.id ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Downloading...
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        Download Weights
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
          {models.length === 0 && (
            <div className="py-6 text-xs text-text-secondary font-mono flex items-center gap-2">
              <HardDrive className="w-4 h-4" />
              Connect backend server to view cached model weights.
            </div>
          )}
        </div>
      </section>
    </PageTransition>
  );
};
