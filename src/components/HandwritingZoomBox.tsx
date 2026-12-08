import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CornerDownLeft, X } from 'lucide-react';
import {
  clamp,
  dist,
  drawLiveStrokeOnCanvas,
  drawStrokeOnCanvas,
} from '../engine/inkEngine';
import {
  NotePage,
  PenToolKind,
  Stroke,
  StrokePoint,
  ToolKind,
  ZoomBoxState,
} from '../types/notebook';
import { getPagePalette } from '../utils/pageColor';

interface HandwritingZoomBoxProps {
  page: NotePage;
  pageNumber: number;
  zoomBox: ZoomBoxState;
  activeTool: ToolKind;
  penColor: string;
  penWidthMm: number;
  penOpacity: number;
  onMoveZoomBox: (x: number, y: number) => void;
  onCommitStroke: (pageId: string, stroke: Stroke) => void;
  onEraseAt: (pageId: string, x: number, y: number, isFirstInBatch: boolean) => void;
  onEndEraseBatch: (pageId: string) => void;
  onClose: () => void;
}

export const HandwritingZoomBox: React.FC<HandwritingZoomBoxProps> = ({
  page,
  pageNumber,
  zoomBox,
  activeTool,
  penColor,
  penWidthMm,
  penOpacity,
  onMoveZoomBox,
  onCommitStroke,
  onEraseAt,
  onEndEraseBatch,
  onClose,
}) => {
  const committedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const activePointsRef = useRef<StrokePoint[]>([]);
  const eraseBatchStartedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const boxDisplayW = 720;
  const scaleFactor = boxDisplayW / Math.max(1, zoomBox.width);
  const boxDisplayH = Math.round(zoomBox.height * scaleFactor);
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const pixelW = Math.round(boxDisplayW * dpr);
  const pixelH = Math.round(boxDisplayH * dpr);

  const palette = getPagePalette(page.theme, page.customBgColor);

  // Render background rules + existing strokes inside the zoomed window
  useLayoutEffect(() => {
    const canvas = committedCanvasRef.current;
    if (!canvas) return;
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelW, pixelH);

    // Paint page background + subtle guide lines matching the target page region
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, pixelW, pixelH);

    const totalScale = scaleFactor * dpr;
    ctx.save();
    ctx.scale(totalScale, totalScale);
    ctx.translate(-zoomBox.x, -zoomBox.y);

    // Draw guide lines for ruled / grid / dotted templates
    if (page.template === 'ruled' || page.template === 'cornell') {
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 0.8;
      const step = 32;
      const startY = Math.max(84, Math.floor(zoomBox.y / step) * step);
      for (let y = startY; y <= zoomBox.y + zoomBox.height; y += step) {
        ctx.beginPath();
        ctx.moveTo(zoomBox.x, y);
        ctx.lineTo(zoomBox.x + zoomBox.width, y);
        ctx.stroke();
      }
    } else if (page.template === 'grid') {
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 0.7;
      const step = 28;
      for (let x = Math.floor(zoomBox.x / step) * step; x <= zoomBox.x + zoomBox.width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, zoomBox.y);
        ctx.lineTo(x, zoomBox.y + zoomBox.height);
        ctx.stroke();
      }
      for (let y = Math.floor(zoomBox.y / step) * step; y <= zoomBox.y + zoomBox.height; y += step) {
        ctx.beginPath();
        ctx.moveTo(zoomBox.x, y);
        ctx.lineTo(zoomBox.x + zoomBox.width, y);
        ctx.stroke();
      }
    } else if (page.template === 'dotted') {
      ctx.fillStyle = palette.dot;
      const step = 26;
      for (let x = Math.floor(zoomBox.x / step) * step; x <= zoomBox.x + zoomBox.width; x += step) {
        for (let y = Math.floor(zoomBox.y / step) * step; y <= zoomBox.y + zoomBox.height; y += step) {
          ctx.beginPath();
          ctx.arc(x, y, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    for (const s of page.strokes) {
      drawStrokeOnCanvas(ctx, s, false);
    }
    ctx.restore();
  }, [page.strokes, page.template, palette, pixelW, pixelH, scaleFactor, dpr, zoomBox]);

  const toPageCoords = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const rect = padRef.current?.getBoundingClientRect();
      if (!rect) return { x: zoomBox.x, y: zoomBox.y };
      const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
      const ny = clamp((clientY - rect.top) / rect.height, 0, 1);
      return {
        x: zoomBox.x + nx * zoomBox.width,
        y: zoomBox.y + ny * zoomBox.height,
      };
    },
    [zoomBox]
  );

  const flushLive = useCallback(() => {
    rafRef.current = null;
    const canvas = liveCanvasRef.current;
    if (!canvas) return;
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    const ctx = canvas.getContext('2d', { desynchronized: true }) ?? canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelW, pixelH);

    const pts = activePointsRef.current;
    if (pts.length === 0) return;

    const penTool: PenToolKind =
      activeTool === 'highlighter' || activeTool === 'ballpoint' ? activeTool : 'fountain';

    ctx.save();
    ctx.scale(scaleFactor * dpr, scaleFactor * dpr);
    ctx.translate(-zoomBox.x, -zoomBox.y);
    drawLiveStrokeOnCanvas(ctx, pts, penTool, penWidthMm, penColor, penOpacity, false);
    ctx.restore();
  }, [activeTool, dpr, penColor, penOpacity, penWidthMm, pixelH, pixelW, scaleFactor, zoomBox.x, zoomBox.y]);

  const scheduleLive = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(flushLive);
  }, [flushLive]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const clearLive = useCallback(() => {
    const canvas = liveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.setTransform(1, 0, 0, 1, 0, 0);
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && !(e.pointerType === 'pen' && (e.buttons & 32) !== 0)) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    isDrawingRef.current = true;
    pointerIdRef.current = e.pointerId;
    const pt = toPageCoords(e.clientX, e.clientY);

    if (activeTool === 'eraser') {
      eraseBatchStartedRef.current = true;
      onEraseAt(page.id, pt.x, pt.y, true);
      return;
    }

    const p = e.pointerType === 'pen' && e.pressure > 0.02 ? clamp(e.pressure, 0.08, 1) : 0.56;
    activePointsRef.current = [{ x: pt.x, y: pt.y, pressure: p, t: e.timeStamp }];
    scheduleLive();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingRef.current || pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];

    if (activeTool === 'eraser') {
      for (const ev of events) {
        const pt = toPageCoords(ev.clientX, ev.clientY);
        onEraseAt(page.id, pt.x, pt.y, !eraseBatchStartedRef.current);
        eraseBatchStartedRef.current = true;
      }
      return;
    }

    let added = false;
    for (const ev of events) {
      const pt = toPageCoords(ev.clientX, ev.clientY);
      const prev = activePointsRef.current[activePointsRef.current.length - 1];
      if (!prev || dist(prev, pt) >= 0.4) {
        const p = ev.pointerType === 'pen' && ev.pressure > 0.02 ? clamp(ev.pressure, 0.08, 1) : 0.56;
        activePointsRef.current.push({ x: pt.x, y: pt.y, pressure: p, t: ev.timeStamp });
        added = true;
      }
    }
    if (added) scheduleLive();
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingRef.current || pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    isDrawingRef.current = false;
    pointerIdRef.current = null;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (activeTool === 'eraser') {
      if (eraseBatchStartedRef.current) {
        eraseBatchStartedRef.current = false;
        onEndEraseBatch(page.id);
      }
      return;
    }

    const pts = activePointsRef.current;
    activePointsRef.current = [];
    clearLive();
    if (pts.length === 0) return;

    const penTool: PenToolKind =
      activeTool === 'highlighter' || activeTool === 'ballpoint' ? activeTool : 'fountain';
    onCommitStroke(page.id, {
      id: `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      tool: penTool,
      color: penColor,
      widthMm: penWidthMm,
      opacity: penTool === 'highlighter' ? Math.min(penOpacity, 0.36) : penOpacity,
      points: pts,
      createdAt: Date.now(),
    });
  };

  const stepMove = (dx: number, dy: number) => {
    onMoveZoomBox(
      clamp(Math.round(zoomBox.x + dx), 0, Math.max(0, page.width - zoomBox.width)),
      clamp(Math.round(zoomBox.y + dy), 0, Math.max(0, page.height - zoomBox.height))
    );
  };

  const advanceLine = () => {
    const nextY = clamp(
      Math.round(zoomBox.y + Math.round(zoomBox.height * 0.72)),
      0,
      Math.max(0, page.height - zoomBox.height)
    );
    onMoveZoomBox(40, nextY);
  };

  return (
    <div
      data-testid="handwriting-zoom-box"
      className="fixed bottom-[82px] left-1/2 -translate-x-1/2 z-40 w-[min(744px,calc(100vw-24px))] rounded-2xl border border-zinc-300 dark:border-white/[0.14] bg-white/96 dark:bg-[#16171d]/96 backdrop-blur-md shadow-[0_24px_60px_-14px_rgba(0,0,0,0.55)] overflow-hidden select-none"
    >
      {/* Controls Bar */}
      <div className="h-9 px-3 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-zinc-50/90 dark:bg-black/25">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100 whitespace-nowrap">
            Zoom Box
          </span>
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono tabular-nums whitespace-nowrap">
            Page {pageNumber} · {scaleFactor.toFixed(1)}×
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="Shift Zoom Box Left"
            onClick={() => stepMove(-90, 0)}
            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08]"
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            title="Shift Zoom Box Up"
            onClick={() => stepMove(0, -64)}
            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08]"
          >
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            title="Shift Zoom Box Down"
            onClick={() => stepMove(0, 64)}
            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08]"
          >
            <ArrowDown size={14} />
          </button>
          <button
            type="button"
            title="Shift Zoom Box Right"
            onClick={() => stepMove(90, 0)}
            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08]"
          >
            <ArrowRight size={14} />
          </button>

          <span className="w-px h-4 bg-zinc-200 dark:bg-white/10 mx-1" />

          <button
            type="button"
            title="Advance to start of next line"
            onClick={advanceLine}
            className="h-7 px-2.5 rounded-lg bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] text-xs font-medium flex items-center gap-1.5 hover:brightness-105 whitespace-nowrap"
          >
            <CornerDownLeft size={13} />
            <span>Next Line</span>
          </button>

          <button
            type="button"
            title="Close Zoom Box"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/[0.08]"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Magnified Stylus Writing Canvas */}
      <div
        ref={padRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        style={{ height: `${Math.min(200, Math.max(150, boxDisplayH))}px` }}
        className="relative w-full cursor-crosshair overflow-hidden touch-none"
      >
        <canvas
          ref={committedCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
        <canvas
          ref={liveCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      </div>
    </div>
  );
};
