import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Palette, RotateCcw } from 'lucide-react';
import { NotePage, PageTemplate, PageTheme } from '../types/notebook';
import { getPagePalette, normalizeHexColor } from '../utils/pageColor';
import {
  PAGE_SIZE_PRESETS,
  PageOrientation,
  PageSizeId,
  detectPageSize,
  formatPageSizeSummary,
  getDimensionsForPreset,
} from '../utils/pageSizes';
import {
  PAGE_TEMPLATE_META,
  getTemplateMeta,
  resolvePageMarginPx,
  resolvePageSpacingPx,
} from '../utils/pageTemplates';
import { StudioSelect, StudioSelectOption } from './StudioSelect';

interface PageStylePopoverProps {
  activePage?: NotePage;
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  applyGlobally: boolean;
  onToggleApplyGlobally: (val: boolean) => void;
  onChangeTemplate: (template: PageTemplate) => void;
  onChangeTheme: (theme: PageTheme, customColor?: string) => void;
  onChangeLineSpacing: (spacingPx: number | undefined) => void;
  onChangeMarginLeft: (marginPx: number | undefined) => void;
  onChangePageSize: (width: number, height: number) => void;
}

const THEMES: Array<{
  id: Exclude<PageTheme, 'custom'>;
  label: string;
  shortLabel: string;
  swatch: string;
  lineHint: string;
}> = [
  { id: 'pitch-black', label: 'Pitch Black', shortLabel: 'Pitch', swatch: '#07090d', lineHint: '#334155' },
  { id: 'dark-slate', label: 'Dark Slate', shortLabel: 'Slate', swatch: '#131926', lineHint: '#475569' },
  { id: 'warm-paper', label: 'Warm Paper', shortLabel: 'Warm', swatch: '#fbf6ec', lineHint: '#d6ccb8' },
  { id: 'pure-white', label: 'Pure White', shortLabel: 'White', swatch: '#ffffff', lineHint: '#cbd5e1' },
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

export const TemplateMiniGlyph: React.FC<{ template: PageTemplate; className?: string }> = ({
  template,
  className = 'w-3.5 h-3.5',
}) => {
  if (template === 'blank') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="3" y="2.5" width="12" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  if (template === 'ruled') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <line x1="3" y1="5" x2="15" y2="5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="3" y1="9" x2="15" y2="9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="3" y1="13" x2="15" y2="13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (template === 'grid') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <path d="M3 6.5h12M3 11.5h12M6.5 3v12M11.5 3v12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (template === 'dotted') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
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
  if (template === 'planner') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <line x1="2.5" y1="5.5" x2="15.5" y2="5.5" stroke="currentColor" strokeWidth="1.1" />
        <line x1="9.5" y1="5.5" x2="9.5" y2="15.5" stroke="currentColor" strokeWidth="1.1" />
        <line x1="9.5" y1="10.2" x2="15.5" y2="10.2" stroke="currentColor" strokeWidth="1" />
      </svg>
    );
  }
  if (template === 'weekly') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <line x1="2.5" y1="5.5" x2="15.5" y2="5.5" stroke="currentColor" strokeWidth="1" />
        <line x1="9" y1="5.5" x2="9" y2="15.5" stroke="currentColor" strokeWidth="1" />
        <line x1="2.5" y1="8.8" x2="15.5" y2="8.8" stroke="currentColor" strokeWidth="0.85" />
        <line x1="2.5" y1="12.2" x2="15.5" y2="12.2" stroke="currentColor" strokeWidth="0.85" />
      </svg>
    );
  }
  if (template === 'journal') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <rect x="4" y="4.5" width="4.4" height="3.5" rx="0.7" fill="none" stroke="currentColor" strokeWidth="0.95" />
        <rect x="9.6" y="4.5" width="4.4" height="3.5" rx="0.7" fill="none" stroke="currentColor" strokeWidth="0.95" />
        <line x1="4" y1="10.5" x2="14" y2="10.5" stroke="currentColor" strokeWidth="1" />
        <line x1="4" y1="13" x2="14" y2="13" stroke="currentColor" strokeWidth="1" />
      </svg>
    );
  }
  if (template === 'journal-planner') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <line x1="2.5" y1="6" x2="15.5" y2="6" stroke="currentColor" strokeWidth="1" />
        <line x1="9" y1="6" x2="9" y2="15.5" stroke="currentColor" strokeWidth="1" />
        <line x1="4" y1="8.8" x2="7.5" y2="8.8" stroke="currentColor" strokeWidth="0.9" />
        <line x1="4" y1="11.6" x2="7.5" y2="11.6" stroke="currentColor" strokeWidth="0.9" />
        <rect x="10.4" y="7.8" width="1.8" height="1.8" rx="0.4" fill="none" stroke="currentColor" strokeWidth="0.9" />
        <rect x="10.4" y="11" width="1.8" height="1.8" rx="0.4" fill="none" stroke="currentColor" strokeWidth="0.9" />
      </svg>
    );
  }
  if (template === 'diary') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <line x1="5.2" y1="2.5" x2="5.2" y2="15.5" stroke="currentColor" strokeWidth="0.9" />
        <line x1="2.5" y1="5.6" x2="15.5" y2="5.6" stroke="currentColor" strokeWidth="1" />
        <line x1="6.4" y1="8.4" x2="14" y2="8.4" stroke="currentColor" strokeWidth="0.9" />
        <line x1="6.4" y1="11.1" x2="14" y2="11.1" stroke="currentColor" strokeWidth="0.9" />
        <line x1="6.4" y1="13.8" x2="14" y2="13.8" stroke="currentColor" strokeWidth="0.9" />
      </svg>
    );
  }
  if (template === 'mindfulness') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="9" cy="6.2" r="2.1" fill="none" stroke="currentColor" strokeWidth="1" />
        <rect x="4" y="9.8" width="10" height="4" rx="0.8" fill="none" stroke="currentColor" strokeWidth="0.95" />
      </svg>
    );
  }
  if (template === 'habit') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="3" width="13" height="12" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M6.5 3v12M9.5 3v12M12.5 3v12M2.5 7h13M2.5 11h13" stroke="currentColor" strokeWidth="0.8" />
      </svg>
    );
  }
  if (template === 'meeting') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <line x1="4" y1="5.3" x2="14" y2="5.3" stroke="currentColor" strokeWidth="1" />
        <line x1="4" y1="8.2" x2="14" y2="8.2" stroke="currentColor" strokeWidth="0.9" />
        <rect x="4" y="10.5" width="2.2" height="2.2" rx="0.4" fill="none" stroke="currentColor" strokeWidth="0.95" />
        <line x1="7.5" y1="11.6" x2="14" y2="11.6" stroke="currentColor" strokeWidth="0.95" />
      </svg>
    );
  }
  if (template === 'engineering') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="13" height="13" rx="1" fill="none" stroke="currentColor" strokeWidth="1.25" />
        <line x1="2.5" y1="5.5" x2="15.5" y2="5.5" stroke="currentColor" strokeWidth="1.1" />
        <path d="M5.5 5.5v10M9 5.5v10M12.5 5.5v10M2.5 9h13M2.5 12.5h13" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.85" />
      </svg>
    );
  }
  if (template === 'study') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <line x1="2.5" y1="5.5" x2="15.5" y2="5.5" stroke="currentColor" strokeWidth="1.1" />
        <line x1="8" y1="5.5" x2="8" y2="12.5" stroke="currentColor" strokeWidth="1.1" />
        <line x1="2.5" y1="12.5" x2="15.5" y2="12.5" stroke="currentColor" strokeWidth="1.1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 18 18" className={className} aria-hidden="true">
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

