import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Bookmark } from 'lucide-react';
import {
  BoundingBox,
  canAppendIncrementalStroke,
  clamp,
  dist,
  drawLiveStrokeOnCanvas,
  drawStrokeOnCanvas,
  mmToPx,
  recognizeShape,
  translateStroke,
  Vec2,
} from '../engine/inkEngine';
import {
  EraserMode,
  NotePage,
  PageText,
  PenToolKind,
  RulerState,
  SelectionState,
  ShapeKind,
  StickyNote,
  Stroke,
  StrokePoint,
  ToolKind,
  ZoomBoxState,
} from '../types/notebook';
import { ContextMenuState } from './CanvasContextMenu';
import { ImageLayer } from './ImageLayer';
import { LassoOverlay } from './LassoOverlay';
import { PageBackground } from './PageBackground';
import { PdfTextSelectionLayer } from './PdfTextSelectionLayer';
import { RulerOverlay } from './RulerOverlay';
import { ShapeSelectionOverlay } from './ShapeSelectionOverlay';
import { StickyNoteLayer } from './StickyNoteLayer';
import { TextLayer } from './TextLayer';
import { isDarkPageTheme } from '../utils/pageColor';
import { findTopShapeAtPoint } from '../utils/shapeGeometry';
import {
  buildShapePresetPoints,
  projectPointToRulerEdge,
} from '../utils/studioLogic';
import {
  formatSnapshotDimensions,
  isValidSnapshotCrop,
  normalizeDragCropRect,
  SnapshotCropRect,
} from '../utils/snapshotCapture';

interface PageCanvasProps {
  page: NotePage;
  pageNumber: number;
  isActivePage: boolean;
  isNearViewport?: boolean;
  zoom: number;
  settledZoom?: number;
  activeTool: ToolKind;
  activeShapeKind?: ShapeKind;
  penColor: string;
  penWidthMm: number;
  penOpacity: number;
  shapeSnapEnabled: boolean;
  eraserMode: EraserMode;
  eraserSizePx: number;
  eraserHighlighterOnly: boolean;
  spacePanning: boolean;
  selectedImageId: string | null;
  selectedShapeId?: string | null;
  selectedTextId: string | null;
  selectedStickyNoteId?: string | null;
  editingTextId: string | null;
  selection: SelectionState | null;
  activeRuler?: RulerState | null;
  zoomBox?: ZoomBoxState | null;
  onActivatePage: (pageId: string) => void;
  onCanvasPointerDown?: () => void;
  onDrawingStateChange?: (isDrawing: boolean) => void;
  onCommitStroke: (pageId: string, stroke: Stroke) => void;
  onEraseAt: (pageId: string, x: number, y: number, isFirstInBatch: boolean) => void;
  onEndEraseBatch: (pageId: string) => void;
  onCompleteLasso: (pageId: string, polygon: Vec2[]) => void;
  onClearSelection: () => void;
  onSelectShape?: (shapeId: string | null) => void;
  onUpdateShape?: (pageId: string, strokeId: string, patch: Partial<Stroke>, commit?: boolean) => void;
  onDeleteShape?: (pageId: string, strokeId: string) => void;
  onDuplicateShape?: (pageId: string, strokeId: string) => void;
  onReorderShape?: (pageId: string, strokeId: string, dir: 'forward' | 'backward') => void;
  onSelectImage: (imageId: string | null) => void;
  onUpdateImage: (pageId: string, imageId: string, patch: any, commit?: boolean) => void;
  onDeleteImage: (pageId: string, imageId: string) => void;
  onDuplicateImage: (pageId: string, imageId: string) => void;
  onReorderImage: (pageId: string, imageId: string, dir: 'forward' | 'backward') => void;
  onSelectText: (textId: string | null) => void;
  onStartEditText: (textId: string) => void;
  onStopEditText: () => void;
  onUpdateText: (pageId: string, textId: string, patch: Partial<PageText>, commit?: boolean) => void;
  onDeleteText: (pageId: string, textId: string) => void;
  onDuplicateText: (pageId: string, textId: string) => void;
  onSelectStickyNote?: (id: string | null) => void;
  onUpdateStickyNote?: (
    pageId: string,
    id: string,
    patch: Partial<StickyNote>,
    commit?: boolean
  ) => void;
  onDeleteStickyNote?: (pageId: string, id: string) => void;
  onUpdateRuler?: (next: RulerState) => void;
  onCloseRuler?: () => void;
  onMoveZoomBox?: (x: number, y: number) => void;
  onToggleBookmark?: (pageId: string) => void;
  onOpenContextMenu: (menu: ContextMenuState) => void;
  onHoverPagePoint?: (pageId: string, pt: Vec2) => void;
  onDropImageFiles: (pageId: string, files: File[], x: number, y: number) => void;
  onDropPdfFiles: (files: File[]) => void;
  onMoveSelection: (dx: number, dy: number, commit: boolean) => void;
  onScaleSelection: (ox: number, oy: number, sx: number, sy: number, commit: boolean) => void;
  onRotateSelection: (cx: number, cy: number, angleRad: number, commit: boolean) => void;
  onCaptureSnapshot?: (pageId: string, cropRect?: SnapshotCropRect) => void;
}

