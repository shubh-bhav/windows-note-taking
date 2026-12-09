import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Copy,
  Lock,
  Palette,
  RotateCw,
  Trash2,
  Unlock,
} from 'lucide-react';
import { clamp, getPointsBounds, translateStroke } from '../engine/inkEngine';
import { Stroke, StrokeStyleKind } from '../types/notebook';
import {
  getShapeLocalFrame,
  isClosedShapeKind,
  LocalShapeFrame,
  moveShapeEndpoint,
  normalizeShapeAngleDeg,
  resizeShapeStroke,
  rotateShapeStroke,
  ShapeResizeHandle,
} from '../utils/shapeGeometry';

interface ShapeSelectionOverlayProps {
  stroke: Stroke;
  pageWidth: number;
  pageHeight: number;
  zoom: number;
  onUpdateShape: (strokeId: string, patch: Partial<Stroke>, commit?: boolean) => void;
  onDeleteShape: (strokeId: string) => void;
  onDuplicateShape: (strokeId: string) => void;
  onReorderShape: (strokeId: string, dir: 'forward' | 'backward') => void;
}

const BORDER_SWATCHES = ['#0f172a', '#f8fafc', '#0284c7', '#d97706', '#059669', '#e11d48'];
const FILL_SWATCHES = ['#38bdf8', '#f59e0b', '#10b981', '#f43f5e', '#a855f7', '#334155'];
const WIDTH_PRESETS = [1.0, 1.8, 3.0, 4.5];

