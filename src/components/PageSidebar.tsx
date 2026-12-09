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
  Pencil,
  Trash2,
} from 'lucide-react';
import { NotePage } from '../types/notebook';
import { getPagePalette } from '../utils/pageColor';
import { SidebarViewMode } from '../utils/thumbnailCache';
import { PageThumbnailPreview } from './PageThumbnailPreview';

interface PageSidebarProps {
  isOpen: boolean;
  pages: NotePage[];
  activePageId: string;
  isImportingPdf?: boolean;
  viewMode: SidebarViewMode;
  onChangeViewMode: (mode: SidebarViewMode) => void;
  onOpenGridOverview: () => void;
  onRenamePage: (pageId: string, label: string) => void;
  onToggleBookmark: (pageId: string) => void;
  onSelectPage: (pageId: string) => void;
  onAddBlankPage: () => void;
  onOpenTemplatePicker: (anchorEl: HTMLElement) => void;
  onAppendPdfFile: (file: File) => void;
  onTriggerAddPdf?: (fallbackClick: () => void) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onMovePage: (pageId: string, dir: 'up' | 'down') => void;
}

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
  isImportingPdf,
  viewMode,
  onChangeViewMode,
  onOpenGridOverview,
  onRenamePage,
  onToggleBookmark,
  onSelectPage,
  onAddBlankPage,
  onOpenTemplatePicker,
  onAppendPdfFile,
  onTriggerAddPdf,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
}) => {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const [visiblePageIds, setVisiblePageIds] = useState<Set<string>>(() => new Set());
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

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

  return (
    <aside
      data-testid="page-sidebar"
      aria-label="Page Thumbnails & Navigation"
      className="w-[256px] shrink-0 h-full flex flex-col border-r border-[var(--studio-border)] bg-[var(--studio-sidebar)] transition-colors duration-150 z-20"
    >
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

        <div className="flex items-stretch gap-1.5">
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
            className="min-h-[38px] flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)] hover:opacity-90 disabled:opacity-50 text-zinc-700 dark:text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <FileUp className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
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
          <div
            data-testid="sidebar-add-page-split"
            className="min-h-[38px] flex-1 min-w-0 flex items-stretch rounded-lg bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm border border-black/10 dark:border-white/15"
          >
            <button
              type="button"
              data-testid="sidebar-add-page"
              title="Add matching page after current page"
              onClick={onAddBlankPage}
              className="flex-1 min-w-0 flex items-center justify-center gap-1.5 pl-2.5 pr-2 py-1.5 rounded-l-[7px] hover:bg-[var(--studio-accent-hover)] text-xs font-semibold transition-colors whitespace-nowrap"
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
              data-testid="sidebar-add-template-trigger"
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
