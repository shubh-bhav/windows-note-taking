import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  Check,
  Copy,
  Eraser,
  Expand,
  FileDown,
  FileUp,
  Hand,
  Highlighter,
  ImagePlus,
  Keyboard,
  Lasso,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeft,
  PenTool,
  Pencil,
  Redo2,
  Shapes,
  Sun,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { EraserMode, SelectionState, ToolKind } from '../types/notebook';
import { PenPreset } from '../utils/penPresets';

interface TopToolbarProps {
  notebookTitle: string;
  onRenameNotebook: (title: string) => void;
  pageNumber: number;
  pageCount: number;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  gridOverviewOpen: boolean;
  onToggleGridOverview: () => void;
  onOpenDrawer: () => void;
  uiDark: boolean;
  onToggleUiDark: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showShortcuts: boolean;
  onToggleShortcuts: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitWidth: () => void;
  onExportPdf: () => void;
  isExportingPdf: boolean;
  activeTool: ToolKind;
  onSelectTool: (tool: ToolKind) => void;
  penColor: string;
  onChangeColor: (color: string) => void;
  penWidthMm: number;
  onChangeWidthMm: (mm: number) => void;
  penOpacity: number;
  onChangeOpacity: (op: number) => void;
  shapeSnapEnabled: boolean;
  onToggleShapeSnap: () => void;
  eraserMode: EraserMode;
  onChangeEraserMode: (mode: EraserMode) => void;
  eraserSizePx: number;
  onChangeEraserSizePx: (sz: number) => void;
  eraserHighlighterOnly: boolean;
  onToggleEraserHighlighterOnly: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onInsertImageFile: (file: File) => void;
  onSelectPdfFile: (file: File) => void;
  isImportingPdf: boolean;
  selectedImageId: string | null;
  onFinishImageEditing: () => void;
  onDeleteSelectedImage: () => void;
  selection: SelectionState | null;
  onRecolorSelection: (color: string) => void;
  onDuplicateSelection: () => void;
  onDeleteSelection: () => void;
  penPresets: PenPreset[];
  activePresetIndex: number;
  onApplyPenPreset: (index: number) => void;
  onSavePenPreset: (index: number) => void;
  pwaButton: React.ReactNode;
}

const QUICK_COLORS = [
  { name: 'Pure White', hex: '#f8fafc' },
  { name: 'Vibrant Yellow', hex: '#fde047' },
  { name: 'Electric Cyan', hex: '#22d3ee' },
  { name: 'Crimson', hex: '#f43f5e' },
  { name: 'Neon Green', hex: '#4ade80' },
  { name: 'Deep Ink', hex: '#0f172a' },
];

