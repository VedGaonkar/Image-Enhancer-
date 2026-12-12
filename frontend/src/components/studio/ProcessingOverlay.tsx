import React from 'react';
import { motion } from 'framer-motion';
import { Pause, Play, XCircle } from 'lucide-react';
import { JobProgressEvent } from '../../types/resolve';

interface ProcessingOverlayProps {
  event: JobProgressEvent | null;
  onPause?: () => void;
  onResume?: () => void;
  onCancel?: () => void;
}

const STAGES = [
  'Analysing image',
  'Reducing noise',
  'Reconstructing details',
  'Upscaling resolution',
  'Finalising output',
];

export const ProcessingOverlay: React.FC<ProcessingOverlayProps> = ({
  event,
  onPause,
  onResume,
  onCancel,
}) => {
  const progress = event?.progress ?? 4;
  const stageIdx = event?.stage_index ?? 1;
  const isPaused = event?.status === 'paused';

  return (
    <div className="absolute inset-0 z-30 pointer-events-auto flex flex-col justify-between p-5 bg-black/35 backdrop-blur-[2px]">
      {/* Scanning beam across canvas */}
      {!isPaused && (
        <motion.div
          aria-hidden="true"
          initial={{ top: '0%' }}
          animate={{ top: ['0%', '96%', '0%'] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-accent to-transparent shadow-[0_0_24px_rgba(212,232,181,0.85)]"
        />
      )}

      {/* Top status badge */}
      <div className="flex items-center justify-between gap-3">
        <div className="liquid-glass rounded-full px-3.5 py-1.5 flex items-center gap-2.5">
          <span
            className={`w-2 h-2 rounded-full ${
              isPaused ? 'bg-amber-400' : 'bg-accent animate-pulse'
            }`}
          />
          <span className="font-mono text-[11px] uppercase tracking-wider text-text-primary">
            {isPaused ? 'Paused' : event?.stage || 'Analysing image'}
          </span>
          <span className="font-mono text-[11px] text-accent tabular-nums">
            {Math.round(progress)}%
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isPaused ? (
            onResume && (
              <button
                type="button"
                onClick={onResume}
                className="liquid-glass rounded-full px-3 py-1.5 text-xs text-accent flex items-center gap-1.5 hover:border-accent"
              >
                <Play className="w-3.5 h-3.5" />
                Resume
              </button>
            )
          ) : (
            onPause && (
              <button
                type="button"
                onClick={onPause}
                className="liquid-glass rounded-full px-3 py-1.5 text-xs text-text-primary flex items-center gap-1.5 hover:border-accent"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause
              </button>
            )
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="liquid-glass rounded-full px-3 py-1.5 text-xs text-red-400 flex items-center gap-1.5 hover:border-red-400"
            >
              <XCircle className="w-3.5 h-3.5" />
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Bottom real-time stage tracker */}
      <div className="mx-auto w-full max-w-xl liquid-glass rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-text-primary font-medium">
            {event?.message || 'Preparing neural inference pipeline...'}
          </span>
          <span className="font-mono text-[11px] text-text-secondary">
            Stage {Math.max(1, stageIdx)} / 5
          </span>
        </div>

        <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
          <motion.div
            animate={{ width: `${Math.max(2, progress)}%` }}
            transition={{ ease: 'easeOut', duration: 0.25 }}
            className="h-full bg-accent rounded-full"
          />
        </div>

        <div className="grid grid-cols-5 gap-1.5 pt-1">
          {STAGES.map((label, idx) => {
            const num = idx + 1;
            const done = num < stageIdx;
            const current = num === stageIdx;
            return (
              <div key={label} className="space-y-1">
                <div
                  className={`h-0.5 rounded-full ${
                    done || current ? 'bg-accent' : 'bg-border'
                  }`}
                />
                <div
                  className={`text-[10px] leading-tight truncate ${
                    current
                      ? 'text-accent font-medium'
                      : done
                        ? 'text-text-primary'
                        : 'text-text-secondary'
                  }`}
                >
                  {num}. {label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
