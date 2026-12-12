import React from 'react';
import { ImageMetrics } from '../../types/resolve';
import { formatBytes, formatDurationMs } from '../../lib/format';
import { AnimatedCounter } from '../ui/AnimatedCounter';

interface InfoDashboardProps {
  metrics: ImageMetrics | null;
  filename?: string;
}

export const InfoDashboard: React.FC<InfoDashboardProps> = ({
  metrics,
  filename,
}) => {
  if (!metrics) {
    return (
      <div className="h-full flex flex-col justify-center items-center text-center px-4 py-12">
        <p className="font-mono text-[11px] uppercase tracking-widest text-text-secondary">
          Telemetry Idle
        </p>
        <p className="mt-2 text-xs text-text-secondary max-w-[200px]">
          Load an image to inspect resolution, megapixels, and neural inference metrics.
        </p>
      </div>
    );
  }

  const rows = [
    {
      label: 'Original Resolution',
      value: `${metrics.original_width} × ${metrics.original_height}`,
    },
    {
      label: 'Enhanced Resolution',
      value:
        metrics.enhanced_width && metrics.enhanced_height ? (
          <span>
            <AnimatedCounter value={metrics.enhanced_width} /> ×{' '}
            <AnimatedCounter value={metrics.enhanced_height} />
          </span>
        ) : (
          'Pending'
        ),
    },
    {
      label: 'Original File Size',
      value: formatBytes(metrics.original_size_bytes),
    },
    {
      label: 'Enhanced File Size',
      value: formatBytes(metrics.enhanced_size_bytes),
    },
    {
      label: 'Megapixels',
      value:
        metrics.enhanced_megapixels != null ? (
          <span>
            {metrics.original_megapixels.toFixed(2)} →{' '}
            <span className="text-accent">
              <AnimatedCounter value={metrics.enhanced_megapixels} decimals={2} suffix=" MP" />
            </span>
          </span>
        ) : (
          `${metrics.original_megapixels.toFixed(2)} MP`
        ),
    },
    {
      label: 'Upscaling Multiplier',
      value:
        metrics.upscale_multiplier != null ? (
          <AnimatedCounter value={metrics.upscale_multiplier} decimals={2} suffix="×" />
        ) : (
          '—'
        ),
    },
    {
      label: 'Pixel Increase',
      value:
        metrics.pixel_increase_percent != null ? (
          <span className="text-accent">
            +<AnimatedCounter value={metrics.pixel_increase_percent} decimals={0} suffix="%" />
          </span>
        ) : (
          '—'
        ),
    },
    {
      label: 'Processing Time',
      value: formatDurationMs(metrics.processing_time_ms),
    },
    {
      label: 'AI Model Used',
      value: metrics.model_display_name ?? 'Awaiting run',
    },
    {
      label: 'Compute Device',
      value: metrics.device_used ? metrics.device_used.toUpperCase() : '—',
    },
    {
      label: 'Output Format',
      value: metrics.output_format.toUpperCase(),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-border">
        <div className="text-[10px] font-mono uppercase tracking-widest text-text-secondary">
          Specimen Telemetry
        </div>
        {filename && (
          <div className="mt-1 text-xs font-medium text-text-primary truncate" title={filename}>
            {filename}
          </div>
        )}
      </div>

      <dl className="divide-y divide-border/60">
        {rows.map((r) => (
          <div key={r.label} className="py-2.5 flex items-center justify-between gap-3">
            <dt className="text-[11px] text-text-secondary">{r.label}</dt>
            <dd className="text-xs font-mono text-text-primary text-right">{r.value}</dd>
          </div>
        ))}
      </dl>

      {metrics.face_restoration_used && (
        <div className="px-3 py-2 rounded-lg border border-accent/35 bg-accent/10 text-[11px] font-mono text-accent">
          GFPGAN v1.4 facial restoration active
        </div>
      )}
    </div>
  );
};
