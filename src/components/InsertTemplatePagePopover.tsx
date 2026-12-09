import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Plus,
  X,
} from 'lucide-react';
import { NotePage, PageTemplate, PageTheme } from '../types/notebook';
import {
  NOTEBOOK_PRESETS,
  NotebookPreset,
  PageInsertPlacement,
} from '../utils/notebookPresets';
import { PAGE_TEMPLATE_META, getTemplateMeta } from '../utils/pageTemplates';
import { PageBackground } from './PageBackground';
import { TemplateMiniGlyph } from './PageStylePopover';

export interface TemplatePickerAnchor {
  rect: {
    top: number;
    left: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
  };
  targetPageId?: string;
  placementBias?: 'right-of-sidebar' | 'below-header' | 'cursor';
}

interface InsertTemplatePagePopoverProps {
  isOpen: boolean;
  anchor: TemplatePickerAnchor | null;
  onClose: () => void;
  targetPageNumber: number;
  totalPages: number;
  inheritedTheme: PageTheme;
  inheritedCustomColor?: string;
  defaultWidth: number;
  defaultHeight: number;
  onInsertTemplate: (
    template: PageTemplate,
    placement: PageInsertPlacement,
    themeOverride?: PageTheme
  ) => void;
  onInsertPresetSpread: (
    preset: NotebookPreset,
    placement: PageInsertPlacement,
    themeOverride?: PageTheme,
    pageIndex?: number
  ) => void;
}

const TONE_OPTIONS: Array<{
  id: 'match' | Exclude<PageTheme, 'custom'>;
  label: string;
  swatch?: string;
}> = [
  { id: 'match', label: 'Match Page' },
  { id: 'warm-paper', label: 'Warm', swatch: '#fbf6ec' },
  { id: 'pure-white', label: 'White', swatch: '#ffffff' },
  { id: 'dark-slate', label: 'Slate', swatch: '#131926' },
  { id: 'pitch-black', label: 'Pitch', swatch: '#07090d' },
];