export const TopToolbar: React.FC<TopToolbarProps> = React.memo(({
  notebookTitle,
  onRenameNotebook,
  pageNumber,
  pageCount,
  sidebarOpen,
  onToggleSidebar,
  gridOverviewOpen,
  onToggleGridOverview,
  onOpenDrawer,
  uiDark,
  onToggleUiDark,
  isFullscreen,
  onToggleFullscreen,
  showShortcuts,
  onToggleShortcuts,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitWidth,
  onExportPdf,
  isExportingPdf,
  activeTool,
  onSelectTool,
  penColor,
  onChangeColor,
  penWidthMm,
  onChangeWidthMm,
  penOpacity,
  onChangeOpacity,
  shapeSnapEnabled,
  onToggleShapeSnap,
  eraserMode,
  onChangeEraserMode,
  eraserSizePx,
  onChangeEraserSizePx,
  eraserHighlighterOnly,
  onToggleEraserHighlighterOnly,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onInsertImageFile,
  onSelectPdfFile,
  isImportingPdf,
  selectedImageId,
  onFinishImageEditing,
  onDeleteSelectedImage,
  selection,
  onRecolorSelection,
  onDuplicateSelection,
  onDeleteSelection,
  penPresets,
  activePresetIndex,
  onApplyPenPreset,
  onSavePenPreset,
  pwaButton,
}) => {
  const [savingPresetSlot, setSavingPresetSlot] = useState(false);
  const [savedSlotNotice, setSavedSlotNotice] = useState<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const isInkTool =
    activeTool === 'fountain' || activeTool === 'ballpoint' || activeTool === 'highlighter';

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

  return (
    <div className="shrink-0 z-30 flex flex-col items-center relative">
      {/* Top Studio Header Bar */}
      <header className="w-full h-12 px-2 sm:px-4 flex items-center justify-between gap-1 sm:gap-4 border-b border-zinc-200/85 dark:border-white/[0.07] bg-white dark:bg-[#0e1117]">
        {/* Left Zone: Sidebar toggle, Library, Brand & Editable Document Title */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink-0 sm:shrink">
          <button
            type="button"
            aria-label={sidebarOpen ? 'Collapse page sidebar' : 'Expand page sidebar'}
            onClick={onToggleSidebar}
            className={`p-1.5 sm:p-2 rounded-lg transition-colors shrink-0 ${
              sidebarOpen
                ? 'bg-zinc-100 dark:bg-white/[0.08] text-sky-600 dark:text-sky-400'
                : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Library and PDF"
            onClick={onOpenDrawer}
            className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] border border-zinc-200/70 dark:border-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-500" />
            <span className="hidden sm:inline">Library</span>
          </button>

          <div className="hidden md:flex items-center gap-1.5 pl-1 text-zinc-300 dark:text-zinc-700 select-none">
            <span className="font-display text-xs font-bold tracking-tight text-zinc-800 dark:text-zinc-200">
              Vellum
            </span>
            <span aria-hidden="true">/</span>
          </div>

          <input
            type="text"
            aria-label="Notebook title"
            value={notebookTitle}
            onChange={(e) => onRenameNotebook(e.target.value)}
            className="hidden sm:block bg-transparent font-display text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-sky-500/70 rounded-md px-2 py-1 min-w-[140px] max-w-[270px] truncate hover:bg-zinc-100/70 dark:hover:bg-white/[0.04] transition-colors"
          />
        </div>

        {/* Center Zone: Page Grid Trigger & Zoom Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="toolbar-grid-overview"
            aria-label="Open all pages grid overview"
            aria-expanded={gridOverviewOpen}
            title="All Pages Grid Overview (G)"
            onClick={onToggleGridOverview}
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 border ${
              gridOverviewOpen
                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30'
                : 'bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] text-zinc-700 dark:text-zinc-200 border-zinc-200/80 dark:border-white/[0.07]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <span className="hidden sm:inline">Page</span>
            <span>
              {pageNumber} / {pageCount}
            </span>
          </button>

          <div className="flex items-center bg-zinc-100 dark:bg-white/[0.05] rounded-lg p-0.5 border border-zinc-200/80 dark:border-white/[0.07]">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={onZoomOut}
              className="p-1.5 rounded-md hover:bg-white dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset zoom to 100%"
              title="Click to reset to 100%"
              onClick={onResetZoom}
              className="px-1.5 sm:px-2 text-xs font-mono font-medium tabular-nums text-zinc-700 dark:text-zinc-200 min-w-[44px] sm:min-w-[50px] text-center hover:text-sky-500 transition-colors"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={onZoomIn}
              className="p-1.5 rounded-md hover:bg-white dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onFitWidth}
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Fit</span>
          </button>
        </div>

        {/* Right Zone: Studio Utilities & Primary Export Action */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          {pwaButton}

          <button
            type="button"
            data-testid="shortcuts-button"
            aria-label="Keyboard and tablet shortcuts"
            aria-expanded={showShortcuts}
            title="Keyboard & Tablet Shortcuts (?)"
            onClick={onToggleShortcuts}
            className={`flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showShortcuts
                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] border border-transparent'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <span className="hidden md:inline">Shortcuts</span>
          </button>

          <button
            type="button"
            aria-label={isFullscreen ? 'Exit fullscreen focus mode' : 'Enter fullscreen focus mode'}
            title={isFullscreen ? 'Exit Focus Fullscreen (F)' : 'Focus Fullscreen (F)'}
            onClick={onToggleFullscreen}
            className={`p-1.5 sm:p-2 rounded-lg transition-colors ${
              isFullscreen
                ? 'bg-sky-500/15 text-sky-500'
                : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Expand className="w-4 h-4" />}
          </button>

          <button
            type="button"
            aria-label={uiDark ? 'Switch workspace to light mode' : 'Switch workspace to dark mode'}
            onClick={onToggleUiDark}
            className="p-1.5 sm:p-2 rounded-lg text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
          >
            {uiDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            aria-label="Export PDF"
            onClick={onExportPdf}
            disabled={isExportingPdf}
            className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-60 text-xs font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 ml-0.5 sm:ml-1"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isExportingPdf ? 'Exporting...' : 'Export PDF'}</span>
            <span className="sm:hidden">{isExportingPdf ? '...' : 'Export'}</span>
          </button>
        </div>
      </header>

      {/* Floating Precision Studio Tool Dock */}
      <div className="mt-2.5 mx-1.5 px-1.5 py-1.5 rounded-2xl bg-white dark:bg-[#151922] border border-zinc-200/90 dark:border-white/[0.08] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.45)] flex flex-wrap items-center justify-center gap-1 max-w-[99vw]">
        {/* Segmented Primary Tool Tray */}
        <div className="flex items-center gap-0.5 bg-zinc-100/90 dark:bg-white/[0.04] p-0.5 rounded-xl border border-zinc-200/70 dark:border-white/[0.05]">
          <button
            type="button"
            aria-label="Fountain Pen (P)"
            title="Fountain Pen (P)"
            onClick={() => onSelectTool('fountain')}
            className={`flex items-center gap-1 px-2 py-1 rounded-[10px] text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTool === 'fountain'
                ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold shadow-sm'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.06]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Fountain</span>
          </button>

          <button
            type="button"
            aria-label="Ballpoint Pen (B)"
            title="Ballpoint Pen (B)"
            onClick={() => onSelectTool('ballpoint')}
            className={`flex items-center gap-1 px-2 py-1 rounded-[10px] text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTool === 'ballpoint'
                ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold shadow-sm'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Ballpoint</span>
          </button>

          <button
            type="button"
            aria-label="Highlighter (H)"
            title="Highlighter (H)"
            onClick={() => onSelectTool('highlighter')}
            className={`flex items-center gap-1 px-2 py-1 rounded-[10px] text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTool === 'highlighter'
                ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Highlight</span>
          </button>

          <button
            type="button"
            aria-label="Eraser (E)"
            title="Eraser (E)"
            onClick={() => onSelectTool('eraser')}
            className={`flex items-center gap-1 px-2 py-1 rounded-[10px] text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTool === 'eraser'
                ? 'bg-rose-500 text-white font-semibold shadow-sm'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Eraser</span>
          </button>

          <button
            type="button"
            aria-label="Lasso Select (L)"
            title="Lasso Select (L)"
            onClick={() => onSelectTool('lasso')}
            className={`flex items-center gap-1 px-2 py-1 rounded-[10px] text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTool === 'lasso'
                ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold shadow-sm'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Lasso className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Lasso</span>
          </button>

          <button
            type="button"
            aria-label="Pan & Image Select (V)"
            title="Pan & Image Select (V / Space)"
            onClick={() => onSelectTool('pan')}
            className={`flex items-center gap-1 px-2 py-1 rounded-[10px] text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTool === 'pan'
                ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold shadow-sm'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Insert Media Group */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            data-testid="toolbar-insert-image"
            aria-label="Insert Image"
            title="Insert Image (PNG, JPG, WebP, or Ctrl+V)"
            onClick={() => imageInputRef.current?.click()}
            className="flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap shrink-0"
          >
            <ImagePlus className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            <span className="hidden 2xl:inline">Image</span>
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
            onClick={() => pdfInputRef.current?.click()}
            className="flex items-center gap-1 px-1.5 py-1 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.07] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileUp className="w-3.5 h-3.5 text-sky-500" />
            <span className="hidden 2xl:inline">{isImportingPdf ? 'Importing...' : 'PDF'}</span>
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
        </div>

        <div className="hidden sm:block h-4 w-px bg-zinc-200 dark:bg-white/[0.09]" />

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Undo (Ctrl+Z)"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.07] disabled:opacity-25 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Redo (Ctrl+Y)"
            title="Redo (Ctrl+Y)"
            disabled={!canRedo}
            onClick={onRedo}
            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.07] disabled:opacity-25 transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Favorite Pen Presets (1-tap tool + color + nib switching) */}
        <div className="hidden sm:block h-4 w-px bg-zinc-200 dark:bg-white/[0.09]" />
        <div
          role="group"
          aria-label="Favorite pen presets"
          className="flex items-center gap-1 shrink-0"
        >
          <div className="flex items-center gap-0.5 bg-zinc-100 dark:bg-white/[0.05] rounded-xl p-0.5 border border-zinc-200/80 dark:border-white/[0.07]">
            {penPresets.map((preset, idx) => {
              const isSelected = activePresetIndex === idx;
              const isSavedJustNow = savedSlotNotice === idx;
              const ToolIcon =
                preset.tool === 'highlighter'
                  ? Highlighter
                  : preset.tool === 'ballpoint'
                    ? Pencil
                    : PenTool;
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
                      ? `Click to overwrite slot ${idx + 1} with current pen`
                      : `${preset.label} · Click to apply (right-click to overwrite)`
                  }
                  onClick={() => {
                    if (savingPresetSlot && isInkTool) {
                      onSavePenPreset(idx);
                      setSavingPresetSlot(false);
                      setSavedSlotNotice(idx);
                    } else {
                      onApplyPenPreset(idx);
                    }
                  }}
                  onContextMenu={(e) => {
                    if (!isInkTool) return;
                    e.preventDefault();
                    onSavePenPreset(idx);
                    setSavingPresetSlot(false);
                    setSavedSlotNotice(idx);
                  }}
                  className={`h-6.5 px-1.5 rounded-[8px] flex items-center gap-1 font-mono text-[11px] tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                    savingPresetSlot
                      ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 ring-1 ring-sky-500/60 hover:bg-sky-500/20'
                      : isSelected
                        ? 'bg-white dark:bg-white/[0.14] text-zinc-900 dark:text-white ring-1 ring-sky-500/75 shadow-sm font-semibold'
                        : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {isSavedJustNow ? (
                    <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                  ) : (
                    <span
                      className="w-2 h-2 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                      style={{ backgroundColor: preset.color }}
                    />
                  )}
                  <ToolIcon className="w-3 h-3 opacity-80 shrink-0" />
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
              className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                savingPresetSlot
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.07]'
              }`}
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Contextual Properties: Ink Tools */}
        {isInkTool && (
          <>
            <div className="hidden sm:block h-4 w-px bg-zinc-200 dark:bg-white/[0.09]" />
            <div className="flex items-center gap-1">
              {QUICK_COLORS.map((c) => {
                const selected = penColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    aria-label={`Color ${c.name}`}
                    title={c.name}
                    onClick={() => onChangeColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`w-3.5 h-3.5 rounded-full border transition-transform shrink-0 ${
                      selected
                        ? 'scale-115 ring-2 ring-sky-400 ring-offset-2 ring-offset-white dark:ring-offset-[#151922] border-zinc-400'
                        : 'border-zinc-400/50 dark:border-white/20 hover:scale-110'
                    }`}
                  />
                );
              })}

              <label
                title="Custom ink color"
                className="relative w-3.5 h-3.5 rounded-full border border-zinc-300 dark:border-white/25 overflow-hidden cursor-pointer flex items-center justify-center bg-gradient-to-tr from-rose-400 via-amber-300 to-cyan-400 shrink-0"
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

            <div className="hidden sm:block h-4 w-px bg-zinc-200 dark:bg-white/[0.09]" />

            {/* Nib Size Presets (0.6mm / 1.2mm / 2.4mm) + Fine Slider + Opacity + Shape Snap */}
            <div className="flex items-center gap-1.5">
              <div className="hidden sm:flex items-center gap-0.5 bg-zinc-100 dark:bg-white/[0.05] rounded-lg p-0.5 border border-zinc-200/70 dark:border-white/[0.06]">
                {sizePresets.map((preset, idx) => {
                  const active = Math.abs(penWidthMm - preset) < 0.12;
                  const dotPx = idx === 0 ? 3.5 : idx === 1 ? 5.5 : 8;
                  return (
                    <button
                      key={preset}
                      type="button"
                      data-testid={`preset-width-${preset}`}
                      aria-label={`Preset width ${preset}mm`}
                      title={`${preset}mm`}
                      onClick={() => onChangeWidthMm(preset)}
                      className={`h-6 px-1.5 rounded-md flex items-center gap-1 font-mono text-[11px] tabular-nums transition-colors ${
                        active
                          ? 'bg-white dark:bg-white/[0.14] text-zinc-900 dark:text-white shadow-sm font-semibold'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="hidden 2xl:block rounded-full shrink-0"
                        style={{
                          width: `${dotPx}px`,
                          height: `${dotPx}px`,
                          backgroundColor: active ? '#38bdf8' : 'currentColor',
                        }}
                      />
                      <span>{preset.toFixed(1)}</span>
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-300">
                <span
                  data-testid="active-width-readout"
                  className="font-mono text-[11px] tabular-nums w-10 text-right"
                >
                  {penWidthMm.toFixed(1)}mm
                </span>
                <input
                  type="range"
                  aria-label="Stroke width in millimeters"
                  min={minWidthMm}
                  max={maxWidthMm}
                  step={0.1}
                  value={penWidthMm}
                  onChange={(e) => onChangeWidthMm(parseFloat(e.target.value))}
                  className="w-11 sm:w-12 accent-sky-500 cursor-pointer"
                />
              </label>

              <label className="hidden xl:flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-300">
                <span className="font-mono text-[11px] tabular-nums w-8 text-right">
                  {Math.round((activeTool === 'highlighter' ? Math.min(penOpacity, 0.45) : penOpacity) * 100)}%
                </span>
                <input
                  type="range"
                  aria-label="Stroke opacity"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={penOpacity}
                  onChange={(e) => onChangeOpacity(parseFloat(e.target.value))}
                  className="w-9 accent-sky-500 cursor-pointer"
                />
              </label>

              <button
                type="button"
                aria-label="Toggle hold-to-snap shape recognition"
                title="Hold stylus still at stroke end to snap lines & shapes"
                onClick={onToggleShapeSnap}
                className={`flex items-center gap-1 px-1.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  shapeSnapEnabled
                    ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30'
                    : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
                }`}
              >
                <Shapes className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">Snap</span>
              </button>
            </div>
          </>
        )}

        {/* Contextual Properties: Eraser */}
        {activeTool === 'eraser' && (
          <>
            <div className="hidden sm:block h-4 w-px bg-zinc-200 dark:bg-white/[0.09]" />
            <div className="flex items-center gap-1.5">
              <div className="flex items-center bg-zinc-100 dark:bg-white/[0.05] rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeEraserMode('stroke')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    eraserMode === 'stroke'
                      ? 'bg-white dark:bg-white/[0.14] text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Stroke Eraser
                </button>
                <button
                  type="button"
                  onClick={() => onChangeEraserMode('precision')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    eraserMode === 'precision'
                      ? 'bg-white dark:bg-white/[0.14] text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Precision
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleEraserHighlighterOnly}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  eraserHighlighterOnly
                    ? 'bg-amber-400/20 text-amber-700 dark:text-amber-300 border border-amber-400/40'
                    : 'bg-zinc-100 dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Highlighter Only
              </button>

              <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 pl-1">
                <span className="font-mono text-[11px] tabular-nums w-9 text-right">{eraserSizePx}px</span>
                <input
                  type="range"
                  aria-label="Eraser radius"
                  min={6}
                  max={48}
                  step={2}
                  value={eraserSizePx}
                  onChange={(e) => onChangeEraserSizePx(parseInt(e.target.value, 10))}
                  className="w-16 accent-rose-500 cursor-pointer"
                />
              </label>
            </div>
          </>
        )}

        {/* Contextual Properties: Lasso Selection Actions */}
        {activeTool === 'lasso' && selection && (
          <>
            <div className="h-4 w-px bg-zinc-200 dark:bg-white/[0.09]" />
            <div className="flex items-center gap-1.5">
              {QUICK_COLORS.slice(0, 5).map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  aria-label={`Recolor selection to ${c.name}`}
                  onClick={() => onRecolorSelection(c.hex)}
                  style={{ backgroundColor: c.hex }}
                  className="w-4 h-4 rounded-full border border-zinc-400/50 hover:scale-110 transition-transform"
                />
              ))}
              <button
                type="button"
                onClick={onDuplicateSelection}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/[0.1] text-xs font-medium text-zinc-700 dark:text-zinc-200 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                onClick={onDeleteSelection}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs font-medium text-rose-500 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </>
        )}

        {/* Contextual Properties: Selected Image Quick Actions */}
        {selectedImageId && activeTool === 'pan' && (
          <>
            <div className="h-4 w-px bg-zinc-200 dark:bg-white/[0.09]" />
            <div className="flex items-center gap-1.5">
              <span className="hidden md:inline text-[11px] font-medium text-zinc-500 dark:text-zinc-400 px-1">
                Image selected
              </span>
              <button
                type="button"
                data-testid="finish-image-editing"
                onClick={onFinishImageEditing}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Write Ink (P)</span>
              </button>
              <button
                type="button"
                aria-label="Delete selected image"
                onClick={onDeleteSelectedImage}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs font-medium text-rose-500 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
});
