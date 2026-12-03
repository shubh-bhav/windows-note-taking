import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FilePlus2,
  FileUp,
  Palette,
  Trash2,
} from 'lucide-react';
import { drawStrokeOnCanvas } from '../engine/inkEngine';
import { NotePage, PageTemplate, PageTheme } from '../types/notebook';
import { normalizeHexColor } from '../utils/pageColor';
import {
  PAGE_SIZE_PRESETS,
  PageOrientation,
  PageSizeId,
  detectPageSize,
  formatPageSizeSummary,
  getDimensionsForPreset,
} from '../utils/pageSizes';
import { PageBackground } from './PageBackground';
import { StudioSelect, StudioSelectOption } from './StudioSelect';

interface PageSidebarProps {
  isOpen: boolean;
  pages: NotePage[];
  activePageId: string;
  applyGlobally: boolean;
  isImportingPdf?: boolean;
  onToggleApplyGlobally: (val: boolean) => void;
  onSelectPage: (pageId: string) => void;
  onAddBlankPage: () => void;
  onAppendPdfFile: (file: File) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onMovePage: (pageId: string, dir: 'up' | 'down') => void;
  onChangeTemplate: (template: PageTemplate) => void;
  onChangeTheme: (theme: PageTheme, customColor?: string) => void;
  onChangePageSize: (width: number, height: number) => void;
}

const TEMPLATES: Array<{ id: PageTemplate; label: string }> = [
  { id: 'blank', label: 'Blank' },
  { id: 'ruled', label: 'Ruled' },
  { id: 'grid', label: 'Grid' },
  { id: 'dotted', label: 'Dots' },
  { id: 'cornell', label: 'Cornell' },
];

const THEMES: Array<{ id: Exclude<PageTheme, 'custom'>; label: string; swatch: string; lineHint: string }> = [
  { id: 'pitch-black', label: 'Pitch Black', swatch: '#07090d', lineHint: '#334155' },
  { id: 'dark-slate', label: 'Dark Slate', swatch: '#131926', lineHint: '#475569' },
  { id: 'warm-paper', label: 'Warm Paper', swatch: '#fbf6ec', lineHint: '#d6ccb8' },
  { id: 'pure-white', label: 'Pure White', swatch: '#ffffff', lineHint: '#cbd5e1' },
];

const CUSTOM_PAPER_PRESETS = [
  { hex: '#0f172a', label: 'Midnight Navy' },
  { hex: '#10261e', label: 'Chalkboard Green' },
  { hex: '#231a16', label: 'Espresso' },
  { hex: '#24142c', label: 'Deep Plum' },
  { hex: '#e8f1eb', label: 'Sage Mist' },
  { hex: '#eaf4fb', label: 'Ice Blue' },
  { hex: '#f3effb', label: 'Soft Lavender' },
  { hex: '#fef9e7', label: 'Butter Cream' },
];

