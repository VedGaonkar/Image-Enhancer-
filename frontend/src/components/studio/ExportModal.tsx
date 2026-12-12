import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, RefreshCw, X } from 'lucide-react';
import { EnhancementOptions, JobResponse, OutputFormat } from '../../types/resolve';

interface ExportModalProps {
  open: boolean;
  job: JobResponse | null;
  options: EnhancementOptions;
  onClose: () => void;
  onReprocessForExport: (patch: Partial<EnhancementOptions>) => Promise<void>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  job,
  options,
  onClose,
  onReprocessForExport,
}) => {
  const [format, setFormat] = useState<OutputFormat>(options.output_format);
  const [quality, setQuality] = useState<number>(options.quality);
  const [preserveMetadata, setPreserveMetadata] = useState<boolean>(
    options.preserve_metadata
  );
  const [filename, setFilename] = useState<string>(
    options.custom_filename ||
      (job?.original_filename.replace(/\.[^.]+$/, '') ?? 'resolve_enhanced') + '_resolve'
  );
  const [busy, setBusy] = useState(false);

  if (!open || !job) return null;

  const needsReencode =
    format !== job.options.output_format ||
    quality !== job.options.quality ||
    preserveMetadata !== job.options.preserve_metadata;

  const handleDownload = async () => {
    setBusy(true);
    try {
      if (needsReencode) {
        await onReprocessForExport({
          output_format: format,
          quality,
          preserve_metadata: preserveMetadata,
          custom_filename: filename.trim() || null,
        });
      }
      const dlUrl = `/api/jobs/${job.job_id}/download?filename=${encodeURIComponent(
        filename.trim() || 'resolve_enhanced'
      )}&format=${format}&quality=${quality}&preserve_metadata=${preserveMetadata}`;
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `${filename.trim() || 'resolve_enhanced'}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Export Master"
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          className="w-full max-w-md rounded-2xl border border-border bg-bg-secondary p-6 space-y-5 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-medium text-text-primary">
                Export Master
              </h3>
              <p className="text-xs text-text-secondary">
                {job.metrics.enhanced_width} × {job.metrics.enhanced_height} · No watermarks
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-text-secondary hover:text-text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-text-secondary mb-1.5">
                Filename
              </label>
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-bg-primary text-xs font-mono text-text-primary focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-text-secondary mb-1.5">
                Format
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['png', 'jpg', 'webp'] as OutputFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`py-2 rounded-lg text-xs font-mono uppercase border transition-colors ${
                      format === fmt
                        ? 'bg-accent text-accent-ink border-accent font-medium'
                        : 'border-border bg-bg-primary text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {format !== 'png' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">Compression Quality</span>
                  <span className="font-mono text-text-primary">{quality}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="resolve-slider"
                />
              </div>
            )}

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <div>
                <div className="text-xs text-text-primary">Preserve EXIF / ICC Metadata</div>
                <div className="text-[11px] text-text-secondary">
                  Keep camera & color profile metadata when available
                </div>
              </div>
              <input
                type="checkbox"
                checked={preserveMetadata}
                onChange={(e) => setPreserveMetadata(e.target.checked)}
                className="accent-[#D4E8B5] w-4 h-4"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-border text-xs text-text-secondary hover:text-text-primary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDownload}
              className="px-5 py-2 rounded-full bg-accent text-accent-ink text-xs font-medium flex items-center gap-1.5 hover:opacity-90 disabled:opacity-45"
            >
              {busy ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {busy ? 'Preparing...' : `Download .${format.toUpperCase()}`}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
