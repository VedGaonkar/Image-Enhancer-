import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface SliderCompareProps {
  beforeSrc: string;
  afterSrc: string;
  zoom: number;
  pan: { x: number; y: number };
  onPanChange: (pan: { x: number; y: number }) => void;
  pixelInspect: boolean;
  frameWidth: number;
  frameHeight: number;
  justRevealed?: boolean;
  beforeLabel?: string;
  afterLabel?: string;
}

export const SliderCompare: React.FC<SliderCompareProps> = ({
  beforeSrc,
  afterSrc,
  zoom,
  pan,
  onPanChange,
  pixelInspect,
  frameWidth,
  frameHeight,
  justRevealed = false,
  beforeLabel = 'Original',
  afterLabel = 'Enhanced',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [split, setSplit] = useState(50);
  const draggingSlider = useRef(false);
  const draggingPan = useRef(false);
  const lastPoint = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!justRevealed) return;
    setSplit(0);
    const start = performance.now();
    let raf = 0;
    const duration = 900;
    const animate = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setSplit(eased * 55);
      if (t < 1) raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [justRevealed]);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(0, Math.min(100, pct)));
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.sliderHandle === 'true') return;
    draggingPan.current = true;
    lastPoint.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingSlider.current) {
      updateSplitFromClientX(e.clientX);
      return;
    }
    if (!draggingPan.current) return;
    const dx = e.clientX - lastPoint.current.x;
    const dy = e.clientY - lastPoint.current.y;
    lastPoint.current = { x: e.clientX, y: e.clientY };
    onPanChange({ x: pan.x + dx, y: pan.y + dy });
  };

  const handleStagePointerUp = () => {
    draggingSlider.current = false;
    draggingPan.current = false;
  };

  const imageStyle: React.CSSProperties = {
    imageRendering: pixelInspect ? 'pixelated' : 'auto',
  };

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none cursor-grab active:cursor-grabbing"
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
    >
      <div
        ref={containerRef}
        style={{
          width: frameWidth,
          height: frameHeight,
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
        }}
        className="relative shrink-0 shadow-2xl border border-border canvas-checkerboard overflow-hidden will-change-transform"
      >
        {/* Enhanced Layer (Bottom / Revealed on right of split? Wait: standard is Before on left, After on right or After revealed from left) */}
        <img
          src={afterSrc}
          alt={afterLabel}
          draggable={false}
          style={imageStyle}
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />

        {/* Original Layer clipped to left of split */}
        <div
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          className="absolute inset-0 pointer-events-none"
        >
          <img
            src={beforeSrc}
            alt={beforeLabel}
            draggable={false}
            style={imageStyle}
            className="w-full h-full object-contain"
          />
        </div>

        {/* Hairline split divider */}
        <div
          style={{ left: `${split}%` }}
          className="absolute inset-y-0 w-px bg-accent/90 shadow-[0_0_12px_rgba(212,232,181,0.55)] z-10 pointer-events-none"
        />

        {/* Draggable handle */}
        <button
          type="button"
          data-slider-handle="true"
          aria-label="Drag comparison slider"
          onPointerDown={(e) => {
            e.stopPropagation();
            draggingSlider.current = true;
            containerRef.current?.parentElement?.setPointerCapture(e.pointerId);
          }}
          style={{ left: `${split}%` }}
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full liquid-glass border border-accent/60 flex items-center justify-center text-accent hover:scale-110 transition-transform cursor-ew-resize"
        >
          <MoveHorizontal className="w-4 h-4 pointer-events-none" />
        </button>

        {/* Labels */}
        <div className="pointer-events-none absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full liquid-glass text-[10px] font-mono uppercase tracking-wider text-text-primary">
          {beforeLabel}
        </div>
        <div className="pointer-events-none absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full liquid-glass text-[10px] font-mono uppercase tracking-wider text-accent">
          {afterLabel}
        </div>
      </div>
    </div>
  );
};
