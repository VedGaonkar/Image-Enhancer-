import React, { useRef } from 'react';

interface SideBySideCompareProps {
  beforeSrc: string;
  afterSrc: string;
  zoom: number;
  pan: { x: number; y: number };
  onPanChange: (pan: { x: number; y: number }) => void;
  pixelInspect: boolean;
  frameWidth: number;
  frameHeight: number;
}

export const SideBySideCompare: React.FC<SideBySideCompareProps> = ({
  beforeSrc,
  afterSrc,
  zoom,
  pan,
  onPanChange,
  pixelInspect,
  frameWidth,
  frameHeight,
}) => {
  const dragging = useRef(false);
  const last = useRef({ x: 0, y: 0 });

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    last.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const dx = e.clientX - last.current.x;
    const dy = e.clientY - last.current.y;
    last.current = { x: e.clientX, y: e.clientY };
    onPanChange({ x: pan.x + dx, y: pan.y + dy });
  };

  const onPointerUp = () => {
    dragging.current = false;
  };

  const paneW = Math.max(160, Math.round(frameWidth * 0.48));
  const paneH = Math.max(120, Math.round(frameHeight * 0.85));
  const imgStyle: React.CSSProperties = {
    imageRendering: pixelInspect ? 'pixelated' : 'auto',
  };

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="w-full h-full grid grid-cols-1 md:grid-cols-2 gap-3 p-3 overflow-hidden select-none cursor-grab active:cursor-grabbing"
    >
      {[
        { label: 'Original', src: beforeSrc, accent: false },
        { label: 'AI Enhanced', src: afterSrc, accent: true },
      ].map((pane) => (
        <div
          key={pane.label}
          className="relative flex items-center justify-center overflow-hidden border border-border bg-bg-secondary/40 rounded-lg"
        >
          <span
            className={`absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full liquid-glass text-[10px] font-mono uppercase tracking-wider ${
              pane.accent ? 'text-accent' : 'text-text-secondary'
            }`}
          >
            {pane.label}
          </span>
          <div
            style={{
              width: paneW,
              height: paneH,
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            }}
            className="canvas-checkerboard shrink-0 will-change-transform"
          >
            <img
              src={pane.src}
              alt={pane.label}
              draggable={false}
              style={imgStyle}
              className="w-full h-full object-contain pointer-events-none"
            />
          </div>
        </div>
      ))}
    </div>
  );
};
