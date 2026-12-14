import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  FilePlus2,
  Scissors,
  TextCursorInput,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { clamp, drawStrokeOnCanvas } from '../engine/inkEngine';
import { NotePage, Notebook } from '../types/notebook';
import { isDarkPageTheme } from '../utils/pageColor';
import { normalizeSelectedPdfText } from '../utils/pdfTextSelection';
import {
  SnapshotCropRect,
  drawPlacedImages,
  drawStickyNotes,
  drawTextBoxes,
  formatSnapshotDimensions,
  isValidSnapshotCrop,
  normalizeDragCropRect,
} from '../utils/snapshotCapture';
import { isPdfNotebook } from '../utils/splitWorkspace';
import { PageBackground } from './PageBackground';
import { PdfTextSelectionLayer } from './PdfTextSelectionLayer';

interface SplitReferencePaneProps {
  notebooks: Notebook[];
  refNotebook: Notebook;
  refPage: NotePage;
  refPageIndex: number;
  widthPercent: number;
  onSelectRefNotebook: (notebookId: string) => void;
  onSelectRefPage: (pageId: string) => void;
  onSwapWithActive: () => void;
  onClose: () => void;
  onClipRegionToNotes: (page: NotePage, cropRect: SnapshotCropRect) => void;
  onInsertQuotedTextToNotes?: (text: string) => void;
  onCopyQuotedText?: (text: string) => void;
}

type RefToolMode = 'scroll' | 'clip' | 'text';

