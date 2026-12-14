import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lasso, Search, Sparkles, Sticker, Trash2, X } from 'lucide-react';
import {
  BUILT_IN_STAMPS,
  BuiltInStamp,
  CustomSticker,
  StickerCategory,
  buildSvgPreviewDataUrl,
  filterBuiltInStamps,
  filterCustomStickers,
} from '../utils/stickers';

interface StickerTrayPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  customStickers: CustomSticker[];
  onInsertStamp: (stamp: BuiltInStamp) => void;
  onInsertCustomSticker: (sticker: CustomSticker) => void;
  onDeleteCustomSticker: (id: string) => void;
  hasLassoSelection?: boolean;
  onSaveSelectionAsSticker?: () => void;
}

const CATEGORIES: { id: StickerCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'custom', label: 'My Stickers' },
  { id: 'study', label: 'Study' },
  { id: 'planner', label: 'Planner' },
  { id: 'diagrams', label: 'Diagrams' },
];

export const StickerTrayPopover: React.FC<StickerTrayPopoverProps> = React.memo(
  ({
    isOpen,
    onClose,
    customStickers,
    onInsertStamp,
    onInsertCustomSticker,
    onDeleteCustomSticker,
    hasLassoSelection = false,
    onSaveSelectionAsSticker,
  }) => {
    const [category, setCategory] = useState<StickerCategory>('all');
    const [query, setQuery] = useState('');
    const searchInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
      if (!isOpen) return;
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }, [isOpen]);

    useEffect(() => {
      if (!isOpen) return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    const visibleCustom = useMemo(
      () => filterCustomStickers(customStickers, category, query),
      [customStickers, category, query]
    );
    const visibleBuiltIn = useMemo(
      () => filterBuiltInStamps(BUILT_IN_STAMPS, category, query),
      [category, query]
    );

    if (!isOpen) return null;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sticker and Stamp Library"
        data-testid="sticker-tray-modal"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      >
        <div className="studio-sheet-enter w-full max-w-xl max-h-[82vh] flex flex-col rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-[var(--studio-border)]">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-xl bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] flex items-center justify-center shrink-0">
                <Sticker className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  Stickers &amp; Stamps
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  Click any stamp to place onto page · {customStickers.length} saved
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {hasLassoSelection && onSaveSelectionAsSticker && (
                <button
                  type="button"
                  data-testid="sticker-tray-save-selection"
                  onClick={() => {
                    onSaveSelectionAsSticker();
                    setCategory('custom');
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Save Lasso Selection</span>
                </button>
              )}
              <button
                type="button"
                aria-label="Close sticker tray"
                onClick={onClose}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/[0.08] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search + Category Tabs */}
          <div className="px-4 py-2.5 space-y-2 border-b border-[var(--studio-border)] bg-black/[0.015] dark:bg-white/[0.02]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search stamps & custom stickers..."
                className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-xs text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-[var(--studio-accent-ring)]"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear sticker search"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto vellum-scroll pb-0.5">
              {CATEGORIES.map((tab) => {
                const active = category === tab.id;
                const count =
                  tab.id === 'custom'
                    ? customStickers.length
                    : tab.id === 'all'
                      ? customStickers.length + BUILT_IN_STAMPS.length
                      : BUILT_IN_STAMPS.filter((s) => s.category === tab.id).length;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`sticker-tab-${tab.id}`}
                    onClick={() => setCategory(tab.id)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {tab.label} · {count}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Grids */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5 vellum-scroll">
            {/* My Custom Stickers */}
            {(category === 'all' || category === 'custom') && (
              <section aria-label="My Saved Stickers" className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    My Saved Stickers
                  </h3>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                    {visibleCustom.length} / 48
                  </span>
                </div>

                {visibleCustom.length === 0 ? (
                  <div className="flex items-center gap-3 p-3.5 rounded-xl border border-dashed border-[var(--studio-border)] bg-black/[0.02] dark:bg-white/[0.02] text-xs text-zinc-500 dark:text-zinc-400">
                    <Lasso className="w-4 h-4 text-[var(--studio-accent-text)] shrink-0" />
                    <span>
                      {query
                        ? 'No saved stickers match your search.'
                        : 'Select any handwriting, diagram, or sketch with Lasso (L) and press "Save Sticker" to reuse it anytime.'}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {visibleCustom.map((stk) => (
                      <div
                        key={stk.id}
                        data-testid={`custom-sticker-card-${stk.id}`}
                        className="group relative rounded-xl border border-[var(--studio-border)] bg-zinc-200/50 dark:bg-zinc-900/75 hover:border-[var(--studio-accent-ring)] transition-all overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onInsertCustomSticker(stk);
                            onClose();
                          }}
                          title={`Insert ${stk.label}`}
                          className="w-full p-2.5 flex flex-col items-center gap-1.5 text-left"
                        >
                          <div className="w-full h-16 flex items-center justify-center overflow-hidden">
                            <img
                              src={stk.dataUrl}
                              alt={stk.label}
                              className="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <span className="w-full text-[11px] font-medium text-zinc-700 dark:text-zinc-200 truncate text-center">
                            {stk.label}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete sticker ${stk.label}`}
                          data-testid={`delete-custom-sticker-${stk.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCustomSticker(stk.id);
                          }}
                          className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/55 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-rose-600 transition-all"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Built-in Vector Stamps */}
            {visibleBuiltIn.length > 0 && (
              <section aria-label="Studio Stamps" className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Studio Stamps
                  </h3>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                    {visibleBuiltIn.length} stamps
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {visibleBuiltIn.map((stamp) => (
                    <button
                      key={stamp.id}
                      type="button"
                      data-testid={`builtin-stamp-card-${stamp.id}`}
                      onClick={() => {
                        onInsertStamp(stamp);
                        onClose();
                      }}
                      className="group rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] hover:border-[var(--studio-accent-ring)] p-2.5 flex flex-col items-center gap-2 transition-all active:scale-[0.98]"
                    >
                      <div className="w-full h-14 flex items-center justify-center overflow-hidden">
                        <img
                          src={buildSvgPreviewDataUrl(stamp.svg)}
                          alt={stamp.label}
                          className="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="w-full flex items-center justify-between gap-1 text-[11px]">
                        <span className="font-medium text-zinc-800 dark:text-zinc-100 truncate">
                          {stamp.label}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-zinc-400 shrink-0">
                          {stamp.category}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {visibleCustom.length === 0 && visibleBuiltIn.length === 0 && (
              <div className="py-10 text-center text-xs text-zinc-400">
                No stamps found matching "{query}".
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