const TemplateMiniGlyph: React.FC<{ template: PageTemplate }> = ({ template }) => {
  if (template === 'blank') {
    return (
      <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" aria-hidden="true">
        <rect x="3" y="2.5" width="12" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  if (template === 'ruled') {
    return (
      <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" aria-hidden="true">
        <line x1="3" y1="5" x2="15" y2="5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="3" y1="9" x2="15" y2="9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="3" y1="13" x2="15" y2="13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (template === 'grid') {
    return (
      <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" aria-hidden="true">
        <path d="M3 6.5h12M3 11.5h12M6.5 3v12M11.5 3v12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (template === 'dotted') {
    return (
      <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" aria-hidden="true">
        <circle cx="5" cy="5" r="1.1" fill="currentColor" />
        <circle cx="9" cy="5" r="1.1" fill="currentColor" />
        <circle cx="13" cy="5" r="1.1" fill="currentColor" />
        <circle cx="5" cy="9" r="1.1" fill="currentColor" />
        <circle cx="9" cy="9" r="1.1" fill="currentColor" />
        <circle cx="13" cy="9" r="1.1" fill="currentColor" />
        <circle cx="5" cy="13" r="1.1" fill="currentColor" />
        <circle cx="9" cy="13" r="1.1" fill="currentColor" />
        <circle cx="13" cy="13" r="1.1" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" aria-hidden="true">
      <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <line x1="2.5" y1="6" x2="15.5" y2="6" stroke="currentColor" strokeWidth="1.1" />
      <line x1="7" y1="6" x2="7" y2="12.5" stroke="currentColor" strokeWidth="1.1" />
      <line x1="2.5" y1="12.5" x2="15.5" y2="12.5" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  );
};

const SizeAspectGlyph: React.FC<{ ratio: number }> = ({ ratio }) => {
  const w = ratio >= 1 ? 12 : Math.max(6.5, Math.round(12 * ratio));
  const h = ratio >= 1 ? Math.max(6.5, Math.round(12 / ratio)) : 12;
  return (
    <svg viewBox="0 0 14 14" className="w-3.5 h-3.5" aria-hidden="true">
      <rect
        x={(14 - w) / 2}
        y={(14 - h) / 2}
        width={w}
        height={h}
        rx="1.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
    </svg>
  );
};

interface PageThumbnailCardProps {
  page: NotePage;
  index: number;
  totalPages: number;
  isActive: boolean;
  onSelectPage: (pageId: string) => void;
  onMovePage: (pageId: string, dir: 'up' | 'down') => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
}

const PageThumbnailCard: React.FC<PageThumbnailCardProps> = React.memo(
  ({
    page,
    index,
    totalPages,
    isActive,
    onSelectPage,
    onMovePage,
    onDuplicatePage,
    onDeletePage,
  }) => {
    const thumbW = 148;
    const thumbH = Math.round((page.height / page.width) * thumbW);
    const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const hasDrawnOnceRef = useRef(false);

    useEffect(() => {
      const canvas = thumbCanvasRef.current;
      if (!canvas) return;

      const drawThumbnail = () => {
        const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
        const pixelW = Math.max(1, Math.round(thumbW * dpr));
        const pixelH = Math.max(1, Math.round(thumbH * dpr));
        if (canvas.width !== pixelW) canvas.width = pixelW;
        if (canvas.height !== pixelH) canvas.height = pixelH;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, pixelW, pixelH);
        ctx.setTransform(pixelW / page.width, 0, 0, pixelH / page.height, 0, 0);

        for (const s of page.strokes) {
          drawStrokeOnCanvas(
            ctx,
            s,
            false,
            s.tool === 'highlighter' ? 0.35 : s.opacity
          );
        }
        ctx.globalAlpha = 1;
        hasDrawnOnceRef.current = true;
      };

      let timerId: number | null = null;
      let rafId: number | null = null;

      if (!hasDrawnOnceRef.current) {
        rafId = window.requestAnimationFrame(drawThumbnail);
      } else {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(drawThumbnail);
        }, 120);
      }

      return () => {
        if (timerId !== null) window.clearTimeout(timerId);
        if (rafId !== null) window.cancelAnimationFrame(rafId);
      };
    }, [page.strokes, page.width, page.height, thumbW, thumbH]);

    return (
      <div
        data-testid={`thumbnail-page-${index + 1}`}
        className={`group rounded-xl p-2 transition-colors border ${
          isActive
            ? 'bg-sky-500/10 border-sky-500/60'
            : 'bg-white/70 dark:bg-white/[0.02] border-zinc-200/80 dark:border-white/[0.06] hover:border-zinc-300 dark:hover:border-white/[0.14]'
        }`}
      >
        <button
          type="button"
          aria-label={`Go to page ${index + 1}`}
          onClick={() => onSelectPage(page.id)}
          className="w-full flex flex-col items-center focus:outline-none"
        >
          <div
            className="relative rounded-md overflow-hidden shadow-sm border border-zinc-300/60 dark:border-white/[0.1]"
            style={{ width: `${thumbW}px`, height: `${thumbH}px` }}
          >
            <PageBackground page={page} zoom={0.2} isThumbnail />
            {/* Mini Images */}
            {page.images.map((img) => (
              <img
                key={img.id}
                src={img.dataUrl}
                alt=""
                className="absolute pointer-events-none object-cover"
                style={{
                  left: `${(img.x / page.width) * 100}%`,
                  top: `${(img.y / page.height) * 100}%`,
                  width: `${(img.width / page.width) * 100}%`,
                  height: `${(img.height / page.height) * 100}%`,
                  transform: `rotate(${img.rotation}deg)`,
                }}
              />
            ))}
            {/* Mini Pasted Texts */}
            {(page.texts ?? []).map((txt) => (
              <div
                key={txt.id}
                className="absolute pointer-events-none overflow-hidden whitespace-pre-wrap leading-tight"
                style={{
                  left: `${(txt.x / page.width) * 100}%`,
                  top: `${(txt.y / page.height) * 100}%`,
                  width: `${(txt.width / page.width) * 100}%`,
                  color: txt.color,
                  fontSize: `${Math.max(3, txt.fontSize * 0.18)}px`,
                }}
              >
                {txt.content}
              </div>
            ))}
            {/* Mini Canvas Strokes */}
            <canvas
              ref={thumbCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
          </div>
        </button>

        <div className="mt-2 flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 min-w-0 text-xs font-medium text-zinc-600 dark:text-zinc-300 tabular-nums">
            <span>{String(index + 1).padStart(2, '0')}</span>
            {page.pdfRef && (
              <>
                <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-600">·</span>
                <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                  PDF
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              aria-label={`Move page ${index + 1} up`}
              disabled={index === 0}
              onClick={() => onMovePage(page.id, 'up')}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500 disabled:opacity-25"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Move page ${index + 1} down`}
              disabled={index === totalPages - 1}
              onClick={() => onMovePage(page.id, 'down')}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500 disabled:opacity-25"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Duplicate page ${index + 1}`}
              onClick={() => onDuplicatePage(page.id)}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Delete page ${index + 1}`}
              disabled={totalPages <= 1}
              onClick={() => onDeletePage(page.id)}
              className="p-1 rounded hover:bg-rose-500/20 text-zinc-500 hover:text-rose-500 disabled:opacity-25"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }
);

export const PageSidebar: React.FC<PageSidebarProps> = React.memo(({
  isOpen,
  pages,
  activePageId,
  applyGlobally,
  isImportingPdf,
  onToggleApplyGlobally,
  onSelectPage,
  onAddBlankPage,
  onAppendPdfFile,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
  onChangeTemplate,
  onChangeTheme,
  onChangePageSize,
}) => {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const currentCustomHex = normalizeHexColor(activePage?.customBgColor, '#1b2434');
  const [customPanelOpen, setCustomPanelOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(currentCustomHex);

  const detectedSize = activePage
    ? detectPageSize(activePage.width, activePage.height)
    : { presetId: 'letter' as const, orientation: 'portrait' as PageOrientation };

  const sizeOptions = useMemo<Array<StudioSelectOption<PageSizeId | 'custom'>>>(() => {
    const base: Array<StudioSelectOption<PageSizeId | 'custom'>> = PAGE_SIZE_PRESETS.map((p) => {
      const dims = getDimensionsForPreset(p.id);
      return {
        value: p.id,
        label: p.label,
        hint: p.dimensionHint,
        icon: <SizeAspectGlyph ratio={dims.width / dims.height} />,
      };
    });
    if (detectedSize.presetId === 'custom' && activePage) {
      base.push({
        value: 'custom',
        label: activePage.pdfRef ? 'PDF Original' : 'Custom Size',
        hint: `${Math.round(activePage.width)}×${Math.round(activePage.height)}`,
        icon: <SizeAspectGlyph ratio={activePage.width / activePage.height} />,
      });
    }
    return base;
  }, [detectedSize.presetId, activePage]);

  useEffect(() => {
    setHexDraft(currentCustomHex);
  }, [currentCustomHex]);

  if (!isOpen) return null;

  const isPdfLockedPage = Boolean(activePage?.pdfRef);
  const isSquarePage = Boolean(
    activePage && Math.abs(activePage.width - activePage.height) <= 2
  );

  const handleSelectSizePreset = (val: PageSizeId | 'custom') => {
    if (val === 'custom' || isPdfLockedPage) return;
    const dims = getDimensionsForPreset(val);
    onChangePageSize(dims.width, dims.height);
  };

  const handleSetOrientation = (nextOrientation: PageOrientation) => {
    if (!activePage || isPdfLockedPage || isSquarePage) return;
    if (detectedSize.orientation === nextOrientation) return;
    onChangePageSize(activePage.height, activePage.width);
  };

  return (
    <aside
      aria-label="Page Thumbnails & Templates"
      className="w-[252px] shrink-0 h-full flex flex-col border-r border-zinc-200/85 dark:border-white/[0.07] bg-[#f8f9fb] dark:bg-[#0e1117] z-20"
    >
      {/* Template & Paper Theme Controls */}
      <div className="p-3.5 border-b border-zinc-200/80 dark:border-white/[0.07] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200">
            Paper &amp; Template
          </h2>
          <button
            type="button"
            onClick={() => onToggleApplyGlobally(!applyGlobally)}
            className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              applyGlobally
                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30'
                : 'bg-zinc-200/70 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300'
            }`}
          >
            {applyGlobally ? 'All Pages' : 'This Page'}
          </button>
        </div>

        {/* Balanced 5-column Template Grid (zero orphan wrap) */}
        <div className="grid grid-cols-5 gap-1">
          {TEMPLATES.map((tpl) => {
            const active = activePage?.template === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                aria-label={`Template ${tpl.label}`}
                onClick={() => onChangeTemplate(tpl.id)}
                className={`py-1.5 px-1 rounded-lg flex flex-col items-center gap-1 text-[10px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-semibold shadow-sm'
                    : 'bg-zinc-200/60 dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/[0.1]'
                }`}
              >
                <TemplateMiniGlyph template={tpl.id} />
                <span>{tpl.label}</span>
              </button>
            );
          })}
        </div>

        {/* Paper Themes (4 quick presets + Custom any-color picker) */}
        <div className="grid grid-cols-5 gap-1">
          {THEMES.map((th) => {
            const active = activePage?.theme === th.id;
            return (
              <button
                key={th.id}
                type="button"
                aria-label={`Paper theme ${th.label}`}
                title={th.label}
                onClick={() => {
                  setCustomPanelOpen(false);
                  onChangeTheme(th.id);
                }}
                className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg border transition-colors ${
                  active
                    ? 'border-sky-500 bg-sky-500/10'
                    : 'border-zinc-200 dark:border-white/[0.08] hover:border-zinc-400 dark:hover:border-white/20'
                }`}
              >
                <span
                  className="w-6 h-3.5 rounded border border-zinc-400/30 flex items-center justify-center"
                  style={{ backgroundColor: th.swatch }}
                >
                  <span
                    className="w-3.5 h-px rounded-full"
                    style={{ backgroundColor: th.lineHint }}
                  />
                </span>
                <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-300 truncate max-w-full">
                  {th.label.split(' ')[0]}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            data-testid="paper-theme-custom"
            aria-label="Paper theme Custom Color"
            title="Choose any custom page color"
            onClick={() => {
              const nextOpen = activePage?.theme === 'custom' ? !customPanelOpen : true;
              setCustomPanelOpen(nextOpen);
              if (activePage?.theme !== 'custom') {
                onChangeTheme('custom', currentCustomHex);
              }
            }}
            className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg border transition-colors ${
              activePage?.theme === 'custom'
                ? 'border-sky-500 bg-sky-500/10'
                : 'border-zinc-200 dark:border-white/[0.08] hover:border-zinc-400 dark:hover:border-white/20'
            }`}
          >
            <span
              className="w-6 h-3.5 rounded border border-zinc-400/35 flex items-center justify-center"
              style={
                activePage?.theme === 'custom'
                  ? { backgroundColor: currentCustomHex }
                  : {
                      background:
                        'linear-gradient(135deg, #0ea5e9 0%, #8b5cf6 50%, #f59e0b 100%)',
                    }
              }
            >
              <Palette className="w-2.5 h-2.5 text-white drop-shadow" />
            </span>
            <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-300 truncate max-w-full">
              Color
            </span>
          </button>
        </div>

        {(customPanelOpen || activePage?.theme === 'custom') && (
          <div
            data-testid="custom-page-color-panel"
            className="p-2.5 rounded-xl bg-white dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] space-y-2"
          >
            <div className="flex items-center gap-2">
              <label
                title="Pick any page background color"
                className="relative w-7 h-7 rounded-lg border border-zinc-300 dark:border-white/20 overflow-hidden cursor-pointer shrink-0 shadow-sm"
                style={{ backgroundColor: currentCustomHex }}
              >
                <input
                  type="color"
                  data-testid="custom-page-color-input"
                  aria-label="Custom page background color picker"
                  value={currentCustomHex}
                  onChange={(e) => {
                    const hex = normalizeHexColor(e.target.value, currentCustomHex);
                    setHexDraft(hex);
                    onChangeTheme('custom', hex);
                  }}
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
              </label>

              <input
                type="text"
                aria-label="Custom page hex color"
                data-testid="custom-page-hex-input"
                value={hexDraft}
                maxLength={7}
                onChange={(e) => {
                  const val = e.target.value;
                  setHexDraft(val);
                  if (/^#?[0-9a-fA-F]{6}$/.test(val.trim())) {
                    onChangeTheme('custom', normalizeHexColor(val, currentCustomHex));
                  }
                }}
                onBlur={() => setHexDraft(currentCustomHex)}
                placeholder="#1b2434"
                className="flex-1 min-w-0 px-2 py-1 rounded-lg text-xs font-mono bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>

            <div className="grid grid-cols-8 gap-1">
              {CUSTOM_PAPER_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  title={preset.label}
                  aria-label={`Set custom paper color ${preset.label}`}
                  onClick={() => {
                    setHexDraft(preset.hex);
                    onChangeTheme('custom', preset.hex);
                  }}
                  style={{ backgroundColor: preset.hex }}
                  className={`w-full aspect-square rounded-md border transition-transform hover:scale-110 ${
                    activePage?.theme === 'custom' && currentCustomHex === preset.hex
                      ? 'ring-2 ring-sky-500 border-white'
                      : 'border-zinc-400/40'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Page Size & Orientation */}
        {activePage && (
          <div className="pt-2.5 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                Page Size
              </span>
              <span
                data-testid="sidebar-page-size-readout"
                title={formatPageSizeSummary(activePage.width, activePage.height)}
                className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500 whitespace-nowrap shrink-0"
              >
                {Math.round(activePage.width)} × {Math.round(activePage.height)} px
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <StudioSelect
                ariaLabel="Current page size"
                testId="sidebar-page-size-select"
                disabled={isPdfLockedPage}
                value={detectedSize.presetId}
                options={sizeOptions}
                onChange={handleSelectSizePreset}
              />

              <div
                role="group"
                aria-label="Page orientation"
                className="flex items-center gap-0.5 p-0.5 rounded-xl bg-zinc-200/70 dark:bg-[#171b24] border border-zinc-200/90 dark:border-white/[0.08] shrink-0"
              >
                <button
                  type="button"
                  data-testid="sidebar-orientation-portrait"
                  aria-label="Portrait orientation"
                  aria-pressed={!isSquarePage && detectedSize.orientation === 'portrait'}
                  disabled={isPdfLockedPage || isSquarePage}
                  onClick={() => handleSetOrientation('portrait')}
                  title="Portrait"
                  className={`p-1.5 rounded-lg transition-colors disabled:opacity-35 ${
                    !isSquarePage && detectedSize.orientation === 'portrait'
                      ? 'bg-white dark:bg-white/[0.14] text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <svg viewBox="0 0 14 14" className="w-3.5 h-3.5" aria-hidden="true">
                    <rect x="3.25" y="1.5" width="7.5" height="11" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.35" />
                  </svg>
                </button>
                <button
                  type="button"
                  data-testid="sidebar-orientation-landscape"
                  aria-label="Landscape orientation"
                  aria-pressed={!isSquarePage && detectedSize.orientation === 'landscape'}
                  disabled={isPdfLockedPage || isSquarePage}
                  onClick={() => handleSetOrientation('landscape')}
                  title="Landscape"
                  className={`p-1.5 rounded-lg transition-colors disabled:opacity-35 ${
                    !isSquarePage && detectedSize.orientation === 'landscape'
                      ? 'bg-white dark:bg-white/[0.14] text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <svg viewBox="0 0 14 14" className="w-3.5 h-3.5" aria-hidden="true">
                    <rect x="1.5" y="3.25" width="11" height="7.5" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.35" />
                  </svg>
                </button>
              </div>
            </div>

            {isPdfLockedPage && (
              <p className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                PDF page size matches the source document.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Pages Header */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-1.5 border-b border-zinc-200/80 dark:border-white/[0.07]">
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
          {pages.length} {pages.length === 1 ? 'Page' : 'Pages'}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="sidebar-add-pdf"
            aria-label="Add PDF pages"
            title="Append PDF pages to this notebook"
            disabled={isImportingPdf}
            onClick={() => pdfInputRef.current?.click()}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-zinc-200/70 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/[0.11] disabled:opacity-50 text-zinc-700 dark:text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <FileUp className="w-3.5 h-3.5 text-sky-500" />
            <span>PDF</span>
          </button>
          <input
            ref={pdfInputRef}
            data-testid="sidebar-pdf-input"
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onAppendPdfFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={onAddBlankPage}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Add Page</span>
          </button>
        </div>
      </div>

      {/* Scrollable Thumbnail List */}
      <div className="flex-1 overflow-y-auto vellum-scroll p-3 space-y-2.5">
        {pages.map((page, index) => (
          <PageThumbnailCard
            key={page.id}
            page={page}
            index={index}
            totalPages={pages.length}
            isActive={page.id === activePageId}
            onSelectPage={onSelectPage}
            onMovePage={onMovePage}
            onDuplicatePage={onDuplicatePage}
            onDeletePage={onDeletePage}
          />
        ))}
      </div>
    </aside>
  );
});
