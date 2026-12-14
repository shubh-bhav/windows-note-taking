import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Camera,
  Check,
  ChevronUp,
  ClipboardCopy,
  Copy,
  FileUp,
  Hand,
  ImagePlus,
  Lasso,
  Maximize2,
  PanelBottom,
  PanelLeft,
  PanelTop,
  PenTool,
  Redo2,
  RefreshCw,
  Ruler,
  ScanSearch,
  Shapes,
  SlidersHorizontal,
  StickyNote,
  Sticker,
  TextCursorInput,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  DockAnchor,
  EraserMode,
  PenToolKind,
  SelectionState,
  ShapeKind,
  ToolKind,
} from '../types/notebook';
import {
  PenPreset,
  PenQuickInkState,
  QuickInkSlotIndex,
  ToolInkMap,
  getInkColorName,
} from '../utils/penPresets';

export type DockPopoverKind = 'ink' | 'eraser' | 'shape' | null;

const SHAPE_PRESET_OPTIONS: { kind: ShapeKind; label: string }[] = [
  { kind: 'line', label: 'Line' },
  { kind: 'arrow', label: 'Arrow' },
  { kind: 'rectangle', label: 'Box' },
  { kind: 'circle', label: 'Circle' },
  { kind: 'triangle', label: 'Triangle' },
  { kind: 'diamond', label: 'Diamond' },
  { kind: 'star', label: 'Star' },
  { kind: 'axes', label: 'Axes' },
];

interface FloatingToolDockProps {
  anchor: DockAnchor;
  onChangeAnchor: (anchor: DockAnchor) => void;
  openPopover: DockPopoverKind;
  onChangeOpenPopover: (popover: DockPopoverKind) => void;
  activeTool: ToolKind;
  onSelectTool: (tool: ToolKind) => void;
  activeShapeKind: ShapeKind;
  onChangeShapeKind: (kind: ShapeKind) => void;
  penColor: string;
  onChangeColor: (color: string) => void;
  penWidthMm: number;
  onChangeWidthMm: (mm: number) => void;
  penOpacity: number;
  onChangeOpacity: (op: number) => void;
  toolInks?: ToolInkMap;
  penQuickInks?: PenQuickInkState;
  onSelectQuickInkSlot?: (slot: QuickInkSlotIndex) => void;
  onCycleQuickInk?: () => void;
  shapeSnapEnabled: boolean;
  onToggleShapeSnap: () => void;
  eraserMode: EraserMode;
  onChangeEraserMode: (mode: EraserMode) => void;
  eraserSizePx: number;
  onChangeEraserSizePx: (sz: number) => void;
  eraserHighlighterOnly: boolean;
  onToggleEraserHighlighterOnly: () => void;
  rulerActive: boolean;
  onToggleRuler: () => void;
  zoomBoxActive: boolean;
  onToggleZoomBox: () => void;
  onAddStickyNote: () => void;
  stickerTrayOpen?: boolean;
  onToggleStickerTray?: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onInsertImageFile: (file: File) => void;
  onSelectPdfFile: (file: File) => void;
  onTriggerOpenImage?: (fallbackClick: () => void) => void;
  onTriggerOpenPdf?: (fallbackClick: () => void) => void;
  isImportingPdf: boolean;
  selectedImageId: string | null;
  selectedImageLocked?: boolean;
  onFinishImageEditing: () => void;
  onDeleteSelectedImage: () => void;
  selection: SelectionState | null;
  onRecolorSelection: (color: string) => void;
  onDuplicateSelection: () => void;
  onSaveSelectionAsSticker?: () => void;
  onDeleteSelection: () => void;
  penPresets: PenPreset[];
  activePresetIndex: number;
  onApplyPenPreset: (index: number) => void;
  onSavePenPreset: (index: number) => void;
  selectedPdfText?: string;
  activePageHasPdf?: boolean;
  onCopySelectedPdfText?: () => void;
  onCaptureFullPageSnapshot?: () => void;
  hiddenForFocus?: boolean;
  fullscreenHeaderOffset?: boolean;
}

const STUDIO_SWATCHES = [
  { name: 'Pure White', hex: '#f8fafc' },
  { name: 'Warm Cream', hex: '#fef3c7' },
  { name: 'Vibrant Yellow', hex: '#fde047' },
  { name: 'Amber Gold', hex: '#fb923c' },
  { name: 'Crimson', hex: '#f43f5e' },
  { name: 'Electric Cyan', hex: '#22d3ee' },
  { name: 'Azure Blue', hex: '#3b82f6' },
  { name: 'Neon Green', hex: '#4ade80' },
  { name: 'Violet', hex: '#a855f7' },
  { name: 'Deep Ink', hex: '#0f172a' },
];

const FountainNibGlyph: React.FC<{ color: string; active: boolean }> = ({ color, active }) => (
  <svg viewBox="0 0 28 32" className="w-6 h-7" aria-hidden="true">
    {/* Nib tip */}
    <path
      d="M14 2L9 13h10L14 2z"
      fill={color}
      stroke="currentColor"
      strokeOpacity={0.22}
      strokeWidth={0.6}
      opacity={active ? 1 : 0.84}
    />
    <line x1="14" y1="3" x2="14" y2="10" stroke="#0f172a" strokeWidth="1" opacity="0.55" />
    {/* Collar band */}
    <rect
      x="8.5"
      y="13"
      width="11"
      height="3"
      rx="1"
      fill={color}
      opacity={active ? 0.92 : 0.72}
    />
    {/* Tapered barrel */}
    <path
      d="M8.5 16h11l1.5 14H7L8.5 16z"
      fill="currentColor"
      opacity={active ? 0.88 : 0.32}
    />
  </svg>
);

