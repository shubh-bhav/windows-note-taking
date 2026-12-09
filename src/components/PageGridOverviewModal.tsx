import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  Copy,
  FilePlus2,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { NotePage } from '../types/notebook';
import {
  GridOverviewFilter,
  filterOverviewPages,
} from '../utils/thumbnailCache';
import { PageThumbnailPreview } from './PageThumbnailPreview';

interface PageGridOverviewModalProps {
  isOpen: boolean;
  notebookTitle: string;
  pages: NotePage[];
  activePageId: string;
  onClose: () => void;
  onSelectPage: (pageId: string) => void;
  onRenamePage: (pageId: string, label: string) => void;
  onToggleBookmark: (pageId: string) => void;
  onAddBlankPage: () => void;
  onOpenTemplatePicker: (anchorEl: HTMLElement) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onMovePage: (pageId: string, dir: 'up' | 'down') => void;
}

interface GridOverviewCardProps {
  page: NotePage;
  index: number;
  totalPages: number;
  isActive: boolean;
  isVisible: boolean;
  onSelectAndClose: (pageId: string) => void;
  onRenamePage: (pageId: string, label: string) => void;
  onToggleBookmark: (pageId: string) => void;
  onMovePage: (pageId: string, dir: 'up' | 'down') => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
}

