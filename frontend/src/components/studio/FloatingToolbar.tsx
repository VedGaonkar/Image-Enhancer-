import React from 'react';
import { motion } from 'framer-motion';
import {
  Columns2,
  Download,
  Grid,
  Maximize2,
  RotateCcw,
  ScanSearch,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ComparisonMode } from '../../types/resolve';

interface FloatingToolbarProps {
  mode: ComparisonMode;
  onModeChange: (m: ComparisonMode) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
  onResetViewport: () => void;
  pixelInspect: boolean;
  onTogglePixelInspect: () => void;
  hasResult: boolean;
  onOpenExport: () => void;
}

const MODES: { id: ComparisonMode; label: string; icon: React.ReactNode }[] = [
  { id: 'slider', label: 'Slider', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
  { id: 'side-by-side', label: 'Split', icon: <Columns2 className="w-3.5 h-3.5" /> },
  { id: 'magnifier', label: 'Loupe', icon: <ScanSearch className="w-3.5 h-3.5" /> },
  { id: 'fullscreen', label: 'Full', icon: <Maximize2 className="w-3.5 h-3.5" /> },
];

export const FloatingToolbar: React.FC<FloatingToolbarProps> = ({
  mode,
  onModeChange,
  zoom,
  onZoomChange,
  onResetViewport,
  pixelInspect,
  onTogglePixelInspect,
  hasResult,
  onOpenExport,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className="liquid-glass rounded-full px-3 py-1.5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-full"
    >
      {/* Comparison Modes */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-border">
        {MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={!hasResult}
              onClick={() => onModeChange(m.id)}
              title={m.label}
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-medium flex items-center gap-1.5 transition-colors disabled:opacity-35 ${
                active
                  ? 'bg-accent text-accent-ink'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {m.icon}
              <span className="hidden sm:inline">{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Zoom Controls */}
      <div className="flex items-center gap-1 pr-2 border-r border-border">
        <button
          type="button"
          onClick={() => onZoomChange(Math.max(0.25, Number((zoom - 0.25).toFixed(2))))}
          aria-label="Zoom out"
          className="p-1.5 rounded-full text-text-secondary hover:text-text-primary"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="font-mono text-[11px] text-text-primary w-11 text-center tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => onZoomChange(Math.min(4, Number((zoom + 0.25).toFixed(2))))}
          aria-label="Zoom in"
          className="p-1.5 rounded-full text-text-secondary hover:text-text-primary"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onResetViewport}
          title="Fit & Reset Viewport"
          className="px-2 py-1 rounded-full text-[11px] font-mono text-text-secondary hover:text-text-primary flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" />
          <span className="hidden md:inline">Fit</span>
        </button>
        <button
          type="button"
          onClick={onTogglePixelInspect}
          title="Pixel-level inspection"
          className={`p-1.5 rounded-full transition-colors ${
            pixelInspect
              ? 'bg-accent/20 text-accent'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Export Button */}
      <button
        type="button"
        disabled={!hasResult}
        onClick={onOpenExport}
        className="px-3.5 py-1.5 rounded-full bg-accent text-accent-ink text-xs font-medium flex items-center gap-1.5 hover:opacity-90 disabled:opacity-35 transition-opacity"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Export</span>
      </button>
    </motion.div>
  );
};