const BallpointGlyph: React.FC<{ color: string; active: boolean }> = ({ color, active }) => (
  <svg viewBox="0 0 28 32" className="w-6 h-7" aria-hidden="true">
    <path
      d="M14 2.5l-3.5 9.5h7L14 2.5z"
      fill={color}
      stroke="currentColor"
      strokeOpacity={0.22}
      strokeWidth={0.5}
      opacity={active ? 1 : 0.84}
    />
    <circle cx="14" cy="2.5" r="1.4" fill={color} opacity={active ? 1 : 0.88} />
    <rect
      x="9.5"
      y="12"
      width="9"
      height="2.5"
      rx="0.8"
      fill={color}
      opacity={active ? 0.95 : 0.72}
    />
    <rect x="9.5" y="14.5" width="9" height="15.5" rx="2" fill="currentColor" opacity={active ? 0.85 : 0.32} />
  </svg>
);

const HighlighterGlyph: React.FC<{ color: string; active: boolean }> = ({ color, active }) => (
  <svg viewBox="0 0 28 32" className="w-6 h-7" aria-hidden="true">
    <path
      d="M10.5 4.5l7-2v7.5h-7V4.5z"
      fill={color}
      stroke="currentColor"
      strokeOpacity={0.22}
      strokeWidth={0.5}
      opacity={active ? 0.95 : 0.82}
    />
    <rect
      x="8"
      y="10"
      width="12"
      height="3.5"
      rx="1"
      fill={color}
      opacity={active ? 0.88 : 0.68}
    />
    <rect
      x="7.5"
      y="13.5"
      width="13"
      height="16.5"
      rx="2"
      fill="currentColor"
      opacity={active ? 0.88 : 0.32}
    />
  </svg>
);

const EraserBlockGlyph: React.FC<{ active: boolean }> = ({ active }) => (
  <svg viewBox="0 0 28 32" className="w-6 h-7" aria-hidden="true">
    <path
      d="M7 9a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v8H7V9z"
      fill={active ? '#fb7185' : 'currentColor'}
      opacity={active ? 1 : 0.72}
    />
    <rect
      x="7"
      y="17"
      width="14"
      height="13"
      rx="2"
      fill="currentColor"
      opacity={active ? 0.85 : 0.28}
    />
  </svg>
);

