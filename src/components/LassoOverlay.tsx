import React, { useRef } from 'react';
import { RotateCw } from 'lucide-react';
import { SelectionState } from '../types/notebook';

interface LassoOverlayProps {
  selection: SelectionState;
  zoom: number;
  onMoveSelection: (dx: number, dy: number, commit: boolean) => void;
  onScaleSelection: (
    originX: number,
    originY: number,
    scaleX: number,
    scaleY: number,
    commit: boolean
  ) => void;
  onRotateSelection: (cx: number, cy: number, angleRad: number, commit: boolean) => void;
}

export const LassoOverlay: React.FC<LassoOverlayProps> = ({
  selection,
  zoom,
  onMoveSelection,
  onScaleSelection,
  onRotateSelection,
}) => {
  const dragRef = useRef<{
    mode: 'move' | 'scale' | 'rotate';
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    origBounds: SelectionState['bounds'];
    lastAngle: number;
  } | null>(null);

  const { bounds } = selection;
  const cx = bounds.x + bounds.width * 0.5;
  const cy = bounds.y + bounds.height * 0.5;

  const beginDrag = (e: React.PointerEvent, mode: 'move' | 'scale' | 'rotate') => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const rect = (e.currentTarget.closest('[data-page-surface]') as HTMLElement)?.getBoundingClientRect();
    const px = rect ? (e.clientX - rect.left) / zoom : cx;
    const py = rect ? (e.clientY - rect.top) / zoom : cy;
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      origBounds: { ...bounds },
      lastAngle: Math.atan2(py - cy, px - cx),
    };
  };

  const handleMove = (e: React.PointerEvent) => {
    const st = dragRef.current;
    if (!st) return;
    e.stopPropagation();

    const stepDx = (e.clientX - st.lastX) / zoom;
    const stepDy = (e.clientY - st.lastY) / zoom;
    st.lastX = e.clientX;
    st.lastY = e.clientY;

    if (st.mode === 'move') {
      onMoveSelection(stepDx, stepDy, false);
      return;
    }

    if (st.mode === 'scale') {
      const totalDx = (e.clientX - st.startX) / zoom;
      const totalDy = (e.clientY - st.startY) / zoom;
      const nextW = Math.max(24, bounds.width + stepDx);
      const nextH = Math.max(24, bounds.height + stepDy);
      const sx = nextW / Math.max(24, bounds.width);
      const sy = nextH / Math.max(24, bounds.height);
      const uniform = Math.abs(totalDx) >= Math.abs(totalDy) ? sx : sy;
      onScaleSelection(bounds.x, bounds.y, uniform, uniform, false);
      return;
    }

    if (st.mode === 'rotate') {
      const rect = (e.currentTarget.closest('[data-page-surface]') as HTMLElement)?.getBoundingClientRect();
      if (!rect) return;
      const px = (e.clientX - rect.left) / zoom;
      const py = (e.clientY - rect.top) / zoom;
      const angle = Math.atan2(py - cy, px - cx);
      const delta = angle - st.lastAngle;
      st.lastAngle = angle;
      onRotateSelection(cx, cy, delta, false);
    }
  };

  const handleEnd = (e: React.PointerEvent) => {
    const st = dragRef.current;
    if (!st) return;
    e.stopPropagation();
    dragRef.current = null;
    if (st.mode === 'move') onMoveSelection(0, 0, true);
    else if (st.mode === 'scale') onScaleSelection(bounds.x, bounds.y, 1, 1, true);
    else onRotateSelection(cx, cy, 0, true);
  };

  return (
    <div
      data-testid="lasso-selection-box"
      onPointerDown={(e) => beginDrag(e, 'move')}
      onPointerMove={handleMove}
      onPointerUp={handleEnd}
      style={{
        left: `${bounds.x}px`,
        top: `${bounds.y}px`,
        width: `${Math.max(24, bounds.width)}px`,
        height: `${Math.max(24, bounds.height)}px`,
      }}
      className="absolute border-2 border-dashed border-sky-400 bg-sky-500/5 rounded-md cursor-move z-30 pointer-events-auto"
    >
      {/* Scale handle (bottom-right) */}
      <div
        onPointerDown={(e) => beginDrag(e, 'scale')}
        title="Drag to resize selection"
        className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-white border-2 border-sky-500 shadow cursor-nwse-resize"
      />
      {/* Rotate handle (top-center) */}
      <div
        onPointerDown={(e) => beginDrag(e, 'rotate')}
        title="Drag to rotate selection"
        className="absolute -top-7 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white border-2 border-sky-500 shadow flex items-center justify-center cursor-grab active:cursor-grabbing"
      >
        <RotateCw className="w-3 h-3 text-slate-900" />
      </div>
    </div>
  );
};