const GridOverviewCard: React.FC<GridOverviewCardProps> = React.memo(
  ({
    page,
    index,
    totalPages,
    isActive,
    isVisible,
    onSelectAndClose,
    onRenamePage,
    onToggleBookmark,
    onMovePage,
    onDuplicatePage,
    onDeletePage,
  }) => {
    const thumbW = 168;
    const thumbH = Math.min(240, Math.max(94, Math.round((page.height / Math.max(1, page.width)) * thumbW)));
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
        data-testid={`grid-page-${index + 1}`}
        data-grid-page-id={page.id}
        className={`group flex flex-col rounded-xl p-2.5 border transition-colors ${
          isActive
            ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent-ring)]'
            : 'bg-[var(--studio-card)] border-[var(--studio-border)] hover:border-zinc-400/50 dark:hover:border-white/[0.18]'
        }`}
      >
        <button
          type="button"
          aria-label={`Jump to page ${index + 1}`}
          onClick={() => onSelectAndClose(page.id)}
          className="w-full flex items-center justify-center rounded-lg py-1.5 bg-zinc-100/70 dark:bg-black/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <div
            className="rounded-md overflow-hidden shadow-sm border border-zinc-300/60 dark:border-white/[0.12]"
            style={{ width: `${thumbW}px`, height: `${thumbH}px` }}
          >
            <PageThumbnailPreview
              page={page}
              widthPx={thumbW}
              heightPx={thumbH}
              isVisible={isVisible}
              idPrefix="grid"
            />
          </div>
        </button>

        {/* Inline Page Title */}
        <div className="mt-2 min-w-0">
          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              data-testid={`grid-page-title-input-${index + 1}`}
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
                  e.stopPropagation();
                  setTitleDraft(page.label ?? '');
                  setIsEditingTitle(false);
                }
              }}
              className="w-full px-2 py-1 rounded-md text-xs bg-white dark:bg-[#0e1117] border border-sky-500 text-zinc-900 dark:text-zinc-100 focus:outline-none"
            />
          ) : (
            <div className="flex items-center justify-between gap-1 min-w-0">
              <button
                type="button"
                data-testid={`grid-page-title-${index + 1}`}
                onClick={() => setIsEditingTitle(true)}
                title={page.label ? `${page.label} (click to rename)` : 'Add page title'}
                className={`text-left text-xs truncate flex-1 min-w-0 rounded px-1 py-0.5 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors ${
                  page.label
                    ? 'font-semibold text-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {page.label || `Page ${index + 1}`}
              </button>
              <button
                type="button"
                aria-label={`Rename page ${index + 1}`}
                onClick={() => setIsEditingTitle(true)}
                className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"
              >
                <Pencil className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Unboxed Metadata & Page Actions */}
        <div className="mt-1.5 flex items-center justify-between gap-1 px-1">
          <div
            title={`${page.strokes.length} strokes`}
            className="flex items-center gap-1.5 min-w-0 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums whitespace-nowrap"
          >
            <span className="font-mono font-medium">{String(index + 1).padStart(2, '0')}</span>
            <span aria-hidden="true">·</span>
            <span>{page.strokes.length}</span>
            {page.pdfRef && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[var(--studio-accent-text)]">PDF</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              aria-label={page.bookmarked ? `Remove bookmark on page ${index + 1}` : `Bookmark page ${index + 1}`}
              title={page.bookmarked ? 'Remove bookmark' : 'Bookmark page'}
              onClick={() => onToggleBookmark(page.id)}
              className={`p-1 rounded transition-colors ${
                page.bookmarked
                  ? 'text-[var(--studio-accent-text)]'
                  : 'text-zinc-400 hover:bg-zinc-200 dark:hover:bg-white/[0.08] hover:text-zinc-700 dark:hover:text-zinc-200'
              }`}
            >
              <Bookmark className="w-3 h-3" fill={page.bookmarked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              aria-label={`Move page ${index + 1} earlier`}
              disabled={index === 0}
              onClick={() => onMovePage(page.id, 'up')}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500 disabled:opacity-25"
            >
              <ArrowLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              aria-label={`Move page ${index + 1} later`}
              disabled={index === totalPages - 1}
              onClick={() => onMovePage(page.id, 'down')}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500 disabled:opacity-25"
            >
              <ArrowRight className="w-3 h-3" />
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

export const PageGridOverviewModal: React.FC<PageGridOverviewModalProps> = ({
  isOpen,
  notebookTitle,
  pages,
  activePageId,
  onClose,
  onSelectPage,
  onRenamePage,
  onToggleBookmark,
  onAddBlankPage,
  onOpenTemplatePicker,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<GridOverviewFilter>('all');
  const [visiblePageIds, setVisiblePageIds] = useState<Set<string>>(() => new Set());
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const gridScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setFilter('all');
      window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
    } else {
      setVisiblePageIds(new Set());
    }
  }, [isOpen]);

  const totalStrokes = useMemo(
    () => pages.reduce((acc, p) => acc + p.strokes.length, 0),
    [pages]
  );

  const filteredPages = useMemo(
    () => filterOverviewPages(pages, query, filter),
    [pages, query, filter]
  );

  const filteredIdsKey = useMemo(
    () => filteredPages.map((item) => item.page.id).join('|'),
    [filteredPages]
  );

  useEffect(() => {
    const root = gridScrollRef.current;
    if (!isOpen || !root) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        setVisiblePageIds((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (const entry of entries) {
            const pid = (entry.target as HTMLElement).dataset.gridPageId;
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
        rootMargin: '160px 0px',
        threshold: 0,
      }
    );

    const els = root.querySelectorAll<HTMLElement>('[data-grid-page-id]');
    els.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, [isOpen, filteredIdsKey]);

  if (!isOpen) return null;

  const handleSelectAndClose = (pageId: string) => {
    onSelectPage(pageId);
    onClose();
  };

  return (
    <div
      data-testid="page-grid-overview-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="page-grid-overview-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60"
    >
      <div className="w-full max-w-6xl h-[84vh] flex flex-col rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surround)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--studio-border)] bg-[var(--studio-panel)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="page-grid-overview-title"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              All Pages
            </h2>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
              <span className="truncate max-w-[260px]">{notebookTitle}</span>
              <span aria-hidden="true">·</span>
              <span>
                {pages.length} {pages.length === 1 ? 'Page' : 'Pages'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{totalStrokes.toLocaleString()} Strokes</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search Box */}
            <div className="relative flex-1 sm:flex-initial min-w-[210px]">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                data-testid="grid-search-input"
                aria-label="Search pages by title or number"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    if (query) setQuery('');
                    else onClose();
                  }
                }}
                placeholder="Search title or page #..."
                className="w-full sm:w-56 pl-8 pr-7 py-1.5 rounded-lg text-xs bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200/90 dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Interactive Filter Tabs */}
            <div
              role="group"
              aria-label="Filter pages"
              className="flex items-center gap-0.5 p-0.5 rounded-lg bg-zinc-200/75 dark:bg-white/[0.05] border border-zinc-200/90 dark:border-white/[0.07] shrink-0"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'titled', label: 'Titled' },
                  { id: 'bookmarked', label: 'Bookmarked' },
                  { id: 'pdf', label: 'PDF' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`grid-filter-${tab.id}`}
                  aria-pressed={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-white dark:bg-white/[0.14] text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              data-testid="grid-add-page-split"
              className="min-h-[38px] inline-flex items-stretch rounded-lg bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shrink-0 shadow-sm border border-black/10 dark:border-white/15"
            >
              <button
                type="button"
                data-testid="grid-add-page"
                title="Add matching page after current page"
                onClick={onAddBlankPage}
                className="flex items-center gap-1.5 pl-3 pr-2.5 py-1.5 rounded-l-[7px] hover:bg-[var(--studio-accent-hover)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
                <span>Add Page</span>
              </button>
              <span
                aria-hidden="true"
                className="w-px my-1.5 bg-current opacity-25 shrink-0"
              />
              <button
                type="button"
                data-testid="grid-add-template-trigger"
                aria-label="Insert template page or starter kit"
                title="Insert template page or starter kit"
                onClick={(e) => {
                  const container = e.currentTarget.parentElement ?? e.currentTarget;
                  onOpenTemplatePicker(container);
                }}
                className="w-8 py-1.5 rounded-r-[7px] flex items-center justify-center hover:bg-[var(--studio-accent-hover)] transition-colors shrink-0"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              data-testid="grid-close-button"
              aria-label="Close page grid overview"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.08] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Multi-Column Grid */}
        <div
          ref={gridScrollRef}
          className="flex-1 overflow-y-auto vellum-scroll p-5"
        >
          {filteredPages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                No pages match your filter
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Try clearing the search box or switching back to All pages.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
                className="mt-4 px-3.5 py-2 rounded-lg bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold whitespace-nowrap"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {filteredPages.map(({ page, index }) => (
                <GridOverviewCard
                  key={page.id}
                  page={page}
                  index={index}
                  totalPages={pages.length}
                  isActive={page.id === activePageId}
                  isVisible={
                    typeof IntersectionObserver === 'undefined' ||
                    visiblePageIds.has(page.id) ||
                    (visiblePageIds.size === 0 && index < 15)
                  }
                  onSelectAndClose={handleSelectAndClose}
                  onRenamePage={onRenamePage}
                  onToggleBookmark={onToggleBookmark}
                  onMovePage={onMovePage}
                  onDuplicatePage={onDuplicatePage}
                  onDeletePage={onDeletePage}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