export const FloatingToolDock: React.FC<FloatingToolDockProps> = React.memo(({
  anchor,
  onChangeAnchor,
  openPopover,
  onChangeOpenPopover,
  activeTool,
  onSelectTool,
  activeShapeKind,
  onChangeShapeKind,
  penColor,
  onChangeColor,
  penWidthMm,
  onChangeWidthMm,
  penOpacity,
  onChangeOpacity,
  toolInks,
  penQuickInks,
  onSelectQuickInkSlot,
  onCycleQuickInk,
  shapeSnapEnabled,
  onToggleShapeSnap,
  eraserMode,
  onChangeEraserMode,
  eraserSizePx,
  onChangeEraserSizePx,
  eraserHighlighterOnly,
  onToggleEraserHighlighterOnly,
  rulerActive,
  onToggleRuler,
  zoomBoxActive,
  onToggleZoomBox,
  onAddStickyNote,
  stickerTrayOpen = false,
  onToggleStickerTray,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onInsertImageFile,
  onSelectPdfFile,
  onTriggerOpenImage,
  onTriggerOpenPdf,
  isImportingPdf,
  selectedImageId,
  selectedImageLocked = false,
  onFinishImageEditing,
  onDeleteSelectedImage,
  selection,
  onRecolorSelection,
  onDuplicateSelection,
  onSaveSelectionAsSticker,
  onDeleteSelection,
  penPresets,
  activePresetIndex,
  onApplyPenPreset,
  onSavePenPreset,
  selectedPdfText = '',
  activePageHasPdf = false,
  onCopySelectedPdfText,
  onCaptureFullPageSnapshot,
  hiddenForFocus = false,
  fullscreenHeaderOffset = false,
}) => {
  const [savingPresetSlot, setSavingPresetSlot] = useState(false);
  const [savedSlotNotice, setSavedSlotNotice] = useState<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const isInkTool =
    activeTool === 'fountain' || activeTool === 'ballpoint' || activeTool === 'highlighter';
  const activePenKind: PenToolKind | null = isInkTool ? (activeTool as PenToolKind) : null;
  const activeQuickSlots = activePenKind && penQuickInks ? penQuickInks.slots[activePenKind] : null;
  const activeQuickSlotIndex =
    activePenKind && penQuickInks ? penQuickInks.activeSlot[activePenKind] : 0;

  useEffect(() => {
    if (!isInkTool && savingPresetSlot) {
      setSavingPresetSlot(false);
    }
  }, [isInkTool, savingPresetSlot]);

  useEffect(() => {
    if (savedSlotNotice === null) return;
    const id = window.setTimeout(() => setSavedSlotNotice(null), 1300);
    return () => window.clearTimeout(id);
  }, [savedSlotNotice]);

  const sizePresets =
    activeTool === 'highlighter' ? [3.5, 5.5, 8.0] : [0.6, 1.2, 2.4];
  const minWidthMm = activeTool === 'highlighter' ? 2.0 : 0.6;
  const maxWidthMm = activeTool === 'highlighter' ? 10 : 5.0;

  const isVertical = anchor === 'left';

  const handleToolTap = (tool: ToolKind) => {
    if (tool === 'fountain' || tool === 'ballpoint' || tool === 'highlighter') {
      if (activeTool === tool) {
        onChangeOpenPopover(openPopover === 'ink' ? null : 'ink');
      } else {
        onSelectTool(tool);
        onChangeOpenPopover(null);
      }
      return;
    }
    if (tool === 'eraser') {
      if (activeTool === 'eraser') {
        onChangeOpenPopover(openPopover === 'eraser' ? null : 'eraser');
      } else {
        onSelectTool('eraser');
        onChangeOpenPopover(null);
      }
      return;
    }
    if (tool === 'shape') {
      if (activeTool === 'shape') {
        onChangeOpenPopover(openPopover === 'shape' ? null : 'shape');
      } else {
        onSelectTool('shape');
        onChangeOpenPopover('shape');
      }
      return;
    }
    onSelectTool(tool);
    onChangeOpenPopover(null);
  };

  const cycleAnchor = () => {
    const next: DockAnchor =
      anchor === 'bottom' ? 'left' : anchor === 'left' ? 'top' : 'bottom';
    onChangeAnchor(next);
    onChangeOpenPopover(null);
  };

  const wrapperPositionClass =
    anchor === 'top'
      ? hiddenForFocus
        ? 'absolute z-30 top-1 left-1/2 -translate-x-1/2 flex-col items-center'
        : fullscreenHeaderOffset
          ? 'order-first relative z-30 shrink-0 mx-auto mt-12 pt-0.5 pb-0 flex-col items-center'
          : 'order-first relative z-30 shrink-0 mx-auto pt-0.5 pb-0 flex-col items-center'
      : anchor === 'left'
        ? fullscreenHeaderOffset
          ? 'absolute z-30 left-1.5 top-[calc(50%+24px)] -translate-y-1/2 flex-row items-center'
          : 'absolute z-30 left-1.5 top-1/2 -translate-y-1/2 flex-row items-center'
        : 'absolute z-30 bottom-1.5 left-1/2 -translate-x-1/2 flex-col-reverse items-center';

  const popoverPlacementClass =
    anchor === 'top'
      ? 'absolute top-full left-1/2 -translate-x-1/2 mt-1 z-40'
      : anchor === 'left'
        ? 'ml-2'
        : 'mb-1.5';

  const effectiveInkOpacity =
    activeTool === 'highlighter' ? Math.min(penOpacity, 0.45) : penOpacity;
  const previewStrokeWidth = Math.min(
    22,
    Math.max(2, activeTool === 'highlighter' ? penWidthMm * 2.1 : penWidthMm * 2.6)
  );

  const focusHideTransform =
    anchor === 'top'
      ? hiddenForFocus
        ? '-translate-y-16 opacity-0 pointer-events-none'
        : 'translate-y-0 opacity-100'
      : anchor === 'left'
        ? hiddenForFocus
          ? '-translate-x-16 opacity-0 pointer-events-none'
          : 'translate-x-0 opacity-100'
        : hiddenForFocus
          ? 'translate-y-16 opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100';

  return (
    <div
      data-testid="floating-tool-dock-container"
      data-dock-anchor={anchor}
      data-focus-hidden={hiddenForFocus ? 'true' : 'false'}
      className={`flex pointer-events-none max-w-[calc(100%-16px)] ${wrapperPositionClass} transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${focusHideTransform}`}
    >
      {/* Main Floating Studio Dock */}
      <div
        role="toolbar"
        aria-label="Writing and annotation tools"
        data-testid="floating-tool-dock"
        className={`${hiddenForFocus ? 'pointer-events-none' : 'pointer-events-auto'} flex ${
          isVertical
            ? `flex-col py-2 px-1.5 ${
                fullscreenHeaderOffset ? 'max-h-[calc(100vh-76px)]' : 'max-h-[calc(100vh-36px)]'
              } overflow-y-auto`
            : 'flex-row items-center px-2 py-1 max-w-full overflow-x-auto'
        } gap-1.5 rounded-2xl bg-[var(--studio-dock-bg)] border border-[var(--studio-dock-border)] shadow-[var(--studio-dock-shadow)] transition-colors duration-150 vellum-scroll`}
      >
        {/* Undo / Redo */}
        <div
          className={`flex ${
            isVertical ? 'flex-col' : 'flex-row'
          } items-center gap-0.5 shrink-0`}
        >
          <button
            type="button"
            aria-label="Undo (Ctrl+Z)"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10] disabled:opacity-25 transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Redo (Ctrl+Y)"
            title="Redo (Ctrl+Y)"
            disabled={!canRedo}
            onClick={onRedo}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10] disabled:opacity-25 transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <div
          aria-hidden="true"
          className={`${
            isVertical ? 'w-6 h-px my-0.5' : 'h-6 w-px mx-0.5'
          } bg-zinc-900/15 dark:bg-white/[0.14] shrink-0`}
        />

        {/* Illustrated Tactile Tool Silhouettes */}
        <div
          className={`flex ${
            isVertical ? 'flex-col' : 'flex-row items-end'
          } gap-1 shrink-0`}
        >
          {/* Fountain Pen */}
          <button
            type="button"
            data-testid="dock-tool-fountain"
            aria-label="Fountain Pen (P)"
            aria-pressed={activeTool === 'fountain'}
            title="Fountain Pen (P) · Tap again for nib & color"
            onClick={() => handleToolTap('fountain')}
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] ${
              activeTool === 'fountain'
                ? `bg-[var(--studio-accent-soft)] text-zinc-900 dark:text-white ring-1 ring-[var(--studio-accent-ring)] ${
                    isVertical ? 'translate-x-1' : '-translate-y-1'
                  }`
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <FountainNibGlyph
              color={toolInks?.fountain.color ?? penColor}
              active={activeTool === 'fountain'}
            />
            {activeTool === 'fountain' && (
              <ChevronUp
                className={`w-2 h-2 text-[var(--studio-accent-text)] absolute ${
                  anchor === 'top'
                    ? 'bottom-1 right-1 rotate-180'
                    : anchor === 'left'
                      ? 'right-0.5 top-1 rotate-90'
                      : 'top-1 right-1'
                }`}
              />
            )}
          </button>

          {/* Ballpoint Pen */}
          <button
            type="button"
            data-testid="dock-tool-ballpoint"
            aria-label="Ballpoint Pen (B)"
            aria-pressed={activeTool === 'ballpoint'}
            title="Ballpoint Pen (B) · Tap again for nib & color"
            onClick={() => handleToolTap('ballpoint')}
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] ${
              activeTool === 'ballpoint'
                ? `bg-[var(--studio-accent-soft)] text-zinc-900 dark:text-white ring-1 ring-[var(--studio-accent-ring)] ${
                    isVertical ? 'translate-x-1' : '-translate-y-1'
                  }`
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <BallpointGlyph
              color={toolInks?.ballpoint.color ?? penColor}
              active={activeTool === 'ballpoint'}
            />
            {activeTool === 'ballpoint' && (
              <ChevronUp
                className={`w-2 h-2 text-[var(--studio-accent-text)] absolute ${
                  anchor === 'top'
                    ? 'bottom-1 right-1 rotate-180'
                    : anchor === 'left'
                      ? 'right-0.5 top-1 rotate-90'
                      : 'top-1 right-1'
                }`}
              />
            )}
          </button>

          {/* Highlighter */}
          <button
            type="button"
            data-testid="dock-tool-highlighter"
            aria-label="Highlighter (H)"
            aria-pressed={activeTool === 'highlighter'}
            title="Highlighter (H) · Tap again for width & color"
            onClick={() => handleToolTap('highlighter')}
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] ${
              activeTool === 'highlighter'
                ? `bg-amber-400/18 text-zinc-900 dark:text-white ring-1 ring-amber-400/55 ${
                    isVertical ? 'translate-x-1' : '-translate-y-1'
                  }`
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <HighlighterGlyph
              color={toolInks?.highlighter.color ?? penColor}
              active={activeTool === 'highlighter'}
            />
            {activeTool === 'highlighter' && (
              <ChevronUp
                className={`w-2 h-2 text-amber-500 absolute ${
                  anchor === 'top'
                    ? 'bottom-1 right-1 rotate-180'
                    : anchor === 'left'
                      ? 'right-0.5 top-1 rotate-90'
                      : 'top-1 right-1'
                }`}
              />
            )}
          </button>

          {/* Eraser */}
          <button
            type="button"
            data-testid="dock-tool-eraser"
            aria-label="Eraser (E)"
            aria-pressed={activeTool === 'eraser'}
            title="Eraser (E) · Tap again for eraser mode"
            onClick={() => handleToolTap('eraser')}
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] ${
              activeTool === 'eraser'
                ? `bg-rose-500/16 text-zinc-900 dark:text-white ring-1 ring-rose-500/50 ${
                    isVertical ? 'translate-x-1' : '-translate-y-1'
                  }`
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <EraserBlockGlyph active={activeTool === 'eraser'} />
            {activeTool === 'eraser' && (
              <ChevronUp
                className={`w-2 h-2 text-rose-500 absolute ${
                  anchor === 'top'
                    ? 'bottom-1 right-1 rotate-180'
                    : anchor === 'left'
                      ? 'right-0.5 top-1 rotate-90'
                      : 'top-1 right-1'
                }`}
              />
            )}
          </button>

          {/* Shapes Tool */}
          <button
            type="button"
            data-testid="dock-tool-shape"
            aria-label="Shapes Tool (S)"
            aria-pressed={activeTool === 'shape'}
            title="Shapes Tool (S) · Drag line, box, circle, star, or axes"
            onClick={() => handleToolTap('shape')}
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] ${
              activeTool === 'shape'
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <Shapes className="w-4 h-4" />
          </button>

          {/* Lasso */}
          <button
            type="button"
            data-testid="dock-tool-lasso"
            aria-label="Lasso Select (L)"
            aria-pressed={activeTool === 'lasso'}
            title="Lasso Select (L)"
            onClick={() => handleToolTap('lasso')}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] ${
              activeTool === 'lasso'
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <Lasso className="w-4 h-4" />
          </button>

          {/* Pan & Image Select */}
          <button
            type="button"
            data-testid="dock-tool-pan"
            aria-label="Pan & Image Select (V)"
            aria-pressed={activeTool === 'pan'}
            title="Pan & Image Select (V / Space)"
            onClick={() => handleToolTap('pan')}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] ${
              activeTool === 'pan'
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <Hand className="w-4 h-4" />
          </button>

          {/* PDF Text Select */}
          <button
            type="button"
            data-testid="dock-tool-textSelect"
            aria-label="PDF Text Select (T)"
            aria-pressed={activeTool === 'textSelect'}
            title="Select & Copy PDF Text (T)"
            onClick={() => handleToolTap('textSelect')}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] ${
              activeTool === 'textSelect'
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <TextCursorInput className="w-4 h-4" />
          </button>

          {/* Annotated Snapshot */}
          <button
            type="button"
            data-testid="dock-tool-snapshot"
            aria-label="Snapshot Region or Page (C)"
            aria-pressed={activeTool === 'snapshot'}
            title="Snapshot Page or Region with Annotations (C)"
            onClick={() => handleToolTap('snapshot')}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] ${
              activeTool === 'snapshot'
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <Camera className="w-4 h-4" />
          </button>
        </div>

        <div
          aria-hidden="true"
          className={`${
            isVertical ? 'w-6 h-px my-0.5' : 'h-6 w-px mx-0.5'
          } bg-zinc-900/15 dark:bg-white/[0.14] shrink-0`}
        />

        {/* Quick Nib & Swatch Trigger + Favorite Pen Slots */}
        <div
          role="group"
          aria-label="Favorite pen presets"
          className={`flex ${isVertical ? 'flex-col' : 'flex-row'} items-center gap-1 shrink-0`}
        >
          {isInkTool && (
            <button
              type="button"
              data-testid="dock-nib-popover-trigger"
              aria-label="Open nib and ink settings"
              aria-expanded={openPopover === 'ink'}
              title="Nib thickness, color & shape snap"
              onClick={() => onChangeOpenPopover(openPopover === 'ink' ? null : 'ink')}
              className={`h-9 px-2 rounded-xl flex items-center gap-1.5 border text-xs font-mono tabular-nums transition-colors ${
                openPopover === 'ink'
                  ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent-ring)] text-[var(--studio-accent-text)]'
                  : 'bg-[var(--studio-dock-well)] border-[var(--studio-dock-border)] text-zinc-800 dark:text-zinc-100 hover:opacity-90'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                style={{ backgroundColor: penColor }}
              />
              {!isVertical && (
                <span data-testid="active-width-readout">{penWidthMm.toFixed(1)}mm</span>
              )}
              <SlidersHorizontal className="w-3 h-3 opacity-70 shrink-0" />
            </button>
          )}

          {isInkTool && activeQuickSlots && onSelectQuickInkSlot && onCycleQuickInk && (
            <div
              data-testid="quick-ink-bar"
              aria-label="Active pen 3 quick ink colors"
              className={`flex ${
                isVertical ? 'flex-col' : 'flex-row'
              } items-center gap-0.5 bg-[var(--studio-dock-well)] rounded-xl p-0.5 border border-[var(--studio-dock-border)] shrink-0`}
            >
              {activeQuickSlots.map((slotColor, slotIdx) => {
                const isSlotActive = activeQuickSlotIndex === slotIdx;
                return (
                  <button
                    key={`quick-ink-${slotIdx}`}
                    type="button"
                    data-testid={`quick-ink-slot-${slotIdx}`}
                    aria-pressed={isSlotActive}
                    aria-label={`Ink ${slotIdx + 1}: ${getInkColorName(slotColor)}`}
                    title={`Ink ${slotIdx + 1}: ${getInkColorName(slotColor)} (Key ${slotIdx + 1})`}
                    onClick={() => onSelectQuickInkSlot(slotIdx as QuickInkSlotIndex)}
                    className="w-6 h-7 rounded-lg flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.10] transition-colors shrink-0"
                  >
                    <span
                      style={{ backgroundColor: slotColor }}
                      className={`w-3 h-3 rounded-full border transition-transform ${
                        isSlotActive
                          ? 'scale-110 ring-2 ring-[var(--studio-accent)] ring-offset-1 ring-offset-white dark:ring-offset-[#151b26] border-zinc-400'
                          : 'border-black/20 dark:border-white/25 opacity-80'
                      }`}
                    />
                  </button>
                );
              })}
              <button
                type="button"
                data-testid="quick-ink-cycle-btn"
                aria-label="Cycle 3 ink colors for current pen (X)"
                title="Cycle 3 ink colors for current pen (X · XP-Pen Button)"
                onClick={onCycleQuickInk}
                className="w-6 h-7 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] transition-colors shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>
          )}

          {activeTool === 'eraser' && (
            <button
              type="button"
              data-testid="dock-eraser-popover-trigger"
              aria-label="Open eraser settings"
              aria-expanded={openPopover === 'eraser'}
              title="Eraser mode & radius"
              onClick={() => onChangeOpenPopover(openPopover === 'eraser' ? null : 'eraser')}
              className={`h-9 px-2 rounded-xl flex items-center gap-1.5 border text-xs font-mono tabular-nums transition-colors ${
                openPopover === 'eraser'
                  ? 'bg-rose-500/15 border-rose-500/45 text-rose-700 dark:text-rose-300'
                  : 'bg-[var(--studio-dock-well)] border-[var(--studio-dock-border)] text-zinc-800 dark:text-zinc-100'
              }`}
            >
              {!isVertical && <span>{eraserSizePx}px</span>}
              <SlidersHorizontal className="w-3 h-3 opacity-75 shrink-0" />
            </button>
          )}

          <div
            className={`flex ${
              isVertical ? 'flex-col' : 'flex-row'
            } items-center gap-0.5 bg-[var(--studio-dock-well)] rounded-xl p-0.5 border border-[var(--studio-dock-border)]`}
          >
            {penPresets.map((preset, idx) => {
              const isSelected = activePresetIndex === idx;
              const isSavedJustNow = savedSlotNotice === idx;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`pen-preset-${idx}`}
                  aria-pressed={isSelected}
                  aria-label={
                    savingPresetSlot
                      ? `Save current pen to slot ${idx + 1}`
                      : `Apply favorite preset ${idx + 1}: ${preset.label}`
                  }
                  title={
                    savingPresetSlot
                      ? `Click to save current pen to slot ${idx + 1}`
                      : `${preset.label} · Click to apply (right-click to overwrite)`
                  }
                  onClick={() => {
                    if (savingPresetSlot && isInkTool) {
                      onSavePenPreset(idx);
                      setSavingPresetSlot(false);
                      setSavedSlotNotice(idx);
                    } else {
                      onApplyPenPreset(idx);
                      onChangeOpenPopover(null);
                    }
                  }}
                  onContextMenu={(e) => {
                    if (!isInkTool) return;
                    e.preventDefault();
                    onSavePenPreset(idx);
                    setSavingPresetSlot(false);
                    setSavedSlotNotice(idx);
                  }}
                  className={`h-8 px-1.5 rounded-lg flex items-center gap-1 font-mono text-[11px] tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                    savingPresetSlot
                      ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] ring-1 ring-[var(--studio-accent-ring)]'
                      : isSelected
                        ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm font-semibold'
                        : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
                  }`}
                >
                  {isSavedJustNow ? (
                    <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                  ) : (
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                      style={{ backgroundColor: preset.color }}
                    />
                  )}
                  <span>{preset.widthMm.toFixed(1)}</span>
                </button>
              );
            })}
          </div>

          {isInkTool && (
            <button
              type="button"
              data-testid="pen-preset-save-toggle"
              aria-pressed={savingPresetSlot}
              aria-label="Save current pen to a preset slot"
              title={
                savingPresetSlot
                  ? 'Cancel preset save'
                  : 'Save current pen color & width to a preset slot'
              }
              onClick={() => setSavingPresetSlot((s) => !s)}
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                savingPresetSlot
                  ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
              }`}
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div
          aria-hidden="true"
          className={`${
            isVertical ? 'w-6 h-px my-0.5' : 'h-6 w-px mx-0.5'
          } bg-zinc-900/15 dark:bg-white/[0.14] shrink-0`}
        />

        {/* Tablet Assistants (Sticky Note, Ruler, Zoom Box) + Media Insert & Anchor */}
        <div
          className={`flex ${isVertical ? 'flex-col' : 'flex-row'} items-center gap-1 shrink-0`}
        >
          <button
            type="button"
            data-testid="toolbar-add-sticky"
            aria-label="Add Sticky Note"
            title="Add Sticky Note onto Page"
            onClick={onAddStickyNote}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-300 hover:bg-amber-500/15 transition-colors"
          >
            <StickyNote className="w-4 h-4" />
          </button>

          {onToggleStickerTray && (
            <button
              type="button"
              data-testid="toolbar-toggle-stickers"
              aria-label="Stickers & Stamps"
              aria-pressed={stickerTrayOpen}
              title="Stickers & Stamps Library"
              onClick={onToggleStickerTray}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                stickerTrayOpen
                  ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] ring-1 ring-[var(--studio-accent-ring)]'
                  : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
              }`}
            >
              <Sticker className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            data-testid="toolbar-toggle-ruler"
            aria-label="Toggle Ruler (R)"
            aria-pressed={rulerActive}
            title="Toggle Straightedge Ruler (R)"
            onClick={onToggleRuler}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              rulerActive
                ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] ring-1 ring-[var(--studio-accent-ring)]'
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <Ruler className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="toolbar-toggle-zoombox"
            aria-label="Toggle Handwriting Zoom Box (M)"
            aria-pressed={zoomBoxActive}
            title="Toggle Handwriting Zoom Box (M)"
            onClick={onToggleZoomBox}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              zoomBoxActive
                ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] ring-1 ring-[var(--studio-accent-ring)]'
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
            }`}
          >
            <ScanSearch className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="toolbar-insert-image"
            aria-label="Insert Image"
            title="Insert Image (PNG, JPG, WebP, or Ctrl+V)"
            onClick={() => {
              const fallback = () => imageInputRef.current?.click();
              if (onTriggerOpenImage) onTriggerOpenImage(fallback);
              else fallback();
            }}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.10] transition-colors"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
          <input
            ref={imageInputRef}
            data-testid="toolbar-image-input"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onInsertImageFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            data-testid="toolbar-import-pdf"
            aria-label="Import PDF"
            title="Add PDF to Current Notebook or Open as New"
            disabled={isImportingPdf}
            onClick={() => {
              const fallback = () => pdfInputRef.current?.click();
              if (onTriggerOpenPdf) onTriggerOpenPdf(fallback);
              else fallback();
            }}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--studio-accent-text)] hover:bg-[var(--studio-accent-soft)] disabled:opacity-50 transition-colors"
          >
            <FileUp className="w-4 h-4" />
          </button>
          <input
            ref={pdfInputRef}
            data-testid="toolbar-pdf-input"
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onSelectPdfFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            data-testid="dock-anchor-cycle-btn"
            aria-label={`Move toolbar (currently ${anchor})`}
            title={`Move floating dock (Bottom / Left / Top) · Current: ${anchor}`}
            onClick={cycleAnchor}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] transition-colors"
          >
            {anchor === 'bottom' ? (
              <PanelBottom className="w-3.5 h-3.5" />
            ) : anchor === 'left' ? (
              <PanelLeft className="w-3.5 h-3.5" />
            ) : (
              <PanelTop className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Anchored Popover: Rich Shapes Picker */}
      {openPopover === 'shape' && activeTool === 'shape' && (
        <div
          role="dialog"
          aria-label="Choose shape preset"
          data-testid="dock-shape-popover"
          className={`studio-dock-sheet-enter pointer-events-auto ${popoverPlacementClass} ${
            isVertical ? 'w-[min(290px,calc(100vw-88px))]' : 'w-[290px] max-w-[calc(100vw-24px)]'
          } rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-2xl p-4 space-y-3`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Shape Presets
            </span>
            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              Drag on canvas
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {SHAPE_PRESET_OPTIONS.map((item) => {
              const selected = activeShapeKind === item.kind;
              return (
                <button
                  key={item.kind}
                  type="button"
                  data-testid={`shape-preset-${item.kind}`}
                  onClick={() => onChangeShapeKind(item.kind)}
                  className={`py-2 px-1.5 rounded-xl text-[11px] font-medium border transition-colors ${
                    selected
                      ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] border-transparent shadow-sm'
                      : 'bg-[var(--studio-elevated)] border-[var(--studio-border)] text-zinc-700 dark:text-zinc-300 hover:opacity-90'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="pt-2 border-t border-[var(--studio-border)] grid grid-cols-6 gap-2 items-center">
            {STUDIO_SWATCHES.slice(0, 6).map((c) => {
              const selected = penColor.toLowerCase() === c.hex.toLowerCase();
              return (
                <button
                  key={c.hex}
                  type="button"
                  aria-label={`Shape color ${c.name}`}
                  onClick={() => onChangeColor(c.hex)}
                  style={{ backgroundColor: c.hex }}
                  className={`w-6 h-6 mx-auto rounded-full border ${
                    selected ? 'ring-2 ring-[var(--studio-accent)] scale-110' : 'border-zinc-400/50'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Anchored Popover: Ink Nib, Live Stroke Preview & Color Studio */}
      {openPopover === 'ink' && isInkTool && (
        <div
          role="dialog"
          aria-label="Nib thickness and ink color"
          data-testid="dock-ink-popover"
          className={`studio-dock-sheet-enter pointer-events-auto ${popoverPlacementClass} ${
            isVertical ? 'w-[min(310px,calc(100vw-88px))]' : 'w-[310px] max-w-[calc(100vw-24px)]'
          } rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-2xl p-4 space-y-3.5`}
        >
          {/* Live SVG Stroke Thickness Preview */}
          <div className="rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] px-3 py-2 flex items-center justify-between gap-3">
            <svg viewBox="0 0 180 42" className="w-40 h-9" aria-hidden="true">
              <path
                d="M 10 28 Q 48 6, 90 22 T 170 16"
                fill="none"
                stroke={penColor}
                strokeWidth={previewStrokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={effectiveInkOpacity}
              />
            </svg>
            <div className="text-right shrink-0">
              <div className="font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {penWidthMm.toFixed(1)} mm
              </div>
              <div className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                {Math.round(effectiveInkOpacity * 100)}% ink
              </div>
            </div>
          </div>

          {/* Preset Nib Widths + Fine Slider */}
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              {sizePresets.map((preset) => {
                const active = Math.abs(penWidthMm - preset) < 0.12;
                return (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`preset-width-${preset}`}
                    aria-label={`Preset width ${preset}mm`}
                    onClick={() => onChangeWidthMm(preset)}
                    className={`py-1.5 rounded-xl flex items-center justify-center gap-1.5 font-mono text-xs tabular-nums border transition-colors ${
                      active
                        ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] font-semibold border-transparent'
                        : 'bg-[var(--studio-elevated)] border-[var(--studio-border)] text-zinc-600 dark:text-zinc-300 hover:opacity-90'
                    }`}
                  >
                    <span
                      className="rounded-full shrink-0"
                      style={{
                        width: `${Math.min(10, Math.max(4, preset * 2.2))}px`,
                        height: `${Math.min(10, Math.max(4, preset * 2.2))}px`,
                        backgroundColor: 'currentColor',
                      }}
                    />
                    <span>{preset.toFixed(1)}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 pt-0.5">
              <label className="flex items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-300">
                <span>Stroke Width</span>
                <input
                  type="range"
                  aria-label="Stroke width in millimeters"
                  min={minWidthMm}
                  max={maxWidthMm}
                  step={0.1}
                  value={penWidthMm}
                  onChange={(e) => onChangeWidthMm(parseFloat(e.target.value))}
                  className="w-40 accent-[var(--studio-accent)] cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-300">
                <span>Opacity</span>
                <input
                  type="range"
                  aria-label="Stroke opacity"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={penOpacity}
                  onChange={(e) => onChangeOpacity(parseFloat(e.target.value))}
                  className="w-40 accent-[var(--studio-accent)] cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Active Pen 3 Quick Inks + Curated Color Swatches */}
          <div className="pt-2 border-t border-[var(--studio-border)] space-y-2.5">
            {activeQuickSlots && onSelectQuickInkSlot && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Quick 3 Inks · Tap slot then pick color
                  </span>
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--studio-elevated)] border border-[var(--studio-border)] font-mono text-[10px] text-[var(--studio-accent-text)]">
                    X
                  </kbd>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {activeQuickSlots.map((slotColor, slotIdx) => {
                    const isSlotActive = activeQuickSlotIndex === slotIdx;
                    return (
                      <button
                        key={`popover-quick-slot-${slotIdx}`}
                        type="button"
                        data-testid={`popover-quick-slot-${slotIdx}`}
                        aria-pressed={isSlotActive}
                        onClick={() => onSelectQuickInkSlot(slotIdx as QuickInkSlotIndex)}
                        className={`py-1.5 px-2 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-mono border transition-colors ${
                          isSlotActive
                            ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)] font-semibold'
                            : 'bg-[var(--studio-elevated)] border-[var(--studio-border)] text-zinc-600 dark:text-zinc-300 hover:opacity-90'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                          style={{ backgroundColor: slotColor }}
                        />
                        <span>Ink {slotIdx + 1}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Ink Color
              </span>
              <button
                type="button"
                aria-label="Toggle hold-to-snap shape recognition"
                aria-pressed={shapeSnapEnabled}
                onClick={onToggleShapeSnap}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  shapeSnapEnabled
                    ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
                    : 'border-[var(--studio-border)] text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Shapes className="w-3 h-3" />
                <span>Shape Snap</span>
              </button>
            </div>

            <div className="grid grid-cols-6 gap-2 items-center">
              {STUDIO_SWATCHES.map((c) => {
                const selected = penColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    aria-label={`Color ${c.name}`}
                    title={c.name}
                    onClick={() => onChangeColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`w-7 h-7 mx-auto rounded-full border transition-transform ${
                      selected
                        ? 'scale-110 ring-2 ring-[var(--studio-accent)] ring-offset-2 ring-offset-white dark:ring-offset-[#151b26] border-zinc-400'
                        : 'border-zinc-400/50 dark:border-white/25 hover:scale-110'
                    }`}
                  />
                );
              })}

              <label
                title="Custom ink color"
                className="relative w-7 h-7 mx-auto rounded-full border border-zinc-300 dark:border-white/25 overflow-hidden cursor-pointer flex items-center justify-center bg-gradient-to-tr from-rose-400 via-amber-300 to-cyan-400 hover:scale-110 transition-transform"
              >
                <input
                  type="color"
                  aria-label="Custom ink color picker"
                  value={penColor}
                  onChange={(e) => onChangeColor(e.target.value)}
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Anchored Popover: Eraser Studio Settings */}
      {openPopover === 'eraser' && activeTool === 'eraser' && (
        <div
          role="dialog"
          aria-label="Eraser settings"
          data-testid="dock-eraser-popover"
          className={`studio-dock-sheet-enter pointer-events-auto ${popoverPlacementClass} ${
            isVertical ? 'w-[min(280px,calc(100vw-88px))]' : 'w-[280px] max-w-[calc(100vw-24px)]'
          } rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-2xl p-4 space-y-3`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Eraser Mode
            </span>
            <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              {eraserSizePx}px
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200/80 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => onChangeEraserMode('stroke')}
              className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                eraserMode === 'stroke'
                  ? 'bg-white dark:bg-white/[0.15] text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Stroke Eraser
            </button>
            <button
              type="button"
              onClick={() => onChangeEraserMode('precision')}
              className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                eraserMode === 'precision'
                  ? 'bg-white dark:bg-white/[0.15] text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Precision
            </button>
          </div>

          <label className="flex items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-300">
            <span>Radius</span>
            <input
              type="range"
              aria-label="Eraser radius"
              min={6}
              max={48}
              step={2}
              value={eraserSizePx}
              onChange={(e) => onChangeEraserSizePx(parseInt(e.target.value, 10))}
              className="w-36 accent-rose-500 cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={onToggleEraserHighlighterOnly}
            className={`w-full py-2 px-3 rounded-xl text-xs font-medium transition-colors border ${
              eraserHighlighterOnly
                ? 'bg-amber-400/20 text-amber-800 dark:text-amber-300 border-amber-400/45'
                : 'bg-zinc-50 dark:bg-white/[0.04] border-zinc-200/80 dark:border-white/[0.07] text-zinc-600 dark:text-zinc-300'
            }`}
          >
            {eraserHighlighterOnly ? 'Highlighter Only: On' : 'Erase All Strokes'}
          </button>
        </div>
      )}

      {/* Contextual Floating Bar: Lasso Selection Actions */}
      {activeTool === 'lasso' && selection && !openPopover && (
        <div
          className={`pointer-events-auto ${popoverPlacementClass} flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-xl`}
        >
          {STUDIO_SWATCHES.slice(0, 5).map((c) => (
            <button
              key={c.hex}
              type="button"
              aria-label={`Recolor selection to ${c.name}`}
              onClick={() => onRecolorSelection(c.hex)}
              style={{ backgroundColor: c.hex }}
              className="w-5 h-5 rounded-full border border-zinc-400/60 hover:scale-110 transition-transform"
            />
          ))}
          <div className="h-4 w-px bg-zinc-200 dark:bg-white/[0.08]" />
          <button
            type="button"
            onClick={onDuplicateSelection}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--studio-elevated)] hover:opacity-90 text-xs font-medium text-zinc-800 dark:text-zinc-100 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>
          {onSaveSelectionAsSticker && (
            <button
              type="button"
              data-testid="lasso-save-sticker-btn"
              onClick={onSaveSelectionAsSticker}
              title="Save Lasso selection to Stickers & Stamps"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--studio-accent-soft)] hover:opacity-90 border border-[var(--studio-accent-ring)] text-xs font-medium text-[var(--studio-accent-text)] whitespace-nowrap"
            >
              <Sticker className="w-3.5 h-3.5" />
              <span>Save Sticker</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDeleteSelection}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 text-xs font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      )}

      {/* Contextual Floating Bar: Selected Image Actions */}
      {selectedImageId && activeTool === 'pan' && !openPopover && (
        <div
          className={`pointer-events-auto ${popoverPlacementClass} flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-xl`}
        >
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {selectedImageLocked ? 'Image locked' : 'Image selected'}
          </span>
          <button
            type="button"
            data-testid="finish-image-editing"
            onClick={onFinishImageEditing}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Write Ink (P)</span>
          </button>
          <button
            type="button"
            aria-label="Delete selected image"
            disabled={selectedImageLocked}
            title={selectedImageLocked ? 'Unlock image to delete' : 'Delete selected image'}
            onClick={onDeleteSelectedImage}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-medium text-rose-600 dark:text-rose-400"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      )}

      {/* Contextual Floating Bar: PDF Text Select & Copy */}
      {activeTool === 'textSelect' && !openPopover && (
        <div
          data-testid="dock-text-select-bar"
          className={`studio-dock-sheet-enter pointer-events-auto ${popoverPlacementClass} flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-xl max-w-[calc(100vw-24px)]`}
        >
          <span className="text-xs text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
            {selectedPdfText ? (
              <span className="font-mono text-[11px] tabular-nums">
                {selectedPdfText.length} chars selected
              </span>
            ) : activePageHasPdf ? (
              'Drag across PDF text to select'
            ) : (
              'Open a PDF page to select text'
            )}
          </span>
          <button
            type="button"
            data-testid="copy-selected-text-btn"
            disabled={!selectedPdfText}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onCopySelectedPdfText?.()}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            <span>Copy Text</span>
          </button>
        </div>
      )}

      {/* Contextual Floating Bar: Snapshot Capture */}
      {activeTool === 'snapshot' && !openPopover && (
        <div
          data-testid="dock-snapshot-bar"
          className={`studio-dock-sheet-enter pointer-events-auto ${popoverPlacementClass} flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-xl max-w-[calc(100vw-24px)]`}
        >
          <span className="text-xs text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
            Drag region on page
          </span>
          <div className="h-4 w-px bg-zinc-200 dark:bg-white/[0.08]" />
          <button
            type="button"
            data-testid="snapshot-full-page-btn"
            onClick={() => onCaptureFullPageSnapshot?.()}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Full Page</span>
          </button>
        </div>
      )}
    </div>
  );
});
