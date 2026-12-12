import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Minimize2, ZoomIn, ZoomOut } from 'lucide-react';

interface FullscreenCompareProps {
  src: string;
  title: string;
  onClose: () => void;
}

export const FullscreenCompare: React.FC<FullscreenCompareProps> = ({
  src,
  title,
  onClose,
}) => {
  const [zoom, setZoom] = React.useState(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#0b0c0b]/96 backdrop-blur-md flex flex-col"
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <span className="w-2 h-2 rounded-full bg-accent" />
          <span className="font-mono text-xs uppercase tracking-widest text-[#F4F3EE]">
            Full-Screen Inspection · {title}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2))))}
            className="p-2 rounded-full border border-white/15 text-[#F4F3EE] hover:border-accent"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-mono text-xs text-[#969A94] w-14 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
            className="p-2 rounded-full border border-white/15 text-[#F4F3EE] hover:border-accent"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-3 px-3.5 py-2 rounded-full bg-accent text-accent-ink text-xs font-medium flex items-center gap-1.5"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Exit
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto flex items-center justify-center p-6">
        <img
          src={src}
          alt={title}
          style={{
            transform: `scale(${zoom})`,
            imageRendering: zoom >= 2 ? 'pixelated' : 'auto',
          }}
          className="max-w-full max-h-full object-contain transition-transform duration-150"
        />
      </div>
    </motion.div>
  );
};