export const ShapeSelectionOverlay: React.FC<ShapeSelectionOverlayProps> = ({
  stroke,
  pageWidth,
  pageHeight,
  zoom,
  onUpdateShape,
  onDeleteShape,
  onDuplicateShape,
  onReorderShape,
}) => {
  const [styleOpen, setStyleOpen] = useState(false);
  const [hudText, setHudText] = useState<string | null>(null);

  const dragRef = useRef<{
    type: 'move' | 'resize' | 'rotate' | 'endpoint';
    handle?: ShapeResizeHandle;
    endpoint?: 'start' | 'end';
    origStroke: Stroke;
    origFrame: LocalShapeFrame;
    startClientX: number;
    startClientY: number;
    startAngleDeg: number;
    origPoint?: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    setStyleOpen(false);
    setHudText(null);
  }, [stroke.id]);

  useEffect(() => {
    if (stroke.locked && styleOpen) {
      setStyleOpen(false);
    }
  }, [stroke.locked, styleOpen]);

  const frame = getShapeLocalFrame(stroke);
  const worldBounds = getPointsBounds(stroke.points);
  const isLocked = Boolean(stroke.locked);
  const isClosed = isClosedShapeKind(stroke.shapeType);
  const isLineOrArrow =
    (stroke.shapeType === 'line' || stroke.shapeType === 'arrow') && stroke.points.length >= 2;
  const activeBorderStyle: StrokeStyleKind = stroke.strokeStyle ?? 'solid';
  const fillPct = stroke.fillColor ? Math.round((stroke.fillOpacity ?? 0.25) * 100) : 0;

  const invScale = 1 / clamp(zoom, 0.65, 1.45);
  const topClearance = isLineOrArrow || isLocked ? 50 : 84;
  const showToolbarBelow = worldBounds.y < topClearance + 12;
  const toolbarCenterX = clamp(
    worldBounds.x + worldBounds.width * 0.5,
    130 * invScale,
    Math.max(130 * invScale, pageWidth - 130 * invScale)
  );
  const toolbarTop = showToolbarBelow
    ? Math.min(pageHeight - 44, worldBounds.y + worldBounds.height + 18)
    : Math.max(8, worldBounds.y - topClearance);

  const beginDrag = (
    e: React.PointerEvent,
    type: 'move' | 'resize' | 'rotate' | 'endpoint',
    extra?: { handle?: ShapeResizeHandle; endpoint?: 'start' | 'end' }
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    if (isLocked) return;
    if (styleOpen) setStyleOpen(false);

    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }

    const surface = (e.currentTarget.closest('[data-page-surface]') as HTMLElement | null)
      ?.getBoundingClientRect();
    let startAngleDeg = 0;
    if (type === 'rotate' && surface) {
      const px = (e.clientX - surface.left) / zoom;
      const py = (e.clientY - surface.top) / zoom;
      startAngleDeg = (Math.atan2(py - frame.center.y, px - frame.center.x) * 180) / Math.PI;
    }

    const origPoint =
      extra?.endpoint === 'start'
        ? { x: stroke.points[0].x, y: stroke.points[0].y }
        : extra?.endpoint === 'end'
          ? { x: stroke.points[1].x, y: stroke.points[1].y }
          : undefined;

    dragRef.current = {
      type,
      handle: extra?.handle,
      endpoint: extra?.endpoint,
      origStroke: stroke,
      origFrame: frame,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startAngleDeg,
      origPoint,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const st = dragRef.current;
    if (!st) return;
    e.stopPropagation();

    const dx = (e.clientX - st.startClientX) / zoom;
    const dy = (e.clientY - st.startClientY) / zoom;

    if (st.type === 'move') {
      const moved = translateStroke(st.origStroke, dx, dy);
      onUpdateShape(st.origStroke.id, { points: moved.points }, false);
      return;
    }

    if (st.type === 'resize' && st.handle) {
      const next = resizeShapeStroke(
        st.origStroke,
        st.origFrame,
        st.handle,
        dx,
        dy,
        e.shiftKey
      );
      const nextFrame = getShapeLocalFrame(next);
      setHudText(`${Math.round(nextFrame.box.width)} × ${Math.round(nextFrame.box.height)} px`);
      onUpdateShape(st.origStroke.id, { points: next.points }, false);
      return;
    }

    if (st.type === 'rotate') {
      const surface = (e.currentTarget.closest('[data-page-surface]') as HTMLElement | null)
        ?.getBoundingClientRect();
      if (!surface) return;
      const px = (e.clientX - surface.left) / zoom;
      const py = (e.clientY - surface.top) / zoom;
      const currAngleDeg =
        (Math.atan2(py - st.origFrame.center.y, px - st.origFrame.center.x) * 180) / Math.PI;
      let deltaDeg = currAngleDeg - st.startAngleDeg;
      if (e.shiftKey) {
        const target = Math.round(((st.origStroke.rotationDeg ?? 0) + deltaDeg) / 15) * 15;
        deltaDeg = target - (st.origStroke.rotationDeg ?? 0);
      }
      const rotated = rotateShapeStroke(st.origStroke, st.origFrame.center, deltaDeg);
      setHudText(`${normalizeShapeAngleDeg(rotated.rotationDeg ?? 0)}°`);
      onUpdateShape(
        st.origStroke.id,
        { points: rotated.points, rotationDeg: rotated.rotationDeg },
        false
      );
      return;
    }

    if (st.type === 'endpoint' && st.endpoint && st.origPoint) {
      const nextPt = {
        x: clamp(st.origPoint.x + dx, 0, pageWidth),
        y: clamp(st.origPoint.y + dy, 0, pageHeight),
      };
      const updated = moveShapeEndpoint(st.origStroke, st.endpoint, nextPt);
      const len = Math.round(
        Math.hypot(updated.points[1].x - updated.points[0].x, updated.points[1].y - updated.points[0].y)
      );
      setHudText(`${len} px`);
      onUpdateShape(
        st.origStroke.id,
        { points: updated.points, rotationDeg: updated.rotationDeg },
        false
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const st = dragRef.current;
    if (!st) return;
    e.stopPropagation();
    dragRef.current = null;
    setHudText(null);
    onUpdateShape(st.origStroke.id, {}, true);
  };

  const boxLeft = frame.center.x - frame.box.width * 0.5;
  const boxTop = frame.center.y - frame.box.height * 0.5;

  return (
    <div
      data-testid={`shape-selection-${stroke.id}`}
      className="absolute inset-0 pointer-events-none z-20"
    >
      {/* Rotated Selection Box & Handles */}
      <div
        data-testid="shape-selection-box"
        onPointerDown={(e) => {
          if (isLocked) {
            e.stopPropagation();
            return;
          }
          beginDrag(e, 'move');
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          left: `${boxLeft}px`,
          top: `${boxTop}px`,
          width: `${frame.box.width}px`,
          height: `${frame.box.height}px`,
          transform: `rotate(${frame.rotationDeg}deg)`,
          transformOrigin: 'center center',
        }}
        className={`absolute pointer-events-auto rounded-[3px] ${
          isLocked
            ? 'border-2 border-dashed border-amber-400/90 bg-amber-400/[0.04] cursor-default'
            : 'border-2 border-[var(--studio-accent-solid)] bg-[var(--studio-accent-soft)]/10 cursor-move'
        }`}
      >
        {isLocked && (
          <div
            style={{
              transform: `scale(${invScale})`,
              transformOrigin: showToolbarBelow ? 'bottom left' : 'top left',
            }}
            className={`absolute ${
              showToolbarBelow ? '-top-7' : '-bottom-7'
            } left-0 flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-950/90 text-amber-300 border border-amber-400/40 font-mono text-[10px] font-medium whitespace-nowrap pointer-events-none shadow`}
          >
            <Lock className="w-2.5 h-2.5" />
            <span>Locked</span>
          </div>
        )}

        {!isLocked && !isLineOrArrow && (
          <>
            {/* Top rotation stem + handle */}
            <div
              className="absolute -top-7 left-1/2 -translate-x-1/2 w-px h-7 bg-[var(--studio-accent-solid)] pointer-events-none"
            />
            <div
              data-testid="shape-rotate-handle"
              onPointerDown={(e) => beginDrag(e, 'rotate')}
              title="Drag to rotate (Hold Shift for 15° snap)"
              className="absolute -top-10 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white border-2 border-[var(--studio-accent-solid)] shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing"
            >
              <RotateCw className="w-3 h-3 text-zinc-900" />
            </div>

            {/* Corner Resize Handles */}
            {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
              const pos =
                corner === 'nw'
                  ? '-top-2 -left-2 cursor-nwse-resize'
                  : corner === 'ne'
                    ? '-top-2 -right-2 cursor-nesw-resize'
                    : corner === 'sw'
                      ? '-bottom-2 -left-2 cursor-nesw-resize'
                      : '-bottom-2 -right-2 cursor-nwse-resize';
              return (
                <div
                  key={corner}
                  data-testid={`shape-handle-${corner}`}
                  onPointerDown={(e) => beginDrag(e, 'resize', { handle: corner })}
                  className={`absolute w-4 h-4 rounded-full bg-white border-2 border-[var(--studio-accent-solid)] shadow ${pos}`}
                />
              );
            })}

            {/* Edge Midpoint Resize Handles */}
            {(['n', 's', 'e', 'w'] as const).map((edge) => {
              const pos =
                edge === 'n'
                  ? '-top-1.5 left-1/2 -translate-x-1/2 w-6 h-2.5 cursor-ns-resize'
                  : edge === 's'
                    ? '-bottom-1.5 left-1/2 -translate-x-1/2 w-6 h-2.5 cursor-ns-resize'
                    : edge === 'w'
                      ? 'top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-6 cursor-ew-resize'
                      : 'top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-6 cursor-ew-resize';
              return (
                <div
                  key={edge}
                  data-testid={`shape-handle-${edge}`}
                  onPointerDown={(e) => beginDrag(e, 'resize', { handle: edge })}
                  className={`absolute rounded-full bg-white border border-[var(--studio-accent-solid)] shadow ${pos}`}
                />
              );
            })}
          </>
        )}
      </div>

      {/* Direct Endpoint Grips for Lines & Arrows */}
      {!isLocked && isLineOrArrow && (
        <>
          {(['start', 'end'] as const).map((ep) => {
            const pt = ep === 'start' ? stroke.points[0] : stroke.points[1];
            return (
              <div
                key={ep}
                data-testid={`shape-endpoint-${ep}`}
                onPointerDown={(e) => beginDrag(e, 'endpoint', { endpoint: ep })}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ left: `${pt.x - 8}px`, top: `${pt.y - 8}px` }}
                title={`Drag ${ep} point`}
                className="absolute w-4 h-4 rounded-full bg-white border-2 border-[var(--studio-accent-solid)] shadow-md pointer-events-auto cursor-crosshair"
              />
            );
          })}
        </>
      )}

      {/* Live Numeric HUD while Resizing / Rotating */}
      {hudText && (
        <div
          style={{
            left: `${worldBounds.x + worldBounds.width * 0.5}px`,
            top: `${Math.min(pageHeight - 26, worldBounds.y + worldBounds.height + 10)}px`,
            transform: `translateX(-50%) scale(${invScale})`,
          }}
          className="absolute px-2 py-0.5 rounded-md bg-zinc-950/92 text-white border border-[var(--studio-accent-ring)] font-mono text-[11px] tabular-nums shadow whitespace-nowrap pointer-events-none"
        >
          {hudText}
        </div>
      )}

      {/* Floating Shape Action & Style Toolbar */}
      <div
        data-testid={`shape-toolbar-${stroke.id}`}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          left: `${toolbarCenterX}px`,
          top: `${toolbarTop}px`,
          transform: `translateX(-50%) scale(${invScale})`,
          transformOrigin: showToolbarBelow ? 'top center' : 'bottom center',
        }}
        className="absolute pointer-events-auto z-40"
      >
        <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-[var(--studio-popover-bg)] text-zinc-800 dark:text-zinc-100 border border-[var(--studio-border)] shadow-xl backdrop-blur-xl whitespace-nowrap">
          <button
            type="button"
            data-testid="shape-style-btn"
            disabled={isLocked}
            aria-expanded={styleOpen}
            aria-label="Edit shape fill and border style"
            onClick={() => setStyleOpen((v) => !v)}
            className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              styleOpen
                ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] ring-1 ring-[var(--studio-accent-ring)]'
                : 'hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
            }`}
          >
            <span
              className="w-3.5 h-3.5 rounded-full border-2 shrink-0"
              style={{
                borderColor: stroke.color,
                backgroundColor: stroke.fillColor || 'transparent',
              }}
            />
            <Palette className="w-3.5 h-3.5 opacity-80" />
            <span>Style</span>
          </button>

          <div className="h-4 w-px bg-zinc-200 dark:bg-white/[0.1]" />

          <button
            type="button"
            data-testid="shape-lock-btn"
            aria-label={isLocked ? 'Unlock shape' : 'Lock shape'}
            title={isLocked ? 'Unlock shape (allow move, edit, erase)' : 'Lock shape (prevent move, edit, erase)'}
            onClick={() => onUpdateShape(stroke.id, { locked: !isLocked }, true)}
            className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors ${
              isLocked
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 ring-1 ring-amber-400/50'
                : 'hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
            }`}
          >
            {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            <span>{isLocked ? 'Unlock' : 'Lock'}</span>
          </button>

          <button
            type="button"
            aria-label="Send shape backward"
            title="Send Backward"
            disabled={isLocked}
            onClick={() => onReorderShape(stroke.id, 'backward')}
            className="p-1.5 rounded-lg hover:bg-black/[0.06] dark:hover:bg-white/[0.08] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            aria-label="Bring shape forward"
            title="Bring Forward"
            disabled={isLocked}
            onClick={() => onReorderShape(stroke.id, 'forward')}
            className="p-1.5 rounded-lg hover:bg-black/[0.06] dark:hover:bg-white/[0.08] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            data-testid="shape-duplicate-btn"
            aria-label="Duplicate shape"
            title="Duplicate"
            onClick={() => onDuplicateShape(stroke.id)}
            className="p-1.5 rounded-lg hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            data-testid="shape-delete-btn"
            aria-label="Delete shape"
            title={isLocked ? 'Unlock shape to delete' : 'Delete'}
            disabled={isLocked}
            onClick={() => onDeleteShape(stroke.id)}
            className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Shape Fill & Border Popover */}
        {styleOpen && !isLocked && (
          <div
            data-testid="shape-style-popover"
            style={
              !showToolbarBelow && toolbarTop < 290 && pageHeight - (worldBounds.y + worldBounds.height) > 260
                ? { top: `${Math.max(44, worldBounds.y + worldBounds.height + 14 - toolbarTop)}px` }
                : undefined
            }
            className={`studio-dock-sheet-enter w-[272px] p-3 rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-2xl space-y-3 text-left ${
              showToolbarBelow
                ? 'mt-2 origin-top'
                : toolbarTop < 290 && pageHeight - (worldBounds.y + worldBounds.height) > 260
                  ? 'absolute left-1/2 -translate-x-1/2 origin-top'
                  : 'absolute bottom-full mb-2 left-1/2 -translate-x-1/2 origin-bottom'
            }`}
          >
            {isClosed && (
              <div className="space-y-2 pb-2.5 border-b border-zinc-200/80 dark:border-white/[0.08]">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  <span>Fill</span>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    {stroke.fillColor ? `${fillPct}%` : 'None'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="shape-fill-none"
                    title="No Fill"
                    aria-label="No fill color"
                    onClick={() =>
                      onUpdateShape(stroke.id, { fillColor: undefined, fillOpacity: 0 }, true)
                    }
                    className={`w-6 h-6 rounded-full border flex items-center justify-center transition-transform ${
                      !stroke.fillColor
                        ? 'border-[var(--studio-accent-solid)] ring-2 ring-[var(--studio-accent-ring)] text-zinc-900 dark:text-white'
                        : 'border-zinc-300 dark:border-white/20 text-zinc-400 hover:scale-105'
                    }`}
                  >
                    <Ban className="w-3 h-3" />
                  </button>
                  {FILL_SWATCHES.map((hex) => {
                    const active = stroke.fillColor?.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        data-testid={`shape-fill-swatch-${hex.slice(1)}`}
                        aria-label={`Set shape fill color ${hex}`}
                        onClick={() =>
                          onUpdateShape(
                            stroke.id,
                            {
                              fillColor: hex,
                              fillOpacity:
                                stroke.fillOpacity && stroke.fillOpacity > 0.02
                                  ? stroke.fillOpacity
                                  : 0.3,
                            },
                            true
                          )
                        }
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-full border transition-transform ${
                          active
                            ? 'border-white ring-2 ring-[var(--studio-accent-solid)] scale-110'
                            : 'border-black/15 dark:border-white/20 hover:scale-105'
                        }`}
                      />
                    );
                  })}
                  <label
                    title="Custom fill color"
                    className="w-6 h-6 rounded-full border border-zinc-300 dark:border-white/20 overflow-hidden cursor-pointer shrink-0 flex items-center justify-center bg-gradient-to-tr from-sky-400 via-amber-300 to-rose-400"
                  >
                    <input
                      type="color"
                      data-testid="shape-fill-color-input"
                      aria-label="Custom shape fill color"
                      value={stroke.fillColor || '#38bdf8'}
                      onChange={(e) =>
                        onUpdateShape(
                          stroke.id,
                          {
                            fillColor: e.target.value,
                            fillOpacity:
                              stroke.fillOpacity && stroke.fillOpacity > 0.02
                                ? stroke.fillOpacity
                                : 0.3,
                          },
                          true
                        )
                      }
                      className="opacity-0 w-full h-full cursor-pointer"
                    />
                  </label>
                </div>

                {stroke.fillColor && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 w-12 shrink-0">
                      Opacity
                    </span>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      step={5}
                      data-testid="shape-fill-opacity-slider"
                      aria-label="Shape fill opacity"
                      value={Math.max(5, fillPct)}
                      onChange={(e) =>
                        onUpdateShape(
                          stroke.id,
                          { fillOpacity: Number(e.target.value) / 100 },
                          false
                        )
                      }
                      onPointerUp={() => onUpdateShape(stroke.id, {}, true)}
                      className="w-full accent-[var(--studio-accent-solid)] cursor-pointer"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                <span>Border</span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                  {stroke.widthMm.toFixed(1)} mm
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {BORDER_SWATCHES.map((hex) => {
                  const active = stroke.color.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      data-testid={`shape-border-swatch-${hex.slice(1)}`}
                      aria-label={`Set shape border color ${hex}`}
                      onClick={() => onUpdateShape(stroke.id, { color: hex }, true)}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full border transition-transform ${
                        active
                          ? 'border-white ring-2 ring-[var(--studio-accent-solid)] scale-110'
                          : 'border-black/20 dark:border-white/25 hover:scale-105'
                      }`}
                    />
                  );
                })}
                <label
                  title="Custom border color"
                  className="w-6 h-6 rounded-full border border-zinc-300 dark:border-white/20 overflow-hidden cursor-pointer shrink-0 flex items-center justify-center bg-gradient-to-tr from-zinc-700 via-sky-500 to-amber-500"
                >
                  <input
                    type="color"
                    data-testid="shape-border-color-input"
                    aria-label="Custom shape border color"
                    value={stroke.color}
                    onChange={(e) => onUpdateShape(stroke.id, { color: e.target.value }, true)}
                    className="opacity-0 w-full h-full cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex items-center gap-1">
                {WIDTH_PRESETS.map((w) => {
                  const active = Math.abs(stroke.widthMm - w) < 0.15;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onUpdateShape(stroke.id, { widthMm: w }, true)}
                      className={`flex-1 py-1 rounded-lg font-mono text-[11px] tabular-nums border transition-colors ${
                        active
                          ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent-ring)] text-[var(--studio-accent-text)] font-semibold'
                          : 'border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {w.toFixed(1)}
                    </button>
                  );
                })}
              </div>

              <input
                type="range"
                min={0.6}
                max={8}
                step={0.2}
                data-testid="shape-border-width-slider"
                aria-label="Shape border thickness"
                value={stroke.widthMm}
                onChange={(e) =>
                  onUpdateShape(stroke.id, { widthMm: Number(e.target.value) }, false)
                }
                onPointerUp={() => onUpdateShape(stroke.id, {}, true)}
                className="w-full accent-[var(--studio-accent-solid)] cursor-pointer"
              />

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
                {(['solid', 'dashed', 'dotted'] as const).map((stKind) => {
                  const active = activeBorderStyle === stKind;
                  return (
                    <button
                      key={stKind}
                      type="button"
                      data-testid={`shape-style-${stKind}`}
                      onClick={() => onUpdateShape(stroke.id, { strokeStyle: stKind }, true)}
                      className={`py-1 rounded-lg text-[11px] font-medium capitalize transition-colors ${
                        active
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {stKind}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
