import React from 'react';
import {
  BookOpen,
  Expand,
  FileDown,
  Keyboard,
  LayoutGrid,
  Maximize2,
  Minimize2,
  PanelLeft,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { StudioThemeId } from '../types/notebook';
import { LekhanLogo, LekhanWordmark } from './LekhanLogo';
import { StudioThemePicker } from './StudioThemePicker';

interface TopHeaderBarProps {
  notebookTitle: string;
  onRenameNotebook: (title: string) => void;
  pageNumber: number;
  pageCount: number;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  gridOverviewOpen: boolean;
  onToggleGridOverview: () => void;
  onOpenBookshelf: () => void;
  onOpenSearch: () => void;
  uiDark: boolean;
  onToggleUiDark: () => void;
  onSetUiDark: (dark: boolean) => void;
  studioTheme: StudioThemeId;
  onChangeStudioTheme: (theme: StudioThemeId) => void;
  themePopoverOpen: boolean;
  onToggleThemePopover: () => void;
  onCloseThemePopover: () => void;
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
  pwaButton: React.ReactNode;
}

export const TopHeaderBar: React.FC<TopHeaderBarProps> = React.memo(({
  notebookTitle,
  onRenameNotebook,
  pageNumber,
  pageCount,
  sidebarOpen,
  onToggleSidebar,
  gridOverviewOpen,
  onToggleGridOverview,
  onOpenBookshelf,
  onOpenSearch,
  uiDark,
  onToggleUiDark,
  onSetUiDark,
  studioTheme,
  onChangeStudioTheme,
  themePopoverOpen,
  onToggleThemePopover,
  onCloseThemePopover,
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
  pwaButton,
}) => {
  return (
    <header className="shrink-0 z-30 w-full h-12 px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-6 bg-[var(--studio-panel-translucent)] backdrop-blur-md border-b border-[var(--studio-border)] transition-colors duration-150">
      {/* Left Zone: Sidebar Toggle, Bookshelf Trigger & Document Title */}
      <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink-0 sm:shrink">
        <button
          type="button"
          aria-label={sidebarOpen ? 'Collapse page sidebar' : 'Expand page sidebar'}
          title={sidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
          onClick={onToggleSidebar}
          className={`p-1.5 sm:p-2 rounded-xl transition-colors shrink-0 ${
            sidebarOpen
              ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)]'
              : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06]'
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          data-testid="open-bookshelf-btn"
          aria-label="Library and PDF"
          title="Open Bookshelf Library"
          onClick={onOpenBookshelf}
          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-[var(--studio-elevated)] hover:opacity-90 border border-[var(--studio-border)] transition-colors whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
          <span className="hidden sm:inline">Library</span>
        </button>

        <div className="hidden md:flex items-center gap-2 pl-1 min-w-0">
          <LekhanLogo size={22} />
          <LekhanWordmark className="text-[17px] font-bold leading-none text-zinc-900 dark:text-zinc-100 shrink-0" />
          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700 select-none">
            /
          </span>
        </div>

        <input
          type="text"
          aria-label="Notebook title"
          value={notebookTitle}
          onChange={(e) => onRenameNotebook(e.target.value)}
          className="hidden sm:block bg-transparent font-display text-sm font-medium tracking-tight text-zinc-800 dark:text-zinc-200 focus:outline-none focus:bg-[var(--studio-elevated)] focus:ring-1 focus:ring-[var(--studio-accent-ring)] rounded-lg px-2 py-1 min-w-[120px] max-w-[260px] truncate hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.04] transition-colors"
        />
      </div>

      {/* Center Zone: Page Grid Indicator & Zoom Stepper */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          data-testid="toolbar-grid-overview"
          aria-label="Open all pages grid overview"
          aria-expanded={gridOverviewOpen}
          title="All Pages Grid Overview (G)"
          onClick={onToggleGridOverview}
          className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 border ${
            gridOverviewOpen
              ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
              : 'bg-[var(--studio-elevated)] hover:opacity-90 text-zinc-700 dark:text-zinc-200 border-[var(--studio-border)]'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
          <span className="hidden sm:inline">Page</span>
          <span>
            {pageNumber}/{pageCount}
          </span>
        </button>

        <div className="flex items-center bg-[var(--studio-elevated)] rounded-xl p-0.5 border border-[var(--studio-border)]">
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={onZoomOut}
            className="p-1 sm:p-1.5 rounded-lg hover:bg-white/80 dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Reset zoom to 100%"
            title="Click to reset to 100%"
            onClick={onResetZoom}
            className="px-1 sm:px-2 text-[11px] sm:text-xs font-mono font-medium tabular-nums text-zinc-700 dark:text-zinc-200 min-w-[34px] sm:min-w-[48px] text-center hover:text-[var(--studio-accent-text)] transition-colors"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            onClick={onZoomIn}
            className="p-1 sm:p-1.5 rounded-lg hover:bg-white/80 dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="hidden sm:block h-3.5 w-px bg-zinc-300/70 dark:bg-white/[0.08] mx-0.5" />
          <button
            type="button"
            onClick={onFitWidth}
            title="Fit page width"
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Fit</span>
          </button>
        </div>
      </div>

      {/* Right Zone: Search, Utilities, Studio Theme Picker & Primary Export Action */}
      <div className="relative flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        {pwaButton}

        <button
          type="button"
          data-testid="global-search-button"
          aria-label="Global search (Ctrl+K)"
          title="Search notebooks & notes (Ctrl+K)"
          onClick={onOpenSearch}
          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06] border border-transparent hover:border-[var(--studio-border)] transition-colors whitespace-nowrap shrink-0"
        >
          <Search className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
          <span className="hidden lg:inline">Search</span>
        </button>

        <button
          type="button"
          data-testid="shortcuts-button"
          aria-label="Keyboard and tablet shortcuts"
          aria-expanded={showShortcuts}
          title="Keyboard & Tablet Shortcuts (?)"
          onClick={onToggleShortcuts}
          className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            showShortcuts
              ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border border-[var(--studio-accent-ring)]'
              : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06] border border-transparent'
          }`}
        >
          <Keyboard className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
          <span className="hidden lg:inline">Shortcuts</span>
        </button>

        <button
          type="button"
          aria-label={isFullscreen ? 'Exit fullscreen focus mode' : 'Enter fullscreen focus mode'}
          title={isFullscreen ? 'Exit Focus Fullscreen (F)' : 'Focus Fullscreen (F)'}
          onClick={onToggleFullscreen}
          className={`hidden sm:inline-flex p-2 rounded-xl transition-colors ${
            isFullscreen
              ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)]'
              : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06]'
          }`}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Expand className="w-4 h-4" />}
        </button>

        <StudioThemePicker
          uiDark={uiDark}
          onToggleUiDark={onToggleUiDark}
          onSetUiDark={onSetUiDark}
          studioTheme={studioTheme}
          onChangeStudioTheme={onChangeStudioTheme}
          isOpen={themePopoverOpen}
          onToggleOpen={onToggleThemePopover}
          onClose={onCloseThemePopover}
        />

        <button
          type="button"
          aria-label="Export PDF"
          onClick={onExportPdf}
          disabled={isExportingPdf}
          className="flex items-center gap-1.5 px-2 sm:px-3.5 py-1.5 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] disabled:opacity-60 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ml-0.5 shadow-sm"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isExportingPdf ? 'Exporting...' : 'Export PDF'}</span>
          <span className="sm:hidden">{isExportingPdf ? '...' : 'Export'}</span>
        </button>
      </div>
    </header>
  );
});