export const PageStylePopover: React.FC<PageStylePopoverProps> = ({
  activePage,
  isOpen,
  onToggleOpen,
  onClose,
  applyGlobally,
  onToggleApplyGlobally,
  onChangeTemplate,
  onChangeTheme,
  onChangeLineSpacing,
  onChangeMarginLeft,
  onChangePageSize,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const currentCustomHex = normalizeHexColor(activePage?.customBgColor, '#1b2434');
  const [customPanelOpen, setCustomPanelOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(currentCustomHex);

  useEffect(() => {
    setHexDraft(currentCustomHex);
  }, [currentCustomHex]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [isOpen, onClose]);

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

  const isPdfLockedPage = Boolean(activePage?.pdfRef);
  const isSquarePage = Boolean(
    activePage && Math.abs(activePage.width - activePage.height) <= 2
  );
  const activeTemplateMeta = getTemplateMeta(activePage?.template ?? 'blank');
  const paperPalette = activePage
    ? getPagePalette(activePage.theme, activePage.customBgColor)
    : null;
  const resolvedSpacingPx = activePage ? resolvePageSpacingPx(activePage) : 28;
  const resolvedMarginPx = activePage ? resolvePageMarginPx(activePage) : 0;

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
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        data-testid="page-style-trigger"
        aria-label="Page style, paper color, and size"
        aria-expanded={isOpen}
        title="Page Style & Templates"
        onClick={onToggleOpen}
        className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 border ${
          isOpen
            ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
            : 'bg-[var(--studio-elevated)] hover:opacity-90 text-zinc-700 dark:text-zinc-200 border-[var(--studio-border)]'
        }`}
      >
        <TemplateMiniGlyph template={activePage?.template ?? 'blank'} className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
        <span className="hidden xl:inline">{activeTemplateMeta.shortLabel}</span>
        {paperPalette && !isPdfLockedPage && (
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-[3px] border border-black/25 dark:border-white/25 shrink-0"
            style={{ backgroundColor: paperPalette.bg }}
          />
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Page Style Settings"
          data-testid="page-style-popover"
          className="studio-sheet-enter absolute left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-0 top-full mt-2 w-[348px] sm:w-[376px] max-w-[calc(100vw-16px)] max-h-[calc(100vh-72px)] overflow-y-auto vellum-scroll rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.45)] p-3.5 space-y-3 z-50"
        >
          {/* Header Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Page Style
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {isPdfLockedPage ? 'PDF Annotation Page' : activeTemplateMeta.label}
                {activePage ? ` · ${Math.round(activePage.width)}×${Math.round(activePage.height)}` : ''}
              </p>
            </div>

            <button
              type="button"
              data-testid="page-style-scope-toggle"
              onClick={() => onToggleApplyGlobally(!applyGlobally)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors active:scale-[0.97] whitespace-nowrap shrink-0 border ${
                applyGlobally
                  ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
                  : 'bg-[var(--studio-elevated)] text-zinc-600 dark:text-zinc-300 border-[var(--studio-border)]'
              }`}
            >
              {applyGlobally ? 'All Pages' : 'This Page'}
            </button>
          </div>

          {/* 8 Templates Grid */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Template
            </span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)]">
              {PAGE_TEMPLATE_META.map((tpl) => {
                const active = activePage?.template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    data-testid={`page-template-${tpl.id}`}
                    aria-label={`Template ${tpl.label}`}
                    aria-pressed={active}
                    onClick={() => onChangeTemplate(tpl.id)}
                    className={`py-1.5 px-1 rounded-[10px] flex flex-col items-center gap-0.5 text-[10px] font-medium transition-all duration-150 active:scale-[0.96] whitespace-nowrap ${
                      active
                        ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] font-semibold shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <TemplateMiniGlyph template={tpl.id} />
                    <span>{tpl.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Paper Color Swatches */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Paper Tone
            </span>
            <div className="grid grid-cols-5 gap-1">
              {THEMES.map((th) => {
                const active = activePage?.theme === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    data-testid={`paper-theme-${th.id}`}
                    aria-label={`Paper theme ${th.label}`}
                    title={th.label}
                    onClick={() => {
                      setCustomPanelOpen(false);
                      onChangeTheme(th.id);
                    }}
                    className="flex flex-col items-center gap-1 py-0.5 group focus:outline-none active:scale-[0.96] transition-transform"
                  >
                    <span
                      className={`w-9 h-5.5 rounded-md border flex items-center justify-center transition-all ${
                        active
                          ? 'ring-2 ring-[var(--studio-accent)] ring-offset-1 ring-offset-[var(--studio-popover-bg)] border-[var(--studio-accent)]'
                          : 'border-zinc-300 dark:border-white/20 group-hover:scale-105'
                      }`}
                      style={{ backgroundColor: th.swatch }}
                    >
                      <span
                        className="w-4 h-px rounded-full"
                        style={{ backgroundColor: th.lineHint }}
                      />
                    </span>
                    <span
                      className={`text-[10px] truncate max-w-full ${
                        active
                          ? 'font-semibold text-[var(--studio-accent-text)]'
                          : 'font-medium text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {th.shortLabel}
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
                className="flex flex-col items-center gap-1 py-0.5 group focus:outline-none active:scale-[0.96] transition-transform"
              >
                <span
                  className={`w-9 h-5.5 rounded-md border flex items-center justify-center transition-all ${
                    activePage?.theme === 'custom'
                      ? 'ring-2 ring-[var(--studio-accent)] ring-offset-1 ring-offset-[var(--studio-popover-bg)] border-[var(--studio-accent)]'
                      : 'border-zinc-300 dark:border-white/20 group-hover:scale-105'
                  }`}
                  style={
                    activePage?.theme === 'custom'
                      ? { backgroundColor: currentCustomHex }
                      : {
                          background:
                            'linear-gradient(135deg, #0ea5e9 0%, #8b5cf6 50%, #f59e0b 100%)',
                        }
                  }
                >
                  <Palette className="w-3 h-3 text-white drop-shadow" />
                </span>
                <span
                  className={`text-[10px] truncate max-w-full ${
                    activePage?.theme === 'custom'
                      ? 'font-semibold text-[var(--studio-accent-text)]'
                      : 'font-medium text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Color
                </span>
              </button>
            </div>

            {(customPanelOpen || activePage?.theme === 'custom') && (
              <div
                data-testid="custom-page-color-panel"
                className="p-2.5 rounded-xl bg-[var(--studio-card)] border border-[var(--studio-border)] space-y-2"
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
                    className="flex-1 min-w-0 px-2 py-1 rounded-lg text-xs font-mono bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-[var(--studio-accent-ring)]"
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
                          ? 'ring-2 ring-[var(--studio-accent)] border-white'
                          : 'border-zinc-400/40'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Line Spacing & Margin Controls */}
          {activePage &&
            !isPdfLockedPage &&
            (activeTemplateMeta.supportsSpacing || activeTemplateMeta.supportsMargin) && (
              <div className="pt-2 border-t border-[var(--studio-border)] space-y-2.5">
                {activeTemplateMeta.supportsSpacing && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="page-spacing-range"
                        className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400"
                      >
                        {activePage.template === 'grid' || activePage.template === 'engineering'
                          ? 'Grid Pitch'
                          : activePage.template === 'dotted'
                            ? 'Dot Spacing'
                            : 'Line Spacing'}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span
                          data-testid="page-spacing-readout"
                          className="text-[11px] font-mono tabular-nums text-zinc-600 dark:text-zinc-300"
                        >
                          {resolvedSpacingPx} px
                        </span>
                        {activePage.lineSpacingPx !== undefined && (
                          <button
                            type="button"
                            title="Reset to template default"
                            aria-label="Reset line spacing"
                            onClick={() => onChangeLineSpacing(undefined)}
                            className="p-0.5 rounded text-zinc-400 hover:text-[var(--studio-accent-text)] transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      id="page-spacing-range"
                      data-testid="page-spacing-slider"
                      type="range"
                      min={16}
                      max={52}
                      step={2}
                      value={resolvedSpacingPx}
                      onChange={(e) => onChangeLineSpacing(Number(e.target.value))}
                      className="w-full h-1.5 rounded-full accent-[var(--studio-accent)] cursor-pointer bg-[var(--studio-elevated)]"
                    />
                  </div>
                )}

                {activeTemplateMeta.supportsMargin && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="page-margin-range"
                        className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400"
                      >
                        Left Margin Guide
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span
                          data-testid="page-margin-readout"
                          className="text-[11px] font-mono tabular-nums text-zinc-600 dark:text-zinc-300"
                        >
                          {resolvedMarginPx === 0 ? 'Off' : `${resolvedMarginPx} px`}
                        </span>
                        {activePage.marginLeftPx !== undefined && (
                          <button
                            type="button"
                            title="Reset margin guide"
                            aria-label="Reset margin guide"
                            onClick={() => onChangeMarginLeft(undefined)}
                            className="p-0.5 rounded text-zinc-400 hover:text-[var(--studio-accent-text)] transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      id="page-margin-range"
                      data-testid="page-margin-slider"
                      type="range"
                      min={0}
                      max={140}
                      step={4}
                      value={resolvedMarginPx}
                      onChange={(e) => onChangeMarginLeft(Number(e.target.value))}
                      className="w-full h-1.5 rounded-full accent-[var(--studio-accent)] cursor-pointer bg-[var(--studio-elevated)]"
                    />
                  </div>
                )}
              </div>
            )}

          {/* Page Size & Orientation */}
          {activePage && (
            <div className="pt-2 border-t border-[var(--studio-border)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                  Page Size
                </span>
                <span
                  data-testid="page-size-readout"
                  title={formatPageSizeSummary(activePage.width, activePage.height)}
                  className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500 whitespace-nowrap shrink-0"
                >
                  {Math.round(activePage.width)} × {Math.round(activePage.height)} px
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <StudioSelect
                  ariaLabel="Current page size"
                  testId="page-size-select"
                  disabled={isPdfLockedPage}
                  value={detectedSize.presetId}
                  options={sizeOptions}
                  onChange={handleSelectSizePreset}
                />

                <div
                  role="group"
                  aria-label="Page orientation"
                  className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] shrink-0"
                >
                  <button
                    type="button"
                    data-testid="page-orientation-portrait"
                    aria-label="Portrait orientation"
                    aria-pressed={!isSquarePage && detectedSize.orientation === 'portrait'}
                    disabled={isPdfLockedPage || isSquarePage}
                    onClick={() => handleSetOrientation('portrait')}
                    title="Portrait"
                    className={`p-1.5 rounded-lg transition-colors disabled:opacity-35 ${
                      !isSquarePage && detectedSize.orientation === 'portrait'
                        ? 'bg-[var(--studio-card)] text-zinc-900 dark:text-white shadow-sm'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    <svg viewBox="0 0 14 14" className="w-3.5 h-3.5" aria-hidden="true">
                      <rect x="3.25" y="1.5" width="7.5" height="11" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.35" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    data-testid="page-orientation-landscape"
                    aria-label="Landscape orientation"
                    aria-pressed={!isSquarePage && detectedSize.orientation === 'landscape'}
                    disabled={isPdfLockedPage || isSquarePage}
                    onClick={() => handleSetOrientation('landscape')}
                    title="Landscape"
                    className={`p-1.5 rounded-lg transition-colors disabled:opacity-35 ${
                      !isSquarePage && detectedSize.orientation === 'landscape'
                        ? 'bg-[var(--studio-card)] text-zinc-900 dark:text-white shadow-sm'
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
      )}
    </div>
  );
};
