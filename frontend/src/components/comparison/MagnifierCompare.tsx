import React, { useRef, useState } from 'react';

interface MagnifierCompareProps {
  beforeSrc: string;
  afterSrc: string;
  zoom: number;
  pan: { x: number; y: number };
  onPanChange: (pan: { x: number; y: number }) => void;
  pixelInspect: boolean;
  frameWidth: number;
  frameHeight: number;
  lensMagnification?: number;
}

export const MagnifierCompare: React.FC<MagnifierCompareProps> = ({
  beforeSrc,
  afterSrc,
  zoom,
  pan,
  onPanChange,
  pixelInspect,
  frameWidth,
  frameHeight,
  lensMagnification = 2.5,
}) => {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number; active: boolean }>({
    x: frameWidth / 2,
    y: frameHeight / 2,
    active: false,
  });
  const dragging = useRef(false);
  const last = useRef({ x: 0, y: 0 });

  const lensSize = 188;

  const updateCursor = (clientX: number, clientY: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * frameWidth;
    const relY = ((clientY - rect.top) / rect.height) * frameHeight;
    setCursor({
      x: Math.max(0, Math.min(frameWidth, relX)),
      y: Math.max(0, Math.min(frameHeight, relY)),
      active: true,
    });
  };

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
      onPointerDown={(e) => {
        dragging.current = true;
        last.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        updateCursor(e.clientX, e.clientY);
        if (!dragging.current) return;
        const dx = e.clientX - last.current.x;
        const dy = e.clientY - last.current.y;
        last.current = { x: e.clientX, y: e.clientY };
        onPanChange({ x: pan.x + dx, y: pan.y + dy });
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
    >
      <div
        ref={frameRef}
        onMouseLeave={() => setCursor((c) => ({ ...c, active: false }))}
        style={{
          width: frameWidth,
          height: frameHeight,
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
        }}
        className="relative shrink-0 shadow-2xl border border-border canvas-checkerboard overflow-hidden cursor-crosshair will-change-transform"
      >
        {/* Base: Original image */}
        <img
          src={beforeSrc}
          alt="Original base"
          draggable={false}
          style={{ imageRendering: pixelInspect ? 'pixelated' : 'auto' }}
          className="w-full h-full object-contain pointer-events-none"
        />

        <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full liquid-glass text-[10px] font-mono uppercase tracking-wider text-text-secondary">
          Base: Original · Hover for {lensMagnification}× AI Loupe
        </div>

        {/* Optical Loupe revealing magnified AI-Enhanced detail */}
        {cursor.active && (
          <div
            style={{
              width: lensSize,
              height: lensSize,
              left: cursor.x - lensSize / 2,
              top: cursor.y - lensSize / 2,
            }}
            className="pointer-events-none absolute rounded-full border-2 border-accent shadow-[0_12px_40px_rgba(0,0,0,0.65)] overflow-hidden bg-bg-primary z-20"
          >
            <img
              src={afterSrc}
              alt="Enhanced detail loupe"
              draggable={false}
              style={{
                width: frameWidth * lensMagnification,
                height: frameHeight * lensMagnification,
                maxWidth: 'none',
                transform: `translate3d(${
                  lensSize / 2 - cursor.x * lensMagnification
                }px, ${lensSize / 2 - cursor.y * lensMagnification}px, 0)`,
                imageRendering: pixelInspect ? 'pixelated' : 'auto',
              }}
              className="pointer-events-none object-contain"
            />
            <div className="absolute inset-0 ring-1 ring-inset ring-white/15 rounded-full" />
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/70 text-[9px] font-mono text-accent tracking-wider">
              AI {lensMagnification}×
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
