import React, { useRef } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { RulerState } from '../types/notebook';
import { snapRulerAngle } from '../utils/studioLogic';

interface RulerOverlayProps {
  ruler: RulerState;
  zoom: number;
  snappedEdge?: 'top' | 'bottom' | null;
  onUpdateRuler: (next: RulerState) => void;
  onCloseRuler: () => void;
}

export const RulerOverlay: React.FC<RulerOverlayProps> = ({
  ruler,
  zoom,
  snappedEdge = null,
  onUpdateRuler,
  onCloseRuler,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<
    | { mode: 'move'; startX: number; startY: number; originX: number; originY: number }
    | { mode: 'rotate'; centerX: number; centerY: number; startAngle: number; originDeg: number }
    | null
  >(null);

  const startMove = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    dragRef.current = {
      mode: 'move',
      startX: e.clientX,
      startY: e.clientY,
      originX: ruler.x,
      originY: ruler.y,
    };
  };

  const startRotate = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const startAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX);
    dragRef.current = {
      mode: 'rotate',
      centerX,
      centerY,
      startAngle,
      originDeg: ruler.angleDeg,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const state = dragRef.current;
    if (!state) return;
    e.stopPropagation();
    if (state.mode === 'move') {
      const dx = (e.clientX - state.startX) / zoom;
      const dy = (e.clientY - state.startY) / zoom;
      onUpdateRuler({
        ...ruler,
        x: Math.round(state.originX + dx),
        y: Math.round(state.originY + dy),
      });
    } else {
      const angle = Math.atan2(e.clientY - state.centerY, e.clientX - state.centerX);
      const deltaDeg = ((angle - state.startAngle) * 180) / Math.PI;
      const snapped = snapRulerAngle(state.originDeg + deltaDeg, 3);
      onUpdateRuler({
        ...ruler,
        angleDeg: snapped,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
  };

  const tickCount = Math.floor(ruler.length / 10);

  return (
    <div
      ref={containerRef}
      data-testid="ruler-overlay"
      style={{
        left: `${ruler.x - ruler.length / 2}px`,
        top: `${ruler.y - ruler.height / 2}px`,
        width: `${ruler.length}px`,
        height: `${ruler.height}px`,
        transform: `rotate(${ruler.angleDeg}deg)`,
        transformOrigin: 'center center',
      }}
      className="absolute z-30 pointer-events-none select-none"
    >
      {/* Visual straightedge body */}
      <div
        className={`relative w-full h-full rounded-[4px] border backdrop-blur-[2px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.36)] ${
          snappedEdge === 'top'
            ? 'border-t-2 border-t-sky-400 border-zinc-400/70 dark:border-white/25'
            : snappedEdge === 'bottom'
              ? 'border-b-2 border-b-sky-400 border-zinc-400/70 dark:border-white/25'
              : 'border-zinc-400/70 dark:border-white/25'
        } bg-zinc-100/78 dark:bg-zinc-900/78`}
      >
        {/* Top precision tick marks */}
        <svg
          width={ruler.length}
          height={ruler.height}
          viewBox={`0 0 ${ruler.length} ${ruler.height}`}
          className="absolute inset-0 pointer-events-none opacity-65"
        >
          {Array.from({ length: tickCount + 1 }).map((_, idx) => {
            const x = idx * 10;
            const isMajor = idx % 5 === 0;
            const len = isMajor ? 10 : 5;
            return (
              <g key={idx}>
                <line
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={len}
                  stroke="currentColor"
                  strokeWidth={isMajor ? 1.2 : 0.8}
                  className="text-zinc-600 dark:text-zinc-300"
                />
                <line
                  x1={x}
                  y1={ruler.height}
                  x2={x}
                  y2={ruler.height - len}
                  stroke="currentColor"
                  strokeWidth={isMajor ? 1.2 : 0.8}
                  className="text-zinc-600 dark:text-zinc-300"
                />
              </g>
            );
          })}
        </svg>

        {/* Center drag handle & degree readout (leaves outer straightedges free for pen snapping!) */}
        <div
          onPointerDown={startMove}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          title="Drag ruler to move · Draw along top or bottom edge to snap straight lines"
          className="absolute inset-x-10 inset-y-[11px] pointer-events-auto cursor-grab active:cursor-grabbing flex items-center justify-center gap-2 rounded-md bg-white/45 dark:bg-black/25 border border-zinc-300/50 dark:border-white/10"
        >
          <span className="font-mono text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 tabular-nums">
            {ruler.angleDeg.toFixed(1).replace(/\.0$/, '')}°
          </span>
          {ruler.angleDeg !== 0 && (
            <button
              type="button"
              title="Reset angle to 0°"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onUpdateRuler({ ...ruler, angleDeg: 0 });
              }}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-300"
            >
              <RotateCcw size={11} />
            </button>
          )}
          <button
            type="button"
            title="Hide ruler"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onCloseRuler();
            }}
            className="p-1 rounded hover:bg-rose-500/20 text-zinc-600 dark:text-zinc-300 hover:text-rose-500"
          >
            <X size={12} />
          </button>
        </div>

        {/* Left & Right Rotate Knobs */}
        <button
          type="button"
          aria-label="Rotate ruler left handle"
          title="Drag to rotate ruler"
          onPointerDown={startRotate}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full pointer-events-auto bg-[var(--studio-accent-solid)] text-white shadow cursor-ew-resize flex items-center justify-center text-[10px] font-bold"
        >
          <span aria-hidden="true">↻</span>
        </button>
        <button
          type="button"
          aria-label="Rotate ruler right handle"
          title="Drag to rotate ruler"
          onPointerDown={startRotate}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full pointer-events-auto bg-[var(--studio-accent-solid)] text-white shadow cursor-ew-resize flex items-center justify-center text-[10px] font-bold"
        >
          <span aria-hidden="true">↻</span>
        </button>
      </div>
    </div>
  );
};