export const SplitReferencePane: React.FC<SplitReferencePaneProps> = React.memo(
  ({
    notebooks,
    refNotebook,
    refPage,
    refPageIndex,
    widthPercent,
    onSelectRefNotebook,
    onSelectRefPage,
    onSwapWithActive,
    onClose,
    onClipRegionToNotes,
    onInsertQuotedTextToNotes,
    onCopyQuotedText,
  }) => {
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const pageSurfaceRef = useRef<HTMLDivElement | null>(null);
    const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const hasAutoFitRef = useRef(false);

    const [refZoom, setRefZoom] = useState<number>(0.68);
    const [mode, setMode] = useState<RefToolMode>('scroll');
    const [clipDraft, setClipDraft] = useState<SnapshotCropRect | null>(null);
    const clipStartRef = useRef<{ x: number; y: number } | null>(null);
    const [selectedPdfText, setSelectedPdfText] = useState<string>('');

    const totalPages = refNotebook.pages.length;
    const isPdfPage = Boolean(refPage.pdfRef);

    // Reset text mode if user navigates to a non-PDF page
    useEffect(() => {
      if (!isPdfPage && mode === 'text') {
        setMode('scroll');
      }
      setSelectedPdfText('');
    }, [isPdfPage, mode, refPage.id]);

    const fitToPaneWidth = useCallback(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const avail = Math.max(200, container.clientWidth - 28);
      const next = clamp(Number((avail / refPage.width).toFixed(2)), 0.3, 2.2);
      setRefZoom(next);
    }, [refPage.width]);

    // Auto-fit once when pane mounts so the reference page fits cleanly without horizontal overflow
    useEffect(() => {
      if (hasAutoFitRef.current) return;
      const raf = window.requestAnimationFrame(() => {
        fitToPaneWidth();
        hasAutoFitRef.current = true;
      });
      return () => window.cancelAnimationFrame(raf);
    }, [fitToPaneWidth]);

    // Track highlighted PDF text inside the reference pane when Text mode is active
    useEffect(() => {
      if (mode !== 'text') return;
      const onSelChange = () => {
        const sel = window.getSelection();
        const surface = pageSurfaceRef.current;
        if (!sel || sel.isCollapsed || !surface) {
          setSelectedPdfText('');
          return;
        }
        const anchorNode =
          sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
        if (!anchorNode || !surface.contains(anchorNode)) {
          setSelectedPdfText('');
          return;
        }
        setSelectedPdfText(normalizeSelectedPdfText(sel.toString()));
      };
      document.addEventListener('selectionchange', onSelChange);
      return () => document.removeEventListener('selectionchange', onSelChange);
    }, [mode]);

    const scaledW = Math.round(refPage.width * refZoom);
    const scaledH = Math.round(refPage.height * refZoom);
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const renderScale = Math.max(0.5, refZoom * dpr);
    const pixelW = Math.max(1, Math.round(refPage.width * renderScale));
    const pixelH = Math.max(1, Math.round(refPage.height * renderScale));

    // Render placed images, texts, highlighter, ink strokes, and sticky notes onto reference overlay canvas
    useEffect(() => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let cancelled = false;
      const drawOverlay = async () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const hasContent =
          refPage.images.length > 0 ||
          (refPage.texts?.length ?? 0) > 0 ||
          refPage.strokes.length > 0 ||
          (refPage.stickyNotes?.length ?? 0) > 0;
        if (!hasContent) return;

        const isDarkPaper = refPage.pdfRef
          ? false
          : isDarkPageTheme(refPage.theme, refPage.customBgColor);

        ctx.save();
        ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
        if (refPage.images.length > 0) {
          await drawPlacedImages(ctx, refPage.images);
        }
        if (cancelled) {
          ctx.restore();
          return;
        }
        if (refPage.texts?.length) {
          drawTextBoxes(ctx, refPage.texts, isDarkPaper);
        }

        const highlighters = refPage.strokes.filter((s) => s.tool === 'highlighter');
        if (highlighters.length > 0) {
          const hlCanvas = document.createElement('canvas');
          hlCanvas.width = canvas.width;
          hlCanvas.height = canvas.height;
          const hlCtx = hlCanvas.getContext('2d');
          if (hlCtx) {
            hlCtx.save();
            hlCtx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
            for (const s of highlighters) {
              drawStrokeOnCanvas(hlCtx, s, false);
            }
            hlCtx.restore();

            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = isDarkPaper ? 'source-over' : 'multiply';
            ctx.drawImage(hlCanvas, 0, 0);
            ctx.restore();
          }
        }

        const inkStrokes = refPage.strokes.filter((s) => s.tool !== 'highlighter');
        for (const s of inkStrokes) {
          drawStrokeOnCanvas(ctx, s, false);
        }

        if (refPage.stickyNotes?.length) {
          drawStickyNotes(ctx, refPage.stickyNotes);
        }
        ctx.restore();
      };

      void drawOverlay();
      return () => {
        cancelled = true;
      };
    }, [refPage, renderScale]);

    const toPageCoords = useCallback(
      (clientX: number, clientY: number) => {
        const el = pageSurfaceRef.current;
        if (!el) return { x: 0, y: 0 };
        const rect = el.getBoundingClientRect();
        return {
          x: clamp((clientX - rect.left) / refZoom, 0, refPage.width),
          y: clamp((clientY - rect.top) / refZoom, 0, refPage.height),
        };
      },
      [refZoom, refPage.width, refPage.height]
    );

    const handleSurfacePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (mode !== 'clip' || e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = toPageCoords(e.clientX, e.clientY);
      clipStartRef.current = pt;
      setClipDraft({ x: pt.x, y: pt.y, width: 0, height: 0 });
    };

    const handleSurfacePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (mode !== 'clip' || !clipStartRef.current) return;
      const pt = toPageCoords(e.clientX, e.clientY);
      setClipDraft(
        normalizeDragCropRect(clipStartRef.current, pt, refPage.width, refPage.height)
      );
    };

    const handleSurfacePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (mode !== 'clip' || !clipStartRef.current) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      const pt = toPageCoords(e.clientX, e.clientY);
      const finalRect = normalizeDragCropRect(
        clipStartRef.current,
        pt,
        refPage.width,
        refPage.height
      );
      clipStartRef.current = null;
      setClipDraft(null);
      if (isValidSnapshotCrop(finalRect, 14)) {
        onClipRegionToNotes(refPage, finalRect);
      }
    };

    const sortedNotebooks = useMemo(
      () => notebooks.filter((n) => !n.trashedAt),
      [notebooks]
    );

    const goPrevPage = () => {
      if (refPageIndex <= 0) return;
      const target = refNotebook.pages[refPageIndex - 1];
      if (target) onSelectRefPage(target.id);
    };

    const goNextPage = () => {
      if (refPageIndex >= totalPages - 1) return;
      const target = refNotebook.pages[refPageIndex + 1];
      if (target) onSelectRefPage(target.id);
    };

    return (
      <aside
        data-testid="split-reference-pane"
        aria-label="Split Reference Pane"
        style={{ ['--split-width' as string]: `${widthPercent}%` }}
        className="w-full h-[44%] md:h-full md:w-[var(--split-width)] shrink-0 flex flex-col min-w-0 min-h-0 bg-[var(--studio-surround)] border-b md:border-b-0 border-[var(--studio-border)]"
      >
        {/* Reference Pane Header */}
        <div className="shrink-0 px-2.5 py-1.5 flex items-center justify-between gap-1.5 flex-wrap bg-[var(--studio-panel-translucent)] border-b border-[var(--studio-border)]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--studio-accent-text)] shrink-0">
              Ref
            </span>
            <select
              aria-label="Select reference notebook"
              data-testid="split-notebook-select"
              value={refNotebook.id}
              onChange={(e) => onSelectRefNotebook(e.target.value)}
              className="max-w-[155px] sm:max-w-[190px] px-2 py-1 rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-xs font-medium text-zinc-800 dark:text-zinc-100 truncate focus:outline-none focus:ring-1 focus:ring-[var(--studio-accent-ring)]"
            >
              {sortedNotebooks.map((nb) => (
                <option key={nb.id} value={nb.id}>
                  {isPdfNotebook(nb) ? `[PDF] ${nb.title}` : nb.title} ({nb.pages.length})
                </option>
              ))}
            </select>

            <div className="flex items-center bg-[var(--studio-elevated)] border border-[var(--studio-border)] rounded-lg p-0.5 shrink-0">
              <button
                type="button"
                aria-label="Previous reference page"
                disabled={refPageIndex <= 0}
                onClick={goPrevPage}
                className="p-0.5 rounded text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/[0.08] disabled:opacity-30"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 text-[11px] font-mono tabular-nums text-zinc-700 dark:text-zinc-200 whitespace-nowrap">
                {refPageIndex + 1}/{totalPages}
              </span>
              <button
                type="button"
                aria-label="Next reference page"
                disabled={refPageIndex >= totalPages - 1}
                onClick={goNextPage}
                className="p-0.5 rounded text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/[0.08] disabled:opacity-30"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="split-clip-mode-btn"
              aria-pressed={mode === 'clip'}
              title="Drag a box on reference to clip directly into active notes"
              onClick={() => setMode((m) => (m === 'clip' ? 'scroll' : 'clip'))}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                mode === 'clip'
                  ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] border-transparent shadow-sm'
                  : 'bg-[var(--studio-elevated)] text-zinc-700 dark:text-zinc-200 border-[var(--studio-border)] hover:opacity-90'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clip → Notes</span>
            </button>

            {isPdfPage && (
              <button
                type="button"
                data-testid="split-pdf-text-btn"
                aria-pressed={mode === 'text'}
                title="Highlight & copy/send text from PDF"
                onClick={() => setMode((m) => (m === 'text' ? 'scroll' : 'text'))}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  mode === 'text'
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] border-transparent shadow-sm'
                    : 'bg-[var(--studio-elevated)] text-zinc-700 dark:text-zinc-200 border-[var(--studio-border)] hover:opacity-90'
                }`}
              >
                <TextCursorInput className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">PDF Text</span>
              </button>
            )}

            <div className="hidden sm:flex items-center bg-[var(--studio-elevated)] border border-[var(--studio-border)] rounded-lg p-0.5">
              <button
                type="button"
                aria-label="Zoom out reference"
                onClick={() => setRefZoom((z) => clamp(Number((z - 0.12).toFixed(2)), 0.3, 2.5))}
                className="p-0.5 rounded text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/[0.08]"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Fit reference page to pane width"
                title="Click to fit pane width"
                onClick={fitToPaneWidth}
                className="px-1 text-[11px] font-mono tabular-nums text-zinc-700 dark:text-zinc-200 hover:text-[var(--studio-accent-text)]"
              >
                {Math.round(refZoom * 100)}%
              </button>
              <button
                type="button"
                aria-label="Zoom in reference"
                onClick={() => setRefZoom((z) => clamp(Number((z + 0.12).toFixed(2)), 0.3, 2.5))}
                className="p-0.5 rounded text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/[0.08]"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              data-testid="split-swap-panes"
              aria-label="Swap reference and active notebooks"
              title="Swap reference & active panes"
              onClick={onSwapWithActive}
              className="p-1.5 rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-600 dark:text-zinc-300 hover:text-[var(--studio-accent-text)] transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              data-testid="split-close-btn"
              aria-label="Close split view"
              title="Close Split View"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/[0.08] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Contextual Action Strip for Clip or PDF Text Mode */}
        {(mode === 'clip' || (mode === 'text' && isPdfPage)) && (
          <div className="shrink-0 px-3 py-1 flex items-center justify-between gap-2 bg-[var(--studio-accent-soft)] border-b border-[var(--studio-accent-ring)] text-xs">
            {mode === 'clip' ? (
              <>
                <span className="text-[var(--studio-accent-text)] font-medium truncate">
                  Drag across any diagram, formula, or paragraph to insert straight into your notes.
                </span>
                <button
                  type="button"
                  onClick={() => setMode('scroll')}
                  className="text-[11px] font-semibold text-[var(--studio-accent-text)] hover:underline shrink-0"
                >
                  Done
                </button>
              </>
            ) : (
              <>
                <span className="text-[var(--studio-accent-text)] font-medium truncate">
                  {selectedPdfText
                    ? `${selectedPdfText.length} chars selected`
                    : 'Drag across PDF text to select, then copy or send to notes.'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onCopyQuotedText && (
                    <button
                      type="button"
                      disabled={!selectedPdfText}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (selectedPdfText) onCopyQuotedText(selectedPdfText);
                      }}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-[11px] font-medium text-zinc-800 dark:text-zinc-100 disabled:opacity-40"
                    >
                      <ClipboardCopy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  )}
                  {onInsertQuotedTextToNotes && (
                    <button
                      type="button"
                      disabled={!selectedPdfText}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (selectedPdfText) onInsertQuotedTextToNotes(selectedPdfText);
                      }}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] text-[11px] font-semibold disabled:opacity-40"
                    >
                      <FilePlus2 className="w-3 h-3" />
                      <span>Send to Notes</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Scrollable Reference Page Stage */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-auto overscroll-none vellum-scroll p-3 sm:p-4"
        >
          <div
            ref={pageSurfaceRef}
            onPointerDown={handleSurfacePointerDown}
            onPointerMove={handleSurfacePointerMove}
            onPointerUp={handleSurfacePointerUp}
            onPointerCancel={handleSurfacePointerUp}
            style={{
              width: `${scaledW}px`,
              height: `${scaledH}px`,
              ...(mode === 'text'
                ? { userSelect: 'text', WebkitUserSelect: 'text', touchAction: 'auto' }
                : mode === 'clip'
                  ? { touchAction: 'none' }
                  : {}),
            }}
            className={`relative mx-auto rounded-[8px] overflow-hidden ring-1 ring-zinc-300/80 dark:ring-white/[0.1] shadow-[0_12px_34px_-12px_rgba(15,23,42,0.28)] ${
              mode === 'clip' ? 'cursor-crosshair' : ''
            }`}
          >
            <PageBackground
              page={refPage}
              zoom={refZoom}
              isNearViewport={true}
              idPrefix="split"
            />

            <canvas
              ref={overlayCanvasRef}
              width={pixelW}
              height={pixelH}
              style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
              className="absolute inset-0 pointer-events-none"
            />

            {refPage.pdfRef && mode === 'text' && (
              <PdfTextSelectionLayer
                pdfAssetId={refPage.pdfRef.pdfAssetId}
                pageIndex={refPage.pdfRef.pageIndex}
                pageWidth={refPage.width}
                zoom={refZoom}
                scaledW={scaledW}
                scaledH={scaledH}
                isNearViewport={true}
              />
            )}

            {mode === 'clip' && clipDraft && (
              <div className="absolute inset-0 z-20 pointer-events-none">
                <svg
                  viewBox={`0 0 ${refPage.width} ${refPage.height}`}
                  width={scaledW}
                  height={scaledH}
                  className="block w-full h-full"
                >
                  <path
                    d={`M 0 0 H ${refPage.width} V ${refPage.height} H 0 Z M ${clipDraft.x} ${clipDraft.y} V ${
                      clipDraft.y + clipDraft.height
                    } H ${clipDraft.x + clipDraft.width} V ${clipDraft.y} Z`}
                    fill="rgba(15, 23, 42, 0.35)"
                    fillRule="evenodd"
                  />
                  <rect
                    x={clipDraft.x}
                    y={clipDraft.y}
                    width={clipDraft.width}
                    height={clipDraft.height}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={2 / refZoom}
                    strokeDasharray={`${6 / refZoom} ${4 / refZoom}`}
                  />
                </svg>
                {clipDraft.width >= 16 && clipDraft.height >= 16 && (
                  <div
                    style={{
                      left: `${Math.min(scaledW - 88, Math.max(8, clipDraft.x * refZoom))}px`,
                      top: `${Math.max(8, clipDraft.y * refZoom - 26)}px`,
                    }}
                    className="absolute px-2 py-0.5 rounded-md bg-slate-900/90 text-sky-300 font-mono text-[10px] tabular-nums shadow border border-sky-400/35 whitespace-nowrap"
                  >
                    {formatSnapshotDimensions(clipDraft)}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  }
);