export const InsertTemplatePagePopover: React.FC<InsertTemplatePagePopoverProps> = ({
  isOpen,
  anchor,
  onClose,
  targetPageNumber,
  totalPages,
  inheritedTheme,
  inheritedCustomColor,
  defaultWidth,
  defaultHeight,
  onInsertTemplate,
  onInsertPresetSpread,
}) => {
  const [placement, setPlacement] = useState<PageInsertPlacement>('after-current');
  const [activeTab, setActiveTab] = useState<'templates' | 'kits'>('templates');
  const [toneChoice, setToneChoice] = useState<'match' | Exclude<PageTheme, 'custom'>>('match');
  const [expandedKitId, setExpandedKitId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number; isMobile: boolean }>({
    left: 24,
    top: 80,
    isMobile: false,
  });

  useEffect(() => {
    if (!isOpen) return;
    setPlacement('after-current');
    setExpandedKitId(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  useLayoutEffect(() => {
    if (!isOpen || !anchor) return;
    const updatePosition = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (vw < 640) {
        setCoords({ left: 0, top: 0, isMobile: true });
        return;
      }

      const panelW = Math.min(476, vw - 24);
      const panelH = Math.min(580, vh - 24);
      const r = anchor.rect;
      let left = r.right + 10;
      let top = r.top - 320;

      if (anchor.placementBias === 'below-header') {
        left = r.right - panelW;
        top = r.bottom + 8;
      } else if (anchor.placementBias === 'cursor') {
        left = r.left + 8;
        top = r.top + 8;
      } else {
        // Right of sidebar split button: prefer opening cleanly upward-aligned with footer
        left = r.right + 10;
        top = r.bottom - panelH;
        if (left + panelW > vw - 12) {
          left = r.left - panelW - 10;
        }
      }

      left = Math.max(12, Math.min(vw - panelW - 12, left));
      top = Math.max(12, Math.min(vh - panelH - 12, top));
      setCoords({ left, top, isMobile: false });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [isOpen, anchor]);

  if (!isOpen || !anchor || typeof document === 'undefined') return null;

  const resolvedPreviewTheme: PageTheme =
    toneChoice === 'match' ? inheritedTheme : toneChoice;
  const resolvedPreviewCustom =
    toneChoice === 'match' && inheritedTheme === 'custom' ? inheritedCustomColor : undefined;
  const themeOverrideParam = toneChoice === 'match' ? undefined : toneChoice;

  const previewDims = {
    width: Math.max(360, defaultWidth || 816),
    height: Math.max(360, defaultHeight || 1056),
  };

  return createPortal(
    <div
      data-testid="insert-template-popover-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
          onClose();
        }
      }}
      className="fixed inset-0 z-[70] bg-black/35 sm:bg-black/20"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="insert-template-popover-title"
        data-testid="insert-template-popover"
        style={
          coords.isMobile
            ? undefined
            : {
                left: `${coords.left}px`,
                top: `${coords.top}px`,
                width: 'min(476px, calc(100vw - 24px))',
                maxHeight: 'min(580px, calc(100vh - 24px))',
              }
        }
        className={
          coords.isMobile
            ? 'studio-sheet-enter fixed inset-x-0 bottom-0 max-h-[85vh] flex flex-col rounded-t-3xl border-t border-[var(--studio-border)] bg-[var(--studio-popover-bg)] backdrop-blur-xl shadow-2xl overflow-hidden'
            : 'studio-sheet-enter fixed flex flex-col rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-popover-bg)] backdrop-blur-xl shadow-2xl overflow-hidden'
        }
      >
        {coords.isMobile && (
          <div className="pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1 rounded-full bg-zinc-300 dark:bg-zinc-600" />
          </div>
        )}

        {/* Header & Controls */}
        <div className="px-4 pt-3.5 pb-3 border-b border-[var(--studio-border)] bg-[var(--studio-panel)] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-[var(--studio-accent-text)] shrink-0" />
              <h3
                id="insert-template-popover-title"
                className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate"
              >
                Insert Template Page
              </h3>
            </div>
            <button
              type="button"
              data-testid="insert-template-close"
              aria-label="Close insert template menu"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/[0.08] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Placement Switch + Mode Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Insert position"
              className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)]"
            >
              <button
                type="button"
                data-testid="insert-placement-after"
                aria-pressed={placement === 'after-current'}
                onClick={() => setPlacement('after-current')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  placement === 'after-current'
                    ? 'bg-[var(--studio-card)] text-zinc-900 dark:text-white font-semibold shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                After Page {targetPageNumber}
              </button>
              <button
                type="button"
                data-testid="insert-placement-end"
                aria-pressed={placement === 'end'}
                onClick={() => setPlacement('end')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  placement === 'end'
                    ? 'bg-[var(--studio-card)] text-zinc-900 dark:text-white font-semibold shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                At End ({totalPages + 1})
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Insert content type"
              className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)]"
            >
              <button
                type="button"
                role="tab"
                data-testid="insert-tab-templates"
                aria-selected={activeTab === 'templates'}
                onClick={() => setActiveTab('templates')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  activeTab === 'templates'
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] font-semibold shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Templates ({PAGE_TEMPLATE_META.length})
              </button>
              <button
                type="button"
                role="tab"
                data-testid="insert-tab-kits"
                aria-selected={activeTab === 'kits'}
                onClick={() => setActiveTab('kits')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  activeTab === 'kits'
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] font-semibold shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Starter Kits ({NOTEBOOK_PRESETS.length})
              </button>
            </div>
          </div>

          {/* Paper Tone Override */}
          <div className="flex items-center gap-1.5 overflow-x-auto vellum-scroll pb-0.5">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0 pr-0.5">
              Paper:
            </span>
            {TONE_OPTIONS.map((tone) => {
              const active = toneChoice === tone.id;
              return (
                <button
                  key={tone.id}
                  type="button"
                  data-testid={`insert-tone-${tone.id}`}
                  aria-pressed={active}
                  onClick={() => setToneChoice(tone.id)}
                  className={`inline-flex items-center gap-1.5 min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent-ring)] text-[var(--studio-accent-text)] font-semibold'
                      : 'bg-transparent border-[var(--studio-border)] text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {tone.swatch && (
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-[3px] border border-black/25 dark:border-white/25 shrink-0"
                      style={{ backgroundColor: tone.swatch }}
                    />
                  )}
                  <span>{tone.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Picker Body */}
        <div className="flex-1 overflow-y-auto vellum-scroll p-4">
          {activeTab === 'templates' ? (
            <div
              role="tabpanel"
              aria-label="Single page templates"
              className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
            >
              {PAGE_TEMPLATE_META.map((tpl) => {
                const previewPage: NotePage = {
                  id: `insert-preview-${tpl.id}`,
                  width: previewDims.width,
                  height: previewDims.height,
                  template: tpl.id,
                  theme: resolvedPreviewTheme,
                  customBgColor: resolvedPreviewCustom,
                  lineSpacingPx: tpl.defaultSpacingPx,
                  marginLeftPx: tpl.defaultMarginPx,
                  strokes: [],
                  images: [],
                };
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    data-testid={`insert-tpl-${tpl.id}`}
                    onClick={() => {
                      onInsertTemplate(tpl.id, placement, themeOverrideParam);
                      onClose();
                    }}
                    className="group text-left rounded-xl p-2 bg-[var(--studio-card)] border border-[var(--studio-border)] hover:border-[var(--studio-accent-ring)] hover:bg-[var(--studio-elevated)] transition-colors flex flex-col gap-2"
                  >
                    <div className="relative w-full aspect-[4/5] rounded-lg overflow-hidden border border-black/10 dark:border-white/10 shadow-sm">
                      <PageBackground
                        page={previewPage}
                        zoom={1}
                        isThumbnail
                        idPrefix={`insert-tpl-bg-${tpl.id}`}
                      />
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0 px-0.5">
                      <TemplateMiniGlyph
                        template={tpl.id}
                        className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0"
                      />
                      <span className="text-xs font-medium text-zinc-800 dark:text-zinc-100 truncate">
                        {tpl.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              role="tabpanel"
              aria-label="Starter kit spreads"
              className="space-y-2.5"
            >
              {NOTEBOOK_PRESETS.map((preset) => {
                const isExpanded = expandedKitId === preset.id;
                const spreadSummary = preset.pages
                  .map((p) => getTemplateMeta(p.template).shortLabel)
                  .join(' · ');

                return (
                  <div
                    key={preset.id}
                    data-testid={`insert-kit-${preset.id}`}
                    className="rounded-xl bg-[var(--studio-card)] border border-[var(--studio-border)] p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {preset.title}
                        </div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums leading-snug">
                          {preset.pages.length} pages · {spreadSummary}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-testid={`expand-kit-${preset.id}`}
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? `Hide pages in ${preset.title}` : `Pick individual page from ${preset.title}`}
                          title="Pick individual spread page"
                          onClick={() =>
                            setExpandedKitId((prev) => (prev === preset.id ? null : preset.id))
                          }
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-600 dark:text-zinc-300 hover:opacity-90 transition-colors"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid={`insert-kit-all-${preset.id}`}
                          onClick={() => {
                            onInsertPresetSpread(preset, placement, themeOverrideParam);
                            onClose();
                          }}
                          className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Insert All ({preset.pages.length})</span>
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-2.5 border-t border-[var(--studio-border)] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {preset.pages.map((spec, idx) => {
                          const meta = getTemplateMeta(spec.template);
                          const specPreviewPage: NotePage = {
                            id: `insert-kit-spec-${preset.id}-${idx}`,
                            width: previewDims.width,
                            height: previewDims.height,
                            template: spec.template,
                            theme: resolvedPreviewTheme,
                            customBgColor: resolvedPreviewCustom,
                            lineSpacingPx: meta.defaultSpacingPx,
                            marginLeftPx: meta.defaultMarginPx,
                            strokes: [],
                            images: [],
                          };
                          return (
                            <button
                              key={`${preset.id}-spec-${idx}`}
                              type="button"
                              data-testid={`insert-kit-page-${preset.id}-${idx}`}
                              onClick={() => {
                                onInsertPresetSpread(preset, placement, themeOverrideParam, idx);
                                onClose();
                              }}
                              className="min-h-[44px] flex items-center gap-2.5 p-1.5 rounded-lg bg-[var(--studio-elevated)] hover:opacity-95 border border-[var(--studio-border)] hover:border-[var(--studio-accent-ring)] text-left transition-colors"
                            >
                              <div className="relative w-7 h-9 rounded overflow-hidden border border-black/15 dark:border-white/15 shrink-0">
                                <PageBackground
                                  page={specPreviewPage}
                                  zoom={1}
                                  isThumbnail
                                  idPrefix={`insert-kit-spec-bg-${preset.id}-${idx}`}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-medium text-zinc-800 dark:text-zinc-100 truncate">
                                  {spec.label}
                                </div>
                                <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                                  {meta.label}
                                </div>
                              </div>
                              <Plus className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0 mr-1" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
