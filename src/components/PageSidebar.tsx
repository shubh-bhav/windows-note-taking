import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  ChevronDown,
  Copy,
  FilePlus2,
  FileUp,
  LayoutGrid,
  LayoutList,
  Palette,
  Pencil,
  Trash2,
} from 'lucide-react';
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
import { SidebarViewMode } from '../utils/thumbnailCache';
import { PageThumbnailPreview } from './PageThumbnailPreview';
import { StudioSelect, StudioSelectOption } from './StudioSelect';

interface PageSidebarProps {
  isOpen: boolean;
  pages: NotePage[];
  activePageId: string;
  applyGlobally: boolean;
  isImportingPdf?: boolean;
  viewMode: SidebarViewMode;
  onChangeViewMode: (mode: SidebarViewMode) => void;
  onOpenGridOverview: () => void;
  onRenamePage: (pageId: string, label: string) => void;
  onToggleBookmark: (pageId: string) => void;
  onToggleApplyGlobally: (val: boolean) => void;
  onSelectPage: (pageId: string) => void;
  onAddBlankPage: () => void;
  onAppendPdfFile: (file: File) => void;
  onTriggerAddPdf?: (fallbackClick: () => void) => void;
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
  isVisible: boolean;
  onSelectPage: (pageId: string) => void;
  onRenamePage: (pageId: string, label: string) => void;
  onToggleBookmark: (pageId: string) => void;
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
    isVisible,
    onSelectPage,
    onRenamePage,
    onToggleBookmark,
    onMovePage,
    onDuplicatePage,
    onDeletePage,
  }) => {
    const thumbW = 156;
    const thumbH = Math.round((page.height / page.width) * thumbW);
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [titleDraft, setTitleDraft] = useState(page.label ?? '');
    const titleInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
      if (!isEditingTitle) {
        setTitleDraft(page.label ?? '');
      }
    }, [page.label, isEditingTitle]);

    useEffect(() => {
      if (isEditingTitle) {
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
      }
    }, [isEditingTitle]);

    const commitTitle = () => {
      const trimmed = titleDraft.trim();
      if (trimmed !== (page.label ?? '')) {
        onRenamePage(page.id, trimmed);
      }
      setIsEditingTitle(false);
    };

    return (
      <div
        data-testid={`thumbnail-page-${index + 1}`}
        data-thumb-page-id={page.id}
        className={`group rounded-xl p-2 transition-colors ${
          isActive
            ? 'bg-[var(--studio-accent-soft)] ring-1 ring-[var(--studio-accent-ring)]'
            : 'hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.04]'
        }`}
      >
        <button
          type="button"
          aria-label={`Go to page ${index + 1}`}
          onClick={() => onSelectPage(page.id)}
          className="w-full flex flex-col items-center focus:outline-none"
        >
          <div
            className={`relative rounded-lg overflow-hidden transition-shadow ${
              isActive
                ? 'shadow-md ring-1 ring-[var(--studio-accent-ring)]'
                : 'shadow-sm ring-1 ring-black/10 dark:ring-white/[0.1]'
            }`}
            style={{ width: `${thumbW}px`, height: `${thumbH}px` }}
          >
            <PageThumbnailPreview
              page={page}
              widthPx={thumbW}
              heightPx={thumbH}
              isVisible={isVisible}
              idPrefix="sidebar"
            />
          </div>
        </button>

        {/* Editable Page Title */}
        <div className="mt-1.5 px-1">
          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              data-testid={`sidebar-page-title-input-${index + 1}`}
              aria-label={`Page ${index + 1} title`}
              value={titleDraft}
              maxLength={80}
              placeholder={`Page ${index + 1} title...`}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitTitle();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setTitleDraft(page.label ?? '');
                  setIsEditingTitle(false);
                }
              }}
              className="w-full px-1.5 py-0.5 rounded text-xs bg-[var(--studio-card)] border border-[var(--studio-accent)] text-zinc-900 dark:text-zinc-100 focus:outline-none"
            />
          ) : (
            <div className="flex items-center justify-between gap-1 min-w-0">
              <button
                type="button"
                data-testid={`sidebar-page-title-${index + 1}`}
                onClick={() => setIsEditingTitle(true)}
                title={page.label ? `${page.label} (click to rename)` : 'Add page title'}
                className={`text-left text-xs truncate flex-1 min-w-0 rounded px-1 py-0.5 hover:bg-zinc-200/70 dark:hover:bg-white/[0.06] transition-colors ${
                  page.label
                    ? 'font-medium text-zinc-800 dark:text-zinc-200'
                    : 'text-zinc-400 dark:text-zinc-500 opacity-0 group-hover:opacity-100 focus:opacity-100'
                }`}
              >
                {page.label || 'Add title...'}
              </button>
              <button
                type="button"
                aria-label={`Rename page ${index + 1}`}
                onClick={() => setIsEditingTitle(true)}
                className="p-0.5 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"
              >
                <Pencil className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        <div className="mt-0.5 flex items-center justify-between px-1.5">
          <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span className={isActive ? 'text-[var(--studio-accent-text)] font-semibold' : ''}>
              {String(index + 1).padStart(2, '0')}
            </span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">·</span>
            <span>{page.strokes.length}</span>
            {page.pdfRef && (
              <>
                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">·</span>
                <span className="font-medium text-[var(--studio-accent-text)]">PDF</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-0.5 opacity-45 sm:opacity-35 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <button
              type="button"
              aria-label={page.bookmarked ? `Remove bookmark on page ${index + 1}` : `Bookmark page ${index + 1}`}
              title={page.bookmarked ? 'Remove bookmark' : 'Bookmark page'}
              onClick={() => onToggleBookmark(page.id)}
              className={`p-1 rounded transition-colors ${
                page.bookmarked
                  ? 'text-[var(--studio-accent-text)] opacity-100'
                  : 'text-zinc-500 hover:bg-zinc-200 dark:hover:bg-white/[0.08]'
              }`}
            >
              <Bookmark className="w-3 h-3" fill={page.bookmarked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              aria-label={`Move page ${index + 1} up`}
              disabled={index === 0}
              onClick={() => onMovePage(page.id, 'up')}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500 disabled:opacity-25"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              aria-label={`Move page ${index + 1} down`}
              disabled={index === totalPages - 1}
              onClick={() => onMovePage(page.id, 'down')}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500 disabled:opacity-25"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              aria-label={`Duplicate page ${index + 1}`}
              onClick={() => onDuplicatePage(page.id)}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              aria-label={`Delete page ${index + 1}`}
              disabled={totalPages <= 1}
              onClick={() => onDeletePage(page.id)}
              className="p-1 rounded hover:bg-rose-500/20 text-zinc-500 hover:text-rose-500 disabled:opacity-25"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    );
  }
);

interface PageCompactRowProps {
  page: NotePage;
  index: number;
  totalPages: number;
  isActive: boolean;
  onSelectPage: (pageId: string) => void;
  onRenamePage: (pageId: string, label: string) => void;
  onToggleBookmark: (pageId: string) => void;
  onMovePage: (pageId: string, dir: 'up' | 'down') => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
}

const PageCompactRow: React.FC<PageCompactRowProps> = React.memo(
  ({
    page,
    index,
    totalPages,
    isActive,
    onSelectPage,
    onRenamePage,
    onToggleBookmark,
    onMovePage,
    onDuplicatePage,
    onDeletePage,
  }) => {
    const palette = getPagePalette(page.theme, page.customBgColor);
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [titleDraft, setTitleDraft] = useState(page.label ?? '');
    const titleInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
      if (!isEditingTitle) {
        setTitleDraft(page.label ?? '');
      }
    }, [page.label, isEditingTitle]);

    useEffect(() => {
      if (isEditingTitle) {
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
      }
    }, [isEditingTitle]);

    const commitTitle = () => {
      const trimmed = titleDraft.trim();
      if (trimmed !== (page.label ?? '')) {
        onRenamePage(page.id, trimmed);
      }
      setIsEditingTitle(false);
    };

    return (
      <div
        data-testid={`compact-page-${index + 1}`}
        className={`group flex items-center gap-2 min-h-[38px] px-2.5 py-1 rounded-lg transition-colors ${
          isActive
            ? 'bg-[var(--studio-accent-soft)] ring-1 ring-[var(--studio-accent-ring)]'
            : 'hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
        }`}
      >
        <span className="font-mono text-[11px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span
          aria-hidden="true"
          className="w-3 h-3 rounded-sm border border-zinc-400/40 shrink-0"
          style={{ backgroundColor: page.pdfRef ? '#ffffff' : palette.bg }}
        />

        {isEditingTitle ? (
          <input
            ref={titleInputRef}
            type="text"
            data-testid={`compact-page-title-input-${index + 1}`}
            aria-label={`Page ${index + 1} title`}
            value={titleDraft}
            maxLength={80}
            placeholder={`Page ${index + 1}`}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitTitle();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setTitleDraft(page.label ?? '');
                setIsEditingTitle(false);
              }
            }}
            className="flex-1 min-w-0 px-1.5 py-0.5 rounded text-xs bg-[var(--studio-card)] border border-[var(--studio-accent)] text-zinc-900 dark:text-zinc-100 focus:outline-none"
          />
        ) : (
          <button
            type="button"
            aria-label={`Go to page ${index + 1}`}
            onClick={() => onSelectPage(page.id)}
            onDoubleClick={() => setIsEditingTitle(true)}
            className="flex-1 min-w-0 text-left flex items-center gap-1.5 focus:outline-none"
          >
            <span
              className={`text-xs truncate ${
                page.label
                  ? 'font-medium text-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {page.label || `Page ${index + 1}`}
            </span>
            {page.pdfRef && (
              <span className="text-[10px] font-medium text-[var(--studio-accent-text)] shrink-0">
                PDF
              </span>
            )}
          </button>
        )}

        {!isEditingTitle && (
          <div className="flex items-center shrink-0">
            <span className="group-hover:hidden text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
              {page.strokes.length}
            </span>
            <div className="hidden group-hover:flex items-center gap-0.5">
              <button
                type="button"
                aria-label={page.bookmarked ? `Remove bookmark on page ${index + 1}` : `Bookmark page ${index + 1}`}
                onClick={() => onToggleBookmark(page.id)}
                className={`p-1 rounded ${
                  page.bookmarked
                    ? 'text-[var(--studio-accent-text)]'
                    : 'text-zinc-500 hover:bg-zinc-200 dark:hover:bg-white/[0.08]'
                }`}
              >
                <Bookmark className="w-3 h-3" fill={page.bookmarked ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                aria-label={`Rename page ${index + 1}`}
                onClick={() => setIsEditingTitle(true)}
                className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={`Move page ${index + 1} up`}
                disabled={index === 0}
                onClick={() => onMovePage(page.id, 'up')}
                className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500 disabled:opacity-25"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={`Move page ${index + 1} down`}
                disabled={index === totalPages - 1}
                onClick={() => onMovePage(page.id, 'down')}
                className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500 disabled:opacity-25"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={`Duplicate page ${index + 1}`}
                onClick={() => onDuplicatePage(page.id)}
                className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500"
              >
                <Copy className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={`Delete page ${index + 1}`}
                disabled={totalPages <= 1}
                onClick={() => onDeletePage(page.id)}
                className="p-1 rounded hover:bg-rose-500/20 text-zinc-500 hover:text-rose-500 disabled:opacity-25"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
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
  viewMode,
  onChangeViewMode,
  onOpenGridOverview,
  onRenamePage,
  onToggleBookmark,
  onToggleApplyGlobally,
  onSelectPage,
  onAddBlankPage,
  onAppendPdfFile,
  onTriggerAddPdf,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
  onChangeTemplate,
  onChangeTheme,
  onChangePageSize,
}) => {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const [visiblePageIds, setVisiblePageIds] = useState<Set<string>>(() => new Set());
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const currentCustomHex = normalizeHexColor(activePage?.customBgColor, '#1b2434');
  const [pageSetupOpen, setPageSetupOpen] = useState(true);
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

  const pageIdsKey = useMemo(() => pages.map((p) => p.id).join('|'), [pages]);

  useEffect(() => {
    const root = listScrollRef.current;
    if (!isOpen || viewMode !== 'preview' || !root) {
      setVisiblePageIds(new Set());
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        setVisiblePageIds((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (const entry of entries) {
            const pid = (entry.target as HTMLElement).dataset.thumbPageId;
            if (!pid) continue;
            if (entry.isIntersecting) {
              if (!next.has(pid)) {
                next.add(pid);
                changed = true;
              }
            } else if (next.has(pid)) {
              next.delete(pid);
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      },
      {
        root,
        rootMargin: '140px 0px',
        threshold: 0,
      }
    );

    const els = root.querySelectorAll<HTMLElement>('[data-thumb-page-id]');
    els.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, [isOpen, viewMode, pageIdsKey]);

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

  const activeTemplateLabel =
    TEMPLATES.find((t) => t.id === activePage?.template)?.label ?? 'Blank';
  const activeSizeLabel =
    PAGE_SIZE_PRESETS.find((p) => p.id === detectedSize.presetId)?.label ?? 'Custom';

  return (
    <aside
      aria-label="Page Thumbnails & Templates"
      className="w-[256px] shrink-0 h-full flex flex-col border-r border-[var(--studio-border)] bg-[var(--studio-sidebar)] transition-colors duration-150 z-20"
    >
      {/* Collapsible Page Setup Inspector */}
      <div className="border-b border-[var(--studio-border)]">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="sidebar-page-setup-toggle"
            aria-expanded={pageSetupOpen}
            onClick={() => setPageSetupOpen((o) => !o)}
            className="flex items-center gap-1.5 min-w-0 text-left group focus:outline-none"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-150 shrink-0 ${
                pageSetupOpen ? '' : '-rotate-90'
              }`}
            />
            <span className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200 whitespace-nowrap">
              Page Setup
            </span>
            {!pageSetupOpen && (
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate">
                · {activeTemplateLabel} · {activeSizeLabel}
              </span>
            )}
          </button>

          {pageSetupOpen && (
            <button
              type="button"
              onClick={() => onToggleApplyGlobally(!applyGlobally)}
              className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                applyGlobally
                  ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border border-[var(--studio-accent-ring)]'
                  : 'bg-[var(--studio-elevated)] text-zinc-600 dark:text-zinc-300 border border-[var(--studio-border)]'
              }`}
            >
              {applyGlobally ? 'All Pages' : 'This Page'}
            </button>
          )}
        </div>

        {pageSetupOpen && (
          <div className="px-3.5 pb-3 space-y-2.5">
            {/* Template Segmented Selector */}
            <div className="grid grid-cols-5 gap-1 p-0.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)]">
              {TEMPLATES.map((tpl) => {
                const active = activePage?.template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    aria-label={`Template ${tpl.label}`}
                    onClick={() => onChangeTemplate(tpl.id)}
                    className={`py-1.5 px-1 rounded-[10px] flex flex-col items-center gap-0.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] font-semibold shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <TemplateMiniGlyph template={tpl.id} />
                    <span>{tpl.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Paper Color Swatches (clean unboxed swatches) */}
            <div className="grid grid-cols-5 gap-1 pt-0.5">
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
                    className="flex flex-col items-center gap-1 py-0.5 group focus:outline-none"
                  >
                    <span
                      className={`w-8 h-5 rounded-md border flex items-center justify-center transition-all ${
                        active
                          ? 'ring-2 ring-[var(--studio-accent)] ring-offset-1 ring-offset-[var(--studio-sidebar)] border-[var(--studio-accent)]'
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
                className="flex flex-col items-center gap-1 py-0.5 group focus:outline-none"
              >
                <span
                  className={`w-8 h-5 rounded-md border flex items-center justify-center transition-all ${
                    activePage?.theme === 'custom'
                      ? 'ring-2 ring-[var(--studio-accent)] ring-offset-1 ring-offset-[var(--studio-sidebar)] border-[var(--studio-accent)]'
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

            {/* Page Size & Orientation */}
            {activePage && (
              <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-1.5">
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
                    className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] shrink-0"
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
                      data-testid="sidebar-orientation-landscape"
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

      {/* Pages Navigator Header */}
      <div className="px-3.5 py-2.5 space-y-2 border-b border-[var(--studio-border)]">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 tabular-nums whitespace-nowrap shrink-0">
              {pages.length} {pages.length === 1 ? 'Page' : 'Pages'}
            </span>
            <button
              type="button"
              data-testid="sidebar-filter-bookmarked"
              title={bookmarkedOnly ? 'Show all pages' : 'Show bookmarked pages only'}
              onClick={() => setBookmarkedOnly((v) => !v)}
              className={`p-1 rounded-md transition-colors ${
                bookmarkedOnly
                  ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)]'
                  : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={bookmarkedOnly ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Sidebar view mode"
              className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)]"
            >
              <button
                type="button"
                data-testid="sidebar-mode-preview"
                aria-pressed={viewMode === 'preview'}
                onClick={() => onChangeViewMode('preview')}
                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'preview'
                    ? 'bg-[var(--studio-card)] text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                Preview
              </button>
              <button
                type="button"
                data-testid="sidebar-mode-compact"
                aria-pressed={viewMode === 'compact'}
                onClick={() => onChangeViewMode('compact')}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'compact'
                    ? 'bg-[var(--studio-card)] text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <LayoutList className="w-3 h-3" />
                <span>List</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="sidebar-grid-overview"
              aria-label="Open page grid overview"
              title="All Pages Grid Overview (G)"
              onClick={onOpenGridOverview}
              className="p-1.5 rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)] hover:opacity-90 text-zinc-600 dark:text-zinc-300 transition-colors shrink-0"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="sidebar-add-pdf"
            aria-label="Add PDF pages"
            title="Append PDF pages to this notebook"
            disabled={isImportingPdf}
            onClick={() => {
              const fallback = () => pdfInputRef.current?.click();
              if (onTriggerAddPdf) onTriggerAddPdf(fallback);
              else fallback();
            }}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)] hover:opacity-90 disabled:opacity-50 text-zinc-700 dark:text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <FileUp className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
            <span>Add PDF</span>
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
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-sm"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Add Page</span>
          </button>
        </div>
      </div>

      {/* Scrollable Thumbnail or Compact Page List */}
      <div
        ref={listScrollRef}
        className={`flex-1 overflow-y-auto vellum-scroll px-2.5 py-2.5 ${
          viewMode === 'compact' ? 'space-y-1' : 'space-y-2'
        }`}
      >
        {(() => {
          const indexedPages = pages
            .map((page, index) => ({ page, index }))
            .filter((item) => !bookmarkedOnly || Boolean(item.page.bookmarked));
          if (indexedPages.length === 0) {
            return (
              <div className="py-10 px-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No bookmarked pages in this notebook yet.
              </div>
            );
          }
          return indexedPages.map(({ page, index }) =>
            viewMode === 'compact' ? (
              <PageCompactRow
                key={page.id}
                page={page}
                index={index}
                totalPages={pages.length}
                isActive={page.id === activePageId}
                onSelectPage={onSelectPage}
                onRenamePage={onRenamePage}
                onToggleBookmark={onToggleBookmark}
                onMovePage={onMovePage}
                onDuplicatePage={onDuplicatePage}
                onDeletePage={onDeletePage}
              />
            ) : (
              <PageThumbnailCard
                key={page.id}
                page={page}
                index={index}
                totalPages={pages.length}
                isActive={page.id === activePageId}
                isVisible={
                  typeof IntersectionObserver === 'undefined' ||
                  visiblePageIds.has(page.id) ||
                  (visiblePageIds.size === 0 && index < 6)
                }
                onSelectPage={onSelectPage}
                onRenamePage={onRenamePage}
                onToggleBookmark={onToggleBookmark}
                onMovePage={onMovePage}
                onDuplicatePage={onDuplicatePage}
                onDeletePage={onDeletePage}
              />
            )
          );
        })()}
      </div>
    </aside>
  );
});
