import React, { useEffect, useRef, useState } from 'react';
import { ComparisonMode } from '../../types/resolve';
import { SliderCompare } from './SliderCompare';
import { SideBySideCompare } from './SideBySideCompare';
import { MagnifierCompare } from './MagnifierCompare';
import { FullscreenCompare } from './FullscreenCompare';

interface ComparisonViewportProps {
  beforeSrc: string;
  afterSrc: string | null;
  aspectWidth: number;
  aspectHeight: number;
  mode: ComparisonMode;
  onModeChange: (m: ComparisonMode) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
  pan: { x: number; y: number };
  onPanChange: (p: { x: number; y: number }) => void;
  pixelInspect: boolean;
  justRevealed?: boolean;
  title?: string;
}

export const ComparisonViewport: React.FC<ComparisonViewportProps> = ({
  beforeSrc,
  afterSrc,
  aspectWidth,
  aspectHeight,
  mode,
  onModeChange,
  zoom,
  onZoomChange,
  pan,
  onPanChange,
  pixelInspect,
  justRevealed = false,
  title = 'Enhanced Image',
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ width: 800, height: 560 });

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setBox({
          width: Math.max(240, entry.contentRect.width),
          height: Math.max(200, entry.contentRect.height),
        });
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const safeW = Math.max(1, aspectWidth);
  const safeH = Math.max(1, aspectHeight);
  const pad = 48;
  const fitScale = Math.min(
    (box.width - pad) / safeW,
    (box.height - pad) / safeH
  );
  const frameWidth = Math.max(120, Math.round(safeW * fitScale));
  const frameHeight = Math.max(120, Math.round(safeH * fitScale));

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    const next = Math.max(0.25, Math.min(4, Number((zoom + delta).toFixed(2))));
    onZoomChange(next);
  };

  const effectivePixelInspect = pixelInspect || zoom >= 2.25;
  const resolvedAfter = afterSrc || beforeSrc;

  return (
    <div
      ref={wrapperRef}
      onWheel={handleWheel}
      className="relative w-full h-full overflow-hidden flex items-center justify-center"
    >
      {!afterSrc ? (
        <div
          style={{
            width: frameWidth,
            height: frameHeight,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
          className="relative shrink-0 shadow-2xl border border-border canvas-checkerboard overflow-hidden will-change-transform"
        >
          <img
            src={beforeSrc}
            alt="Uploaded source"
            draggable={false}
            style={{ imageRendering: effectivePixelInspect ? 'pixelated' : 'auto' }}
            className="w-full h-full object-contain pointer-events-none"
          />
          <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full liquid-glass text-[10px] font-mono uppercase tracking-wider text-text-secondary">
            Source Preview
          </div>
        </div>
      ) : mode === 'slider' ? (
        <SliderCompare
          beforeSrc={beforeSrc}
          afterSrc={resolvedAfter}
          zoom={zoom}
          pan={pan}
          onPanChange={onPanChange}
          pixelInspect={effectivePixelInspect}
          frameWidth={frameWidth}
          frameHeight={frameHeight}
          justRevealed={justRevealed}
        />
      ) : mode === 'side-by-side' ? (
        <SideBySideCompare
          beforeSrc={beforeSrc}
          afterSrc={resolvedAfter}
          zoom={zoom}
          pan={pan}
          onPanChange={onPanChange}
          pixelInspect={effectivePixelInspect}
          frameWidth={frameWidth}
          frameHeight={frameHeight}
        />
      ) : mode === 'magnifier' ? (
        <MagnifierCompare
          beforeSrc={beforeSrc}
          afterSrc={resolvedAfter}
          zoom={zoom}
          pan={pan}
          onPanChange={onPanChange}
          pixelInspect={effectivePixelInspect}
          frameWidth={frameWidth}
          frameHeight={frameHeight}
        />
      ) : (
        <>
          <SliderCompare
            beforeSrc={beforeSrc}
            afterSrc={resolvedAfter}
            zoom={zoom}
            pan={pan}
            onPanChange={onPanChange}
            pixelInspect={effectivePixelInspect}
            frameWidth={frameWidth}
            frameHeight={frameHeight}
          />
          <FullscreenCompare
            src={resolvedAfter}
            title={title}
            onClose={() => onModeChange('slider')}
          />
        </>
      )}
    </div>
  );
};