export const PageCanvas: React.FC<PageCanvasProps> = React.memo(
  ({
    page,
    pageNumber,
    isActivePage,
    isNearViewport = true,
    zoom,
    settledZoom,
    activeTool,
    activeShapeKind = 'rectangle',
    penColor,
    penWidthMm,
    penOpacity,
    shapeSnapEnabled,
    eraserMode,
    eraserSizePx,
    eraserHighlighterOnly,
    spacePanning,
    selectedImageId,
    selectedShapeId = null,
    selectedTextId,
    selectedStickyNoteId = null,
    editingTextId,
    selection,
    activeRuler = null,
    zoomBox = null,
    onActivatePage,
    onCanvasPointerDown,
    onDrawingStateChange,
    onCommitStroke,
    onEraseAt,
    onEndEraseBatch,
    onCompleteLasso,
    onClearSelection,
    onSelectShape,
    onUpdateShape,
    onDeleteShape,
    onDuplicateShape,
    onReorderShape,
    onSelectImage,
    onUpdateImage,
    onDeleteImage,
    onDuplicateImage,
    onReorderImage,
    onSelectText,
    onStartEditText,
    onStopEditText,
    onUpdateText,
    onDeleteText,
    onDuplicateText,
    onSelectStickyNote,
    onUpdateStickyNote,
    onDeleteStickyNote,
    onUpdateRuler,
    onCloseRuler,
    onMoveZoomBox,
    onToggleBookmark,
    onOpenContextMenu,
    onHoverPagePoint,
    onDropImageFiles,
    onDropPdfFiles,
    onMoveSelection,
    onScaleSelection,
    onRotateSelection,
    onCaptureSnapshot,
  }) => {
    const surfaceRef = useRef<HTMLDivElement | null>(null);
    const committedHighlighterCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const committedInkCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const liveInkCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const liveLassoPathRef = useRef<SVGPathElement | null>(null);
    const cursorIndicatorRef = useRef<HTMLDivElement | null>(null);
    const renderedStrokesRef = useRef<Stroke[]>([]);
    const renderedSpecKeyRef = useRef<string>('');
    const liveDirtyRectRef = useRef<BoundingBox | null>(null);

    const isDrawingRef = useRef(false);
    const activePointerIdRef = useRef<number | null>(null);
    const lastRecordedTimeRef = useRef<number>(0);
    const lastPenActivityTimeRef = useRef<number>(0);
    const tempEraserRef = useRef(false);
    const activePointsRef = useRef<StrokePoint[]>([]);
    const lassoPointsRef = useRef<Vec2[]>([]);
    const snapshotStartRef = useRef<Vec2 | null>(null);
    const shapeOriginRef = useRef<StrokePoint | null>(null);
    const snapTimerRef = useRef<number | null>(null);
    const snapAnchorRef = useRef<Vec2 | null>(null);
    const snappedShapeRef = useRef<{ shapeType: ShapeKind; points: StrokePoint[] } | null>(null);
    const eraseBatchStartedRef = useRef(false);
    const rafIdRef = useRef<number | null>(null);
    const surfaceRectRef = useRef<DOMRect | null>(null);
    const processRawPointerEventRef = useRef<(ev: PointerEvent) => void>(() => {});
    const zoomReticleDragRef = useRef<{
      startX: number;
      startY: number;
      originX: number;
      originY: number;
    } | null>(null);
    const panDragShapeRef = useRef<{
      pointerId: number;
      stroke: Stroke;
      startClientX: number;
      startClientY: number;
      moved: boolean;
    } | null>(null);

    const [snapToast, setSnapToast] = useState<string | null>(null);
    const [snappedRulerEdge, setSnappedRulerEdge] = useState<'top' | 'bottom' | null>(null);
    const [isDragOver, setIsDragOver] = useState(false);
    const [snapshotDraft, setSnapshotDraft] = useState<SnapshotCropRect | null>(null);

    const scaledW = Math.round(page.width * zoom);
    const scaledH = Math.round(page.height * zoom);
    const effectiveSettledZoom = settledZoom ?? zoom;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const canvasScale = Math.min(
      Math.max(1, effectiveSettledZoom * dpr),
      2.5,
      3072 / Math.max(page.width, page.height)
    );
    const pixelW = Math.max(1, Math.round(page.width * canvasScale));
    const pixelH = Math.max(1, Math.round(page.height * canvasScale));

    useEffect(() => {
      surfaceRectRef.current = null;
    }, [zoom]);

    useEffect(() => {
      if (activeTool !== 'snapshot') {
        snapshotStartRef.current = null;
        setSnapshotDraft(null);
      }
      if (activeTool !== 'pan') {
        panDragShapeRef.current = null;
      }
    }, [activeTool]);

    const isDarkPaper = isDarkPageTheme(page.theme, page.customBgColor);
    const hasHighlighterStrokes = useMemo(
      () => page.strokes.some((s) => s.tool === 'highlighter'),
      [page.strokes]
    );
    const selectionKey = selection?.pageId === page.id ? selection.strokeIds.join(',') : '';
    const selectedStrokeSet = useMemo(
      () => new Set(selection?.pageId === page.id ? selection.strokeIds : []),
      [selectionKey]
    );
    const selectedShape = useMemo(
      () =>
        selectedShapeId
          ? page.strokes.find((s) => s.id === selectedShapeId && s.isShape) ?? null
          : null,
      [page.strokes, selectedShapeId]
    );

    const getLiveInkContext = useCallback((canvas: HTMLCanvasElement): CanvasRenderingContext2D | null => {
      try {
        const lowLatencyCtx = canvas.getContext('2d', { desynchronized: true });
        if (lowLatencyCtx) return lowLatencyCtx;
      } catch {
        // Fallback to standard 2D context if desynchronized rendering is unsupported
      }
      return canvas.getContext('2d');
    }, []);

    const clearSnapTimer = () => {
      if (snapTimerRef.current !== null) {
        window.clearTimeout(snapTimerRef.current);
        snapTimerRef.current = null;
      }
    };

    const clearLiveLayers = useCallback(() => {
      const liveCanvas = liveInkCanvasRef.current;
      if (liveCanvas && liveCanvas.width > 0 && liveCanvas.height > 0) {
        const ctx = getLiveInkContext(liveCanvas);
        if (ctx) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          const prev = liveDirtyRectRef.current;
          if (prev) {
            const scaleX = liveCanvas.width / page.width;
            const scaleY = liveCanvas.height / page.height;
            const rx = Math.max(0, Math.floor(prev.x * scaleX) - 4);
            const ry = Math.max(0, Math.floor(prev.y * scaleY) - 4);
            const rw = Math.min(liveCanvas.width - rx, Math.ceil(prev.width * scaleX) + 8);
            const rh = Math.min(liveCanvas.height - ry, Math.ceil(prev.height * scaleY) + 8);
            if (rw > 0 && rh > 0) {
              ctx.clearRect(rx, ry, rw, rh);
            }
          } else {
            ctx.clearRect(0, 0, liveCanvas.width, liveCanvas.height);
          }
        }
      }
      liveDirtyRectRef.current = null;
      if (liveLassoPathRef.current) {
        liveLassoPathRef.current.setAttribute('d', '');
      }
    }, [getLiveInkContext, page.width, page.height]);

    // Release live canvas GPU memory on inactive or off-screen pages when idle
    useEffect(() => {
      if ((!isActivePage || !isNearViewport) && !isDrawingRef.current) {
        const liveCanvas = liveInkCanvasRef.current;
        if (liveCanvas && (liveCanvas.width !== 0 || liveCanvas.height !== 0)) {
          liveCanvas.width = 0;
          liveCanvas.height = 0;
          liveDirtyRectRef.current = null;
        }
      }
    }, [isActivePage, isNearViewport]);

    // Paint committed strokes incrementally onto HiDPI canvases, then clear live preview in the same layout pass (zero flicker)
    useLayoutEffect(() => {
      const hlCanvas = committedHighlighterCanvasRef.current;
      const inkCanvas = committedInkCanvasRef.current;

      if (!isNearViewport) {
        if (hlCanvas && (hlCanvas.width !== 0 || hlCanvas.height !== 0)) {
          hlCanvas.width = 0;
          hlCanvas.height = 0;
        }
        if (inkCanvas && (inkCanvas.width !== 0 || inkCanvas.height !== 0)) {
          inkCanvas.width = 0;
          inkCanvas.height = 0;
        }
        renderedStrokesRef.current = [];
        renderedSpecKeyRef.current = '';
        return;
      }

      if (hlCanvas && inkCanvas) {
        let resized = false;
        const targetHlW = hasHighlighterStrokes ? pixelW : 0;
        const targetHlH = hasHighlighterStrokes ? pixelH : 0;
        if (hlCanvas.width !== targetHlW || hlCanvas.height !== targetHlH) {
          hlCanvas.width = targetHlW;
          hlCanvas.height = targetHlH;
          resized = true;
        }
        if (inkCanvas.width !== pixelW || inkCanvas.height !== pixelH) {
          inkCanvas.width = pixelW;
          inkCanvas.height = pixelH;
          resized = true;
        }

        const hlCtx = hasHighlighterStrokes ? hlCanvas.getContext('2d') : null;
        const inkCtx = inkCanvas.getContext('2d');
        const scaleX = pixelW / page.width;
        const scaleY = pixelH / page.height;
        const specKey = `${page.id}|${page.width}|${page.height}|${pixelW}|${pixelH}|${hasHighlighterStrokes ? 1 : 0}|${selectionKey}`;

        if (inkCtx) {
          if (
            !resized &&
            renderedSpecKeyRef.current === specKey &&
            canAppendIncrementalStroke(renderedStrokesRef.current, page.strokes)
          ) {
            const addedStroke = page.strokes[page.strokes.length - 1];
            const targetCtx = addedStroke.tool === 'highlighter' ? hlCtx : inkCtx;
            if (targetCtx) {
              targetCtx.save();
              targetCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
              drawStrokeOnCanvas(targetCtx, addedStroke, selectedStrokeSet.has(addedStroke.id));
              targetCtx.restore();
            }
          } else {
            if (hlCtx) {
              hlCtx.setTransform(1, 0, 0, 1, 0, 0);
              hlCtx.clearRect(0, 0, pixelW, pixelH);
              hlCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
            }
            inkCtx.setTransform(1, 0, 0, 1, 0, 0);
            inkCtx.clearRect(0, 0, pixelW, pixelH);
            inkCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

            for (const s of page.strokes) {
              const targetCtx = s.tool === 'highlighter' ? hlCtx : inkCtx;
              if (targetCtx) {
                drawStrokeOnCanvas(targetCtx, s, selectedStrokeSet.has(s.id));
              }
            }
            if (hlCtx) hlCtx.globalAlpha = 1;
            inkCtx.globalAlpha = 1;
          }

          renderedStrokesRef.current = page.strokes;
          renderedSpecKeyRef.current = specKey;
        }
      }

      if (!isDrawingRef.current) {
        clearLiveLayers();
      }
    }, [
      isNearViewport,
      hasHighlighterStrokes,
      page.id,
      page.width,
      page.height,
      page.strokes,
      pixelW,
      pixelH,
      selectionKey,
      selectedStrokeSet,
      clearLiveLayers,
    ]);

    const getPageCoords = useCallback(
      (clientX: number, clientY: number): Vec2 => {
        let rect = surfaceRectRef.current;
        if (!rect && surfaceRef.current) {
          rect = surfaceRef.current.getBoundingClientRect();
          surfaceRectRef.current = rect;
        }
        if (!rect) return { x: 0, y: 0 };
        return {
          x: (clientX - rect.left) / zoom,
          y: (clientY - rect.top) / zoom,
        };
      },
      [zoom]
    );

    const updateCursorOverlay = useCallback(
      (pt: Vec2 | null, isActivelyDrawing = false) => {
        const el = cursorIndicatorRef.current;
        if (!el) return;
        if (
          !pt ||
          spacePanning ||
          activeTool === 'pan' ||
          activeTool === 'lasso' ||
          activeTool === 'textSelect' ||
          activeTool === 'snapshot'
        ) {
          el.style.opacity = '0';
          return;
        }
        const effectiveTool = tempEraserRef.current ? 'eraser' : activeTool;
        if (effectiveTool === 'eraser') {
          const r = eraserSizePx * zoom;
          el.style.width = `${r * 2}px`;
          el.style.height = `${r * 2}px`;
          el.style.borderColor = eraserMode === 'precision' ? '#38bdf8' : '#f43f5e';
          el.style.backgroundColor = isDarkPaper ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
          el.style.borderStyle = 'dashed';
          el.style.transform = `translate3d(${pt.x * zoom - r}px, ${pt.y * zoom - r}px, 0)`;
          el.style.opacity = '1';
        } else {
          const nibPx = clamp(mmToPx(penWidthMm) * zoom * 0.5, 1.8, 16);
          el.style.width = `${nibPx * 2}px`;
          el.style.height = `${nibPx * 2}px`;
          el.style.borderColor = penColor;
          el.style.backgroundColor = 'transparent';
          el.style.borderStyle = 'solid';
          el.style.transform = `translate3d(${pt.x * zoom - nibPx}px, ${pt.y * zoom - nibPx}px, 0)`;
          el.style.opacity = isActivelyDrawing ? '0.28' : '0.6';
        }
      },
      [spacePanning, activeTool, eraserSizePx, zoom, eraserMode, isDarkPaper, penWidthMm, penColor]
    );

    /**
     * Updates the live stroke directly on a 2D Canvas at display refresh rate using
     * dirty-rect clearing (zero SVG string parsing or DOM mutation).
     */
    const flushLiveRender = useCallback(() => {
      rafIdRef.current = null;
      if (!isDrawingRef.current) return;

      const effectiveTool = tempEraserRef.current ? 'eraser' : activeTool;

      if (effectiveTool === 'lasso') {
        const pathEl = liveLassoPathRef.current;
        if (!pathEl) return;
        const lpts = lassoPointsRef.current;
        if (lpts.length < 2) {
          pathEl.setAttribute('d', '');
          return;
        }
        const d =
          lpts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') +
          ' Z';
        pathEl.setAttribute('d', d);
        return;
      }

      if (
        effectiveTool === 'highlighter' ||
        effectiveTool === 'fountain' ||
        effectiveTool === 'ballpoint' ||
        effectiveTool === 'shape'
      ) {
        const liveCanvas = liveInkCanvasRef.current;
        if (!liveCanvas) return;
        if (liveCanvas.width !== pixelW || liveCanvas.height !== pixelH) {
          liveCanvas.width = pixelW;
          liveCanvas.height = pixelH;
          liveDirtyRectRef.current = null;
        }
        const ctx = getLiveInkContext(liveCanvas);
        if (!ctx) return;

        const scaleX = pixelW / page.width;
        const scaleY = pixelH / page.height;

        const prevDirty = liveDirtyRectRef.current;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (prevDirty) {
          const rx = Math.max(0, Math.floor(prevDirty.x * scaleX) - 4);
          const ry = Math.max(0, Math.floor(prevDirty.y * scaleY) - 4);
          const rw = Math.min(pixelW - rx, Math.ceil(prevDirty.width * scaleX) + 8);
          const rh = Math.min(pixelH - ry, Math.ceil(prevDirty.height * scaleY) + 8);
          if (rw > 0 && rh > 0) {
            ctx.clearRect(rx, ry, rw, rh);
          }
        }

        const snapped = snappedShapeRef.current;
        const pts = snapped ? snapped.points : activePointsRef.current;
        const renderTool: PenToolKind =
          effectiveTool === 'shape' ? 'ballpoint' : (effectiveTool as PenToolKind);
        ctx.save();
        ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
        liveDirtyRectRef.current = drawLiveStrokeOnCanvas(
          ctx,
          pts,
          renderTool,
          penWidthMm,
          penColor,
          penOpacity,
          Boolean(snapped),
          snapped?.shapeType
        );
        ctx.restore();
      }
    }, [
      activeTool,
      getLiveInkContext,
      penWidthMm,
      penColor,
      penOpacity,
      pixelW,
      pixelH,
      page.width,
      page.height,
    ]);

    const scheduleLiveRender = useCallback(() => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(flushLiveRender);
    }, [flushLiveRender]);

    useLayoutEffect(() => {
      if (isActivePage && isNearViewport && isDrawingRef.current) {
        flushLiveRender();
      }
    }, [isActivePage, isNearViewport, flushLiveRender]);

    useEffect(() => {
      const invalidateRect = () => {
        if (!isDrawingRef.current) surfaceRectRef.current = null;
      };
      window.addEventListener('scroll', invalidateRect, { passive: true, capture: true });
      window.addEventListener('resize', invalidateRect, { passive: true });
      return () => {
        window.removeEventListener('scroll', invalidateRect, true);
        window.removeEventListener('resize', invalidateRect);
        clearSnapTimer();
        if (rafIdRef.current !== null) window.cancelAnimationFrame(rafIdRef.current);
      };
    }, []);

    const scheduleShapeSnap = useCallback(
      (tool: PenToolKind) => {
        clearSnapTimer();
        if (!shapeSnapEnabled) return;
        snapTimerRef.current = window.setTimeout(() => {
          if (!isDrawingRef.current || snappedShapeRef.current) return;
          const recognized = recognizeShape(activePointsRef.current, tool);
          if (recognized) {
            snappedShapeRef.current = recognized;
            setSnapToast(recognized.shapeType.charAt(0).toUpperCase() + recognized.shapeType.slice(1));
            flushLiveRender();
          }
        }, 650);
      },
      [shapeSnapEnabled, flushLiveRender]
    );

    const computePointPressure = useCallback((ev: PointerEvent, prev?: StrokePoint, pt?: Vec2): number => {
      if (ev.pointerType === 'pen') {
        // Guard against initial or raw-update zero-pressure contact frames on some tablet drivers
        const rawP = ev.pressure > 0.02 ? ev.pressure : prev?.pressure ?? 0.45;
        return clamp(rawP, 0.06, 1);
      }
      if (prev && pt) {
        const d = dist(prev, pt);
        const dt =
          prev.t !== undefined && ev.timeStamp > prev.t ? Math.max(1, ev.timeStamp - prev.t) : 14;
        const speed = d / dt; // px per ms
        return clamp(0.78 - speed * 0.14, 0.28, 0.82);
      }
      return 0.58;
    }, []);

    const recordMoveSamples = useCallback(
      (events: PointerEvent[], fallbackEvent?: PointerEvent) => {
        if (!isDrawingRef.current) return;
        const effectiveTool = tempEraserRef.current ? 'eraser' : activeTool;

        if (effectiveTool === 'eraser') {
          let processed = false;
          for (const ev of events) {
            if (ev.timeStamp + 1 < lastRecordedTimeRef.current) continue;
            lastRecordedTimeRef.current = Math.max(lastRecordedTimeRef.current, ev.timeStamp);
            const p = getPageCoords(ev.clientX, ev.clientY);
            onEraseAt(page.id, p.x, p.y, !eraseBatchStartedRef.current);
            eraseBatchStartedRef.current = true;
            processed = true;
          }
          if (processed) return;
          return;
        }

        if (effectiveTool === 'lasso') {
          let added = false;
          for (const ev of events) {
            if (ev.timeStamp + 1 < lastRecordedTimeRef.current) continue;
            const p = getPageCoords(ev.clientX, ev.clientY);
            const last = lassoPointsRef.current[lassoPointsRef.current.length - 1];
            if (Math.abs(ev.timeStamp - lastRecordedTimeRef.current) < 0.01 && last && dist(last, p) < 0.25) {
              continue;
            }
            lastRecordedTimeRef.current = Math.max(lastRecordedTimeRef.current, ev.timeStamp);
            if (!last || dist(last, p) >= clamp(2.0 / zoom, 0.8, 3.0)) {
              lassoPointsRef.current.push(p);
              added = true;
            }
          }
          if (added) scheduleLiveRender();
          return;
        }

        if (effectiveTool === 'snapshot' && snapshotStartRef.current) {
          const refEv = fallbackEvent ?? events[events.length - 1];
          if (refEv) {
            const pt = getPageCoords(refEv.clientX, refEv.clientY);
            setSnapshotDraft(
              normalizeDragCropRect(snapshotStartRef.current, pt, page.width, page.height)
            );
          }
          return;
        }

        if (effectiveTool === 'shape' && shapeOriginRef.current) {
          const refEv = fallbackEvent ?? events[events.length - 1];
          if (refEv) {
            const pt = getPageCoords(refEv.clientX, refEv.clientY);
            const endPt: StrokePoint = {
              x: pt.x,
              y: pt.y,
              pressure: shapeOriginRef.current.pressure,
              t: refEv.timeStamp,
            };
            snappedShapeRef.current = {
              shapeType: activeShapeKind,
              points: buildShapePresetPoints(activeShapeKind, shapeOriginRef.current, endPt),
            };
            scheduleLiveRender();
          }
          return;
        }

        if (snappedShapeRef.current) {
          const refEv = fallbackEvent ?? events[events.length - 1];
          if (refEv && snappedShapeRef.current.shapeType === 'line') {
            const pt = getPageCoords(refEv.clientX, refEv.clientY);
            const start = snappedShapeRef.current.points[0];
            snappedShapeRef.current = {
              shapeType: 'line',
              points: [start, { x: pt.x, y: pt.y, pressure: start.pressure, t: refEv.timeStamp }],
            };
            scheduleLiveRender();
          }
          return;
        }

        const minStep = clamp(0.65 / zoom, 0.25, 1.0);
        let addedInk = false;
        let nextRulerEdge: 'top' | 'bottom' | null = null;

        for (const ev of events) {
          // Tolerate minor timestamp inversion between pointerrawupdate and coalesced pointermove on tablet drivers
          if (ev.timeStamp + 1 < lastRecordedTimeRef.current) continue;
          let p = getPageCoords(ev.clientX, ev.clientY);
          let snappedOnRuler = false;
          if (activeRuler && isActivePage && !ev.altKey) {
            const proj = projectPointToRulerEdge(p, activeRuler, 24);
            if (proj.snapped) {
              p = { x: proj.x, y: proj.y };
              snappedOnRuler = true;
              nextRulerEdge = proj.edge;
            }
          }
          const prev = activePointsRef.current[activePointsRef.current.length - 1];

          if (Math.abs(ev.timeStamp - lastRecordedTimeRef.current) < 0.01 && prev && dist(prev, p) < 0.15) {
            continue;
          }
          lastRecordedTimeRef.current = Math.max(lastRecordedTimeRef.current, ev.timeStamp);

          if (!prev || dist(prev, p) >= minStep) {
            const pressure = computePointPressure(ev, prev, p);
            activePointsRef.current.push({ x: p.x, y: p.y, pressure, t: ev.timeStamp });
            addedInk = true;
          }

          if (
            shapeSnapEnabled &&
            !snappedOnRuler &&
            (!snapAnchorRef.current || dist(snapAnchorRef.current, p) > 6)
          ) {
            snapAnchorRef.current = p;
            scheduleShapeSnap(effectiveTool as PenToolKind);
          }
        }

        if (activeRuler) {
          setSnappedRulerEdge((curr) => (curr === nextRulerEdge ? curr : nextRulerEdge));
        }

        if (addedInk) {
          scheduleLiveRender();
        }
      },
      [
        activeRuler,
        activeShapeKind,
        activeTool,
        computePointPressure,
        getPageCoords,
        isActivePage,
        onEraseAt,
        page.id,
        page.width,
        page.height,
        scheduleLiveRender,
        scheduleShapeSnap,
        shapeSnapEnabled,
        zoom,
      ]
    );

    useEffect(() => {
      processRawPointerEventRef.current = (ev: PointerEvent) => {
        if (!isDrawingRef.current || activePointerIdRef.current !== ev.pointerId) return;
        if (ev.pointerType === 'pen') {
          lastPenActivityTimeRef.current = performance.now();
        }
        recordMoveSamples([ev], ev);
      };
    }, [recordMoveSamples]);

    // Capture raw tablet/digitizer samples before frame coalescing when Chromium supports pointerrawupdate
    useEffect(() => {
      const el = surfaceRef.current;
      if (!el) return;
      const onRawUpdate = (ev: Event) => {
        processRawPointerEventRef.current(ev as PointerEvent);
      };
      el.addEventListener('pointerrawupdate', onRawUpdate, { passive: true });
      return () => {
        el.removeEventListener('pointerrawupdate', onRawUpdate);
      };
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      // Palm rejection: ignore accidental touch events right after active stylus usage
      if (e.pointerType === 'touch' && performance.now() - lastPenActivityTimeRef.current < 650) {
        return;
      }

      // Do not let secondary touches/clicks interrupt an active stylus/mouse stroke
      if (isDrawingRef.current && activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
        return;
      }

      if (e.pointerType === 'pen') {
        lastPenActivityTimeRef.current = performance.now();
      }

      onCanvasPointerDown?.();
      onActivatePage(page.id);
      if (selectedTextId) onSelectText(null);
      if (selectedStickyNoteId) onSelectStickyNote?.(null);
      if (editingTextId) onStopEditText();

      if (!spacePanning && activeTool === 'pan' && e.button === 0) {
        surfaceRectRef.current = surfaceRef.current?.getBoundingClientRect() ?? null;
        const pt = getPageCoords(e.clientX, e.clientY);
        const hitShape = findTopShapeAtPoint(page.strokes, pt, 10 / zoom);
        if (hitShape) {
          e.stopPropagation();
          e.preventDefault();
          if (selectedImageId) onSelectImage(null);
          if (selection) onClearSelection();
          onSelectShape?.(hitShape.id);
          if (!hitShape.locked) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore synthetic pointer
            }
            panDragShapeRef.current = {
              pointerId: e.pointerId,
              stroke: hitShape,
              startClientX: e.clientX,
              startClientY: e.clientY,
              moved: false,
            };
          }
          return;
        }
        if (selectedImageId) onSelectImage(null);
        if (selectedShapeId) onSelectShape?.(null);
        return;
      }

      if (spacePanning || activeTool === 'pan' || activeTool === 'textSelect') return;

      const isBarrelButton = e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32) !== 0);
      // Windows Ink / XP-Pen drivers occasionally fire quick pen taps with button === -1 and buttons bit 1 set
      const isPenPrimaryContact =
        e.pointerType === 'pen' && e.button === -1 && (e.buttons & 1) !== 0;
      if (e.button !== 0 && !isBarrelButton && !isPenPrimaryContact) return;

      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore if synthetic pointer
      }
      surfaceRectRef.current = surfaceRef.current?.getBoundingClientRect() ?? null;

      let pt = getPageCoords(e.clientX, e.clientY);

      if (selectedImageId) onSelectImage(null);
      if (selectedShapeId) onSelectShape?.(null);
      if (selection && activeTool !== 'lasso') onClearSelection();

      const useEraser =
        isBarrelButton &&
        (activeTool === 'fountain' ||
          activeTool === 'ballpoint' ||
          activeTool === 'highlighter' ||
          activeTool === 'shape');
      tempEraserRef.current = useEraser;
      const effectiveTool = useEraser ? 'eraser' : activeTool;

      isDrawingRef.current = true;
      onDrawingStateChange?.(true);
      activePointerIdRef.current = e.pointerId;
      lastRecordedTimeRef.current = e.timeStamp;
      snappedShapeRef.current = null;
      shapeOriginRef.current = null;
      clearLiveLayers();
      setSnapToast(null);
      updateCursorOverlay(pt, true);

      if (effectiveTool === 'eraser') {
        eraseBatchStartedRef.current = true;
        onEraseAt(page.id, pt.x, pt.y, true);
        return;
      }

      if (effectiveTool === 'lasso') {
        onClearSelection();
        lassoPointsRef.current = [pt];
        scheduleLiveRender();
        return;
      }

      if (effectiveTool === 'snapshot') {
        snapshotStartRef.current = pt;
        setSnapshotDraft({
          x: clamp(pt.x, 0, page.width),
          y: clamp(pt.y, 0, page.height),
          width: 0,
          height: 0,
        });
        return;
      }

      const pressure = computePointPressure(e.nativeEvent);

      if (effectiveTool === 'shape') {
        const originPt: StrokePoint = { x: pt.x, y: pt.y, pressure, t: e.timeStamp };
        shapeOriginRef.current = originPt;
        snappedShapeRef.current = {
          shapeType: activeShapeKind,
          points: buildShapePresetPoints(activeShapeKind, originPt, originPt),
        };
        scheduleLiveRender();
        return;
      }

      let snappedOnRuler = false;
      if (activeRuler && isActivePage && !e.altKey) {
        const proj = projectPointToRulerEdge(pt, activeRuler, 24);
        if (proj.snapped) {
          pt = { x: proj.x, y: proj.y };
          snappedOnRuler = true;
          setSnappedRulerEdge(proj.edge);
        } else {
          setSnappedRulerEdge(null);
        }
      }

      activePointsRef.current = [{ x: pt.x, y: pt.y, pressure, t: e.timeStamp }];
      snapAnchorRef.current = pt;
      if (!snappedOnRuler) {
        scheduleShapeSnap(effectiveTool as PenToolKind);
      }
      scheduleLiveRender();
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'pen') {
        lastPenActivityTimeRef.current = performance.now();
      }

      const shapeDrag = panDragShapeRef.current;
      if (shapeDrag && shapeDrag.pointerId === e.pointerId) {
        e.stopPropagation();
        if (!shapeDrag.moved && Math.hypot(e.clientX - shapeDrag.startClientX, e.clientY - shapeDrag.startClientY) < 2) {
          return;
        }
        shapeDrag.moved = true;
        const dx = (e.clientX - shapeDrag.startClientX) / zoom;
        const dy = (e.clientY - shapeDrag.startClientY) / zoom;
        const movedStroke = translateStroke(shapeDrag.stroke, dx, dy);
        onUpdateShape?.(page.id, shapeDrag.stroke.id, { points: movedStroke.points }, false);
        return;
      }

      if (!isDrawingRef.current) {
        if (e.pointerType === 'touch' && performance.now() - lastPenActivityTimeRef.current < 650) {
          return;
        }
        const hoverPt = getPageCoords(e.clientX, e.clientY);
        updateCursorOverlay(hoverPt, false);
        onHoverPagePoint?.(page.id, hoverPt);
        return;
      }

      if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
        return;
      }

      const pt = getPageCoords(e.clientX, e.clientY);
      updateCursorOverlay(pt, true);

      const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
      const events = coalesced.length > 0 ? coalesced : [e.nativeEvent];
      recordMoveSamples(events, e.nativeEvent);
    };

    const finishPointerGesture = (e: React.PointerEvent<HTMLDivElement>) => {
      const shapeDrag = panDragShapeRef.current;
      if (shapeDrag && shapeDrag.pointerId === e.pointerId) {
        e.stopPropagation();
        panDragShapeRef.current = null;
        surfaceRectRef.current = null;
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
        if (shapeDrag.moved) {
          onUpdateShape?.(page.id, shapeDrag.stroke.id, {}, true);
        }
        return;
      }

      if (isDrawingRef.current && activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
        return;
      }

      clearSnapTimer();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      if (!isDrawingRef.current) {
        surfaceRectRef.current = null;
        return;
      }

      if (e.pointerType === 'pen') {
        lastPenActivityTimeRef.current = performance.now();
      }

      const endPt = getPageCoords(e.clientX, e.clientY);
      surfaceRectRef.current = null;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }

      const effectiveTool = tempEraserRef.current ? 'eraser' : activeTool;
      isDrawingRef.current = false;
      onDrawingStateChange?.(false);
      activePointerIdRef.current = null;
      tempEraserRef.current = false;
      setSnappedRulerEdge(null);
      updateCursorOverlay(endPt, false);

      if (effectiveTool === 'eraser') {
        if (eraseBatchStartedRef.current) {
          eraseBatchStartedRef.current = false;
          onEndEraseBatch(page.id);
        }
        clearLiveLayers();
        return;
      }

      if (effectiveTool === 'lasso') {
        const poly = [...lassoPointsRef.current];
        lassoPointsRef.current = [];
        clearLiveLayers();
        if (poly.length >= 3) {
          onCompleteLasso(page.id, poly);
        }
        return;
      }

      if (effectiveTool === 'snapshot') {
        const start = snapshotStartRef.current;
        snapshotStartRef.current = null;
        setSnapshotDraft(null);
        if (start) {
          const finalRect = normalizeDragCropRect(start, endPt, page.width, page.height);
          if (isValidSnapshotCrop(finalRect)) {
            onCaptureSnapshot?.(page.id, finalRect);
          }
        }
        return;
      }

      if (effectiveTool === 'shape') {
        const origin = shapeOriginRef.current;
        shapeOriginRef.current = null;
        snappedShapeRef.current = null;
        if (!origin || dist(origin, endPt) < 6) {
          clearLiveLayers();
          return;
        }
        const shapePts = buildShapePresetPoints(activeShapeKind, origin, {
          x: endPt.x,
          y: endPt.y,
          pressure: origin.pressure,
          t: e.timeStamp,
        });
        const stroke: Stroke = {
          id: `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          tool: 'ballpoint',
          color: penColor,
          widthMm: penWidthMm,
          opacity: penOpacity,
          points: shapePts,
          isShape: true,
          shapeType: activeShapeKind,
          createdAt: Date.now(),
        };
        onCommitStroke(page.id, stroke);
        return;
      }

      // Append final lift coordinate if it extends beyond last move sample
      if (!snappedShapeRef.current && activePointsRef.current.length > 0) {
        let liftPt = endPt;
        if (activeRuler && isActivePage && !e.altKey) {
          const proj = projectPointToRulerEdge(endPt, activeRuler, 24);
          if (proj.snapped) {
            liftPt = { x: proj.x, y: proj.y };
          }
        }
        const last = activePointsRef.current[activePointsRef.current.length - 1];
        if (dist(last, liftPt) >= 0.35) {
          const endPressure =
            e.nativeEvent.pointerType === 'pen'
              ? clamp(e.nativeEvent.pressure > 0 ? e.nativeEvent.pressure : last.pressure * 0.6, 0.06, 1)
              : computePointPressure(e.nativeEvent, last, liftPt);
          activePointsRef.current.push({
            x: liftPt.x,
            y: liftPt.y,
            pressure: endPressure,
            t: e.timeStamp,
          });
        }
      }

      const hadSnappedShape = Boolean(snappedShapeRef.current);
      const pts = snappedShapeRef.current ? snappedShapeRef.current.points : activePointsRef.current;
      const shapeType = snappedShapeRef.current?.shapeType;
      activePointsRef.current = [];
      snappedShapeRef.current = null;
      if (hadSnappedShape) {
        window.setTimeout(() => setSnapToast(null), 900);
      }

      if (pts.length >= 1) {
        const stroke: Stroke = {
          id: `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          tool: effectiveTool as PenToolKind,
          color: penColor,
          widthMm: penWidthMm,
          opacity: effectiveTool === 'highlighter' ? Math.min(penOpacity, 0.36) : penOpacity,
          points: pts,
          isShape: Boolean(shapeType),
          shapeType,
          createdAt: Date.now(),
        };
        onCommitStroke(page.id, stroke);
      } else {
        clearLiveLayers();
      }
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      if (e.dataTransfer.types.includes('Files')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        if (!isDragOver) setIsDragOver(true);
      }
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      if (!e.dataTransfer.files?.length) return;
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
      const allFiles = Array.from(e.dataTransfer.files);
      const pdfFiles = allFiles.filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      const imgFiles = allFiles.filter((f) => f.type.startsWith('image/'));

      if (pdfFiles.length > 0) {
        onDropPdfFiles(pdfFiles);
      }
      if (imgFiles.length > 0) {
        surfaceRectRef.current = surfaceRef.current?.getBoundingClientRect() ?? null;
        const pt = getPageCoords(e.clientX, e.clientY);
        onDropImageFiles(page.id, imgFiles, pt.x, pt.y);
      }
    };

    const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      onActivatePage(page.id);
      surfaceRectRef.current = surfaceRef.current?.getBoundingClientRect() ?? null;
      const pt = getPageCoords(e.clientX, e.clientY);
      onHoverPagePoint?.(page.id, pt);

      const textsSorted = [...(page.texts ?? [])].sort((a, b) => b.zIndex - a.zIndex);
      const hitText = textsSorted.find((t) => {
        const approxLines = Math.max(
          1,
          t.content.split(/\r?\n/).reduce((acc, ln) => acc + Math.max(1, Math.ceil(ln.length / Math.max(12, t.width / (t.fontSize * 0.56)))), 0)
        );
        const approxH = approxLines * t.fontSize * 1.45 + 24;
        return pt.x >= t.x && pt.x <= t.x + t.width && pt.y >= t.y && pt.y <= t.y + approxH;
      });

      const imgsSorted = [...page.images].sort((a, b) => b.zIndex - a.zIndex);
      const hitImage = imgsSorted.find(
        (im) => pt.x >= im.x && pt.x <= im.x + im.width && pt.y >= im.y && pt.y <= im.y + im.height
      );

      onOpenContextMenu({
        clientX: e.clientX,
        clientY: e.clientY,
        pageId: page.id,
        pageX: pt.x,
        pageY: pt.y,
        hitTextId: hitText?.id ?? null,
        hitImageId: hitImage?.id ?? null,
      });
    };

    const cursorClass =
      spacePanning || activeTool === 'pan'
        ? 'cursor-grab active:cursor-grabbing'
        : activeTool === 'textSelect'
          ? 'cursor-text'
          : activeTool === 'eraser'
            ? 'cursor-none'
            : 'cursor-crosshair';

    return (
      <div className="flex flex-col items-center">
        <div
          style={{ width: `${scaledW}px` }}
          className="mb-0.5 px-0.5 flex items-center justify-between gap-2 text-[11px] leading-none text-zinc-500 dark:text-zinc-500 tabular-nums select-none"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`font-mono font-medium ${
                isActivePage
                  ? 'text-[var(--studio-accent-text)]'
                  : 'text-zinc-400 dark:text-zinc-500'
              }`}
            >
              {String(pageNumber).padStart(2, '0')}
            </span>
            {page.label && (
              <>
                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                <span className="truncate font-medium text-zinc-600 dark:text-zinc-300">
                  {page.label}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {page.pdfRef && (
              <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                PDF
              </span>
            )}
            {onToggleBookmark && (
              <button
                type="button"
                title={page.bookmarked ? 'Remove page bookmark' : 'Bookmark this page'}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleBookmark(page.id);
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${
                  page.bookmarked
                    ? 'text-[var(--studio-accent-text)] bg-[var(--studio-accent-soft)]'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                }`}
              >
                <Bookmark size={12} fill={page.bookmarked ? 'currentColor' : 'none'} />
              </button>
            )}
          </div>
        </div>
        <div
          ref={surfaceRef}
          data-page-surface={page.id}
          data-testid={`page-canvas-${pageNumber}`}
          onPointerEnter={() => {
            surfaceRectRef.current = surfaceRef.current?.getBoundingClientRect() ?? null;
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointerGesture}
          onPointerCancel={finishPointerGesture}
          onPointerLeave={() => {
            if (!isDrawingRef.current) surfaceRectRef.current = null;
            updateCursorOverlay(null, false);
          }}
          onContextMenu={handleContextMenu}
          onDragOver={handleDragOver}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          style={{
            width: `${scaledW}px`,
            height: `${scaledH}px`,
            contain: 'layout style',
            ...(activeTool === 'textSelect'
              ? { userSelect: 'text', WebkitUserSelect: 'text', touchAction: 'auto' }
              : {}),
          }}
          className={`relative rounded-[8px] overflow-hidden ink-surface ${cursorClass} ${
            isActivePage
              ? 'ring-1 ring-[var(--studio-accent-ring)] shadow-[0_14px_40px_-10px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.72)]'
              : 'ring-1 ring-zinc-300/75 dark:ring-white/[0.08] shadow-[0_10px_28px_-10px_rgba(15,23,42,0.14)] dark:shadow-[0_16px_42px_-16px_rgba(0,0,0,0.52)]'
          } ${isDragOver ? 'ring-2 ring-emerald-400' : ''}`}
        >
          {/* 1. Background Template & PDF Layer */}
          <PageBackground
            page={page}
            zoom={effectiveSettledZoom}
            isNearViewport={isNearViewport}
          />

          {/* 2. Placed Images & Pasted Text Layer */}
          <div
            className="absolute top-0 left-0 origin-top-left pointer-events-none"
            style={{
              width: `${page.width}px`,
              height: `${page.height}px`,
              transform: `scale(${zoom})`,
            }}
          >
            <ImageLayer
              images={page.images}
              selectedImageId={selectedImageId}
              interactive={activeTool === 'lasso' || activeTool === 'pan'}
              zoom={zoom}
              layerMode="content"
              onSelectImage={(id) => {
                onActivatePage(page.id);
                onSelectText(null);
                if (id) onSelectShape?.(null);
                onSelectImage(id);
              }}
              onUpdateImage={(id, patch, commit) => onUpdateImage(page.id, id, patch, commit)}
              onDeleteImage={(id) => onDeleteImage(page.id, id)}
              onDuplicateImage={(id) => onDuplicateImage(page.id, id)}
              onReorderImage={(id, dir) => onReorderImage(page.id, id, dir)}
            />
            <TextLayer
              texts={page.texts ?? []}
              pageTheme={page.theme}
              customBgColor={page.customBgColor}
              selectedTextId={selectedTextId}
              editingTextId={editingTextId}
              interactive={activeTool === 'lasso' || activeTool === 'pan'}
              zoom={zoom}
              layerMode="content"
              onSelectText={(id) => {
                onActivatePage(page.id);
                if (id) {
                  onSelectImage(null);
                  onSelectShape?.(null);
                }
                onSelectText(id);
              }}
              onStartEditText={onStartEditText}
              onStopEditText={onStopEditText}
              onUpdateText={(id, patch, commit) => onUpdateText(page.id, id, patch, commit)}
              onDeleteText={(id) => onDeleteText(page.id, id)}
              onDuplicateText={(id) => onDuplicateText(page.id, id)}
            />
          </div>

          {/* 3. Lazy HiDPI Highlighter Canvas (0 bytes unless page contains highlighter strokes) */}
          <canvas
            ref={committedHighlighterCanvasRef}
            width={isNearViewport && hasHighlighterStrokes ? pixelW : 0}
            height={isNearViewport && hasHighlighterStrokes ? pixelH : 0}
            data-layer="highlighter"
            className="absolute inset-0 pointer-events-none"
            style={{
              display: isNearViewport && hasHighlighterStrokes ? 'block' : 'none',
              width: `${scaledW}px`,
              height: `${scaledH}px`,
              mixBlendMode: isDarkPaper ? undefined : 'multiply',
            }}
          />

          {/* 4. Incremental HiDPI Ink Canvas + Active-Only Direct Canvas2D Live Ink Layer */}
          <canvas
            ref={committedInkCanvasRef}
            width={isNearViewport ? pixelW : 0}
            height={isNearViewport ? pixelH : 0}
            data-layer="ink"
            className="absolute inset-0 pointer-events-none"
            style={{
              display: isNearViewport ? 'block' : 'none',
              width: `${scaledW}px`,
              height: `${scaledH}px`,
            }}
          />
          {isActivePage && isNearViewport && (
            <canvas
              ref={liveInkCanvasRef}
              width={pixelW}
              height={pixelH}
              data-layer="live-ink"
              className="absolute inset-0 pointer-events-none"
              style={{
                width: `${scaledW}px`,
                height: `${scaledH}px`,
                mixBlendMode: activeTool === 'highlighter' && !isDarkPaper ? 'multiply' : undefined,
              }}
            />
          )}
          {activeTool === 'lasso' && isActivePage && isNearViewport && (
            <svg
              viewBox={`0 0 ${page.width} ${page.height}`}
              width={scaledW}
              height={scaledH}
              data-layer="live-lasso"
              className="absolute inset-0 pointer-events-none"
            >
              <path
                ref={liveLassoPathRef}
                d=""
                fill="rgba(56, 189, 248, 0.08)"
                stroke="#38bdf8"
                strokeWidth={1.6 / zoom}
                strokeDasharray={`${6 / zoom} ${4 / zoom}`}
              />
            </svg>
          )}

          {/* 4b. Lazy PDF Text Selection Layer (rendered only during Text Select tool) */}
          {page.pdfRef && activeTool === 'textSelect' && (
            <PdfTextSelectionLayer
              pdfAssetId={page.pdfRef.pdfAssetId}
              pageIndex={page.pdfRef.pageIndex}
              pageWidth={page.width}
              zoom={zoom}
              scaledW={scaledW}
              scaledH={scaledH}
              isNearViewport={isNearViewport}
            />
          )}

          {/* 4c. Live Annotated Snapshot Crop Marquee */}
          {activeTool === 'snapshot' && snapshotDraft && (
            <div
              data-testid={`snapshot-marquee-${page.id}`}
              className="absolute inset-0 z-20 pointer-events-none"
            >
              <svg
                viewBox={`0 0 ${page.width} ${page.height}`}
                width={scaledW}
                height={scaledH}
                className="block w-full h-full"
              >
                <path
                  d={`M 0 0 H ${page.width} V ${page.height} H 0 Z M ${snapshotDraft.x} ${snapshotDraft.y} V ${
                    snapshotDraft.y + snapshotDraft.height
                  } H ${snapshotDraft.x + snapshotDraft.width} V ${snapshotDraft.y} Z`}
                  fill="rgba(9, 11, 16, 0.44)"
                  fillRule="evenodd"
                />
                {snapshotDraft.width > 1 && snapshotDraft.height > 1 && (
                  <rect
                    x={snapshotDraft.x}
                    y={snapshotDraft.y}
                    width={snapshotDraft.width}
                    height={snapshotDraft.height}
                    fill="none"
                    stroke="var(--studio-accent)"
                    strokeWidth={2 / zoom}
                  />
                )}
              </svg>
              {isValidSnapshotCrop(snapshotDraft) && (
                <div
                  style={{
                    left: `${Math.min(
                      Math.max(8, snapshotDraft.x * zoom),
                      Math.max(8, scaledW - 118)
                    )}px`,
                    top: `${
                      snapshotDraft.y * zoom > 30
                        ? snapshotDraft.y * zoom - 26
                        : Math.min(scaledH - 26, (snapshotDraft.y + snapshotDraft.height) * zoom + 6)
                    }px`,
                  }}
                  className="absolute px-2 py-0.5 rounded-md bg-zinc-950/92 text-white border border-[var(--studio-accent-ring)] font-mono text-[11px] tabular-nums shadow-md whitespace-nowrap"
                >
                  {formatSnapshotDimensions(snapshotDraft)}
                </div>
              )}
            </div>
          )}

          {/* 5. Selected Image & Text Controls Overlay (above ink strokes so action bar is never obscured) */}
          {((selectedImageId && page.images.length > 0 && (activeTool === 'lasso' || activeTool === 'pan')) ||
            ((selectedTextId || editingTextId) && (page.texts?.length ?? 0) > 0)) && (
            <div
              className="absolute top-0 left-0 origin-top-left pointer-events-none z-20"
              style={{
                width: `${page.width}px`,
                height: `${page.height}px`,
                transform: `scale(${zoom})`,
              }}
            >
              {selectedImageId && page.images.length > 0 && (activeTool === 'lasso' || activeTool === 'pan') && (
                <ImageLayer
                  images={page.images}
                  selectedImageId={selectedImageId}
                  interactive={true}
                  zoom={zoom}
                  layerMode="controls"
                  onSelectImage={(id) => {
                    onActivatePage(page.id);
                    onSelectText(null);
                    if (id) onSelectShape?.(null);
                    onSelectImage(id);
                  }}
                  onUpdateImage={(id, patch, commit) => onUpdateImage(page.id, id, patch, commit)}
                  onDeleteImage={(id) => onDeleteImage(page.id, id)}
                  onDuplicateImage={(id) => onDuplicateImage(page.id, id)}
                  onReorderImage={(id, dir) => onReorderImage(page.id, id, dir)}
                />
              )}
              {(selectedTextId || editingTextId) && (page.texts?.length ?? 0) > 0 && (
                <TextLayer
                  texts={page.texts ?? []}
                  pageTheme={page.theme}
                  customBgColor={page.customBgColor}
                  selectedTextId={selectedTextId}
                  editingTextId={editingTextId}
                  interactive={activeTool === 'lasso' || activeTool === 'pan'}
                  zoom={zoom}
                  layerMode="controls"
                  onSelectText={(id) => {
                    onActivatePage(page.id);
                    if (id) {
                      onSelectImage(null);
                      onSelectShape?.(null);
                    }
                    onSelectText(id);
                  }}
                  onStartEditText={onStartEditText}
                  onStopEditText={onStopEditText}
                  onUpdateText={(id, patch, commit) => onUpdateText(page.id, id, patch, commit)}
                  onDeleteText={(id) => onDeleteText(page.id, id)}
                  onDuplicateText={(id) => onDuplicateText(page.id, id)}
                />
              )}
            </div>
          )}

          {/* 6. Sticky Notes Layer + Zoom Box Target Reticle + Ruler Overlay */}
          {((page.stickyNotes?.length ?? 0) > 0 ||
            (zoomBox && zoomBox.pageId === page.id) ||
            (activeRuler && isActivePage)) && (
            <div
              className="absolute top-0 left-0 origin-top-left pointer-events-none"
              style={{
                width: `${page.width}px`,
                height: `${page.height}px`,
                transform: `scale(${zoom})`,
              }}
            >
              {(page.stickyNotes?.length ?? 0) > 0 && (
                <StickyNoteLayer
                  stickyNotes={page.stickyNotes ?? []}
                  selectedStickyId={selectedStickyNoteId}
                  interactive={activeTool === 'lasso' || activeTool === 'pan'}
                  zoom={zoom}
                  onSelectSticky={(id) => {
                    onActivatePage(page.id);
                    if (id) {
                      onSelectImage(null);
                      onSelectShape?.(null);
                      onSelectText(null);
                    }
                    onSelectStickyNote?.(id);
                  }}
                  onUpdateSticky={(id, patch, commit) =>
                    onUpdateStickyNote?.(page.id, id, patch, commit)
                  }
                  onDeleteSticky={(id) => onDeleteStickyNote?.(page.id, id)}
                />
              )}

              {zoomBox && zoomBox.pageId === page.id && onMoveZoomBox && (
                <div
                  data-testid="zoom-box-reticle"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    try {
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    zoomReticleDragRef.current = {
                      startX: e.clientX,
                      startY: e.clientY,
                      originX: zoomBox.x,
                      originY: zoomBox.y,
                    };
                  }}
                  onPointerMove={(e) => {
                    const drag = zoomReticleDragRef.current;
                    if (!drag) return;
                    e.stopPropagation();
                    const nx = clamp(
                      drag.originX + (e.clientX - drag.startX) / zoom,
                      0,
                      Math.max(0, page.width - zoomBox.width)
                    );
                    const ny = clamp(
                      drag.originY + (e.clientY - drag.startY) / zoom,
                      0,
                      Math.max(0, page.height - zoomBox.height)
                    );
                    onMoveZoomBox(Math.round(nx), Math.round(ny));
                  }}
                  onPointerUp={(e) => {
                    if (!zoomReticleDragRef.current) return;
                    e.stopPropagation();
                    zoomReticleDragRef.current = null;
                  }}
                  style={{
                    left: `${zoomBox.x}px`,
                    top: `${zoomBox.y}px`,
                    width: `${zoomBox.width}px`,
                    height: `${zoomBox.height}px`,
                  }}
                  className="absolute z-20 pointer-events-auto border-2 border-[var(--studio-accent-solid)] bg-[var(--studio-accent-soft)]/35 rounded cursor-move shadow-sm"
                  title="Drag zoom box target region across the page"
                >
                  <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-zinc-950/92 text-white border border-[var(--studio-accent-solid)] text-[10px] font-mono font-semibold whitespace-nowrap shadow-sm">
                    Zoom Window
                  </span>
                </div>
              )}

              {activeRuler && isActivePage && onUpdateRuler && onCloseRuler && (
                <RulerOverlay
                  ruler={activeRuler}
                  zoom={zoom}
                  snappedEdge={snappedRulerEdge}
                  onUpdateRuler={onUpdateRuler}
                  onCloseRuler={onCloseRuler}
                />
              )}
            </div>
          )}

          {/* 7. Pen Nib / Eraser Ring Indicator */}
          <div
            ref={cursorIndicatorRef}
            className="absolute top-0 left-0 rounded-full border pointer-events-none opacity-0"
          />

          {/* 8. Lasso Transform Overlay */}
          {selection && selection.pageId === page.id && (
            <div
              className="absolute top-0 left-0 origin-top-left pointer-events-none"
              style={{
                width: `${page.width}px`,
                height: `${page.height}px`,
                transform: `scale(${zoom})`,
              }}
            >
              <LassoOverlay
                selection={selection}
                zoom={zoom}
                onMoveSelection={onMoveSelection}
                onScaleSelection={onScaleSelection}
                onRotateSelection={onRotateSelection}
              />
            </div>
          )}

          {/* 8b. Hand-Tool Selected Shape Overlay */}
          {selectedShape && activeTool === 'pan' && onUpdateShape && onDeleteShape && onDuplicateShape && onReorderShape && (
            <div
              className="absolute top-0 left-0 origin-top-left pointer-events-none z-30"
              style={{
                width: `${page.width}px`,
                height: `${page.height}px`,
                transform: `scale(${zoom})`,
              }}
            >
              <ShapeSelectionOverlay
                stroke={selectedShape}
                pageWidth={page.width}
                pageHeight={page.height}
                zoom={zoom}
                onUpdateShape={(strokeId, patch, commit) => onUpdateShape(page.id, strokeId, patch, commit)}
                onDeleteShape={(strokeId) => onDeleteShape(page.id, strokeId)}
                onDuplicateShape={(strokeId) => onDuplicateShape(page.id, strokeId)}
                onReorderShape={(strokeId, dir) => onReorderShape(page.id, strokeId, dir)}
              />
            </div>
          )}

          {/* Shape snap toast */}
          {snapToast && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-slate-900/90 text-sky-300 border border-sky-500/40 text-xs font-medium shadow-lg pointer-events-none">
              Snapped: {snapToast}
            </div>
          )}

          {/* Drop hint */}
          {isDragOver && (
            <div className="absolute inset-0 bg-emerald-500/10 border-2 border-dashed border-emerald-400 flex items-center justify-center pointer-events-none">
              <span className="px-4 py-2 rounded-xl bg-slate-900/90 text-emerald-300 text-sm font-medium shadow-lg">
                Drop image or PDF onto page {pageNumber}
              </span>
            </div>
          )}
        </div>

        {/* Page Footer Caption */}
        <div className="mt-2.5 flex items-center gap-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-500 tabular-nums select-none">
          <span>Page {pageNumber}</span>
          {page.label && (
            <>
              <span aria-hidden="true">·</span>
              <span>{page.label}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{page.strokes.length} strokes</span>
        </div>
      </div>
    );
  }
);
