import React from 'react';
import {
  BookHeart,
  BookOpen,
  Columns2,
  Expand,
  EyeOff,
  FileDown,
  Keyboard,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  PanelLeft,
  Search,
  SplitSquareHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { NotePage, PageTemplate, PageTheme, StudioThemeId } from '../types/notebook';
import { LekhanLogo, LekhanWordmark } from './LekhanLogo';
import { PageStylePopover } from './PageStylePopover';
import { PomodoroPopover } from './PomodoroPopover';
import { StudioThemePicker } from './StudioThemePicker';

interface TopHeaderBarProps {
  notebookTitle: string;
  onRenameNotebook: (title: string) => void;
  activePage?: NotePage;
  pageNumber: number;
  pageCount: number;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  gridOverviewOpen: boolean;
  onToggleGridOverview: () => void;
  spreadView: boolean;
  onToggleSpreadView: () => void;
  splitScreenOpen?: boolean;
  onToggleSplitScreen?: () => void;
  pageStyleOpen: boolean;
  onTogglePageStylePopover: () => void;
  onClosePageStylePopover: () => void;
  applyTemplateGlobally: boolean;
  onToggleApplyGlobally: (val: boolean) => void;
  onChangeTemplate: (template: PageTemplate) => void;
  onChangeTheme: (theme: PageTheme, customColor?: string) => void;
  onChangeLineSpacing: (spacingPx: number | undefined) => void;
  onChangeMarginLeft: (marginPx: number | undefined) => void;
  onChangePageSize: (width: number, height: number) => void;
  pomodoroOpen: boolean;
  onTogglePomodoroPopover: () => void;
  onClosePomodoroPopover: () => void;
  onOpenBookshelf: () => void;
  onOpenJournalVault?: () => void;
  isJournalVaultUnlocked?: boolean;
  onLockJournalVault?: () => void;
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
  autoHideChrome: boolean;
  onToggleAutoHideChrome: () => void;
  chromeHidden: boolean;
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
  activePage,
  pageNumber,
  pageCount,
  sidebarOpen,
  onToggleSidebar,
  gridOverviewOpen,
  onToggleGridOverview,
  spreadView,
  onToggleSpreadView,
  splitScreenOpen = false,
  onToggleSplitScreen,
  pageStyleOpen,
  onTogglePageStylePopover,
  onClosePageStylePopover,
  applyTemplateGlobally,
  onToggleApplyGlobally,
  onChangeTemplate,
  onChangeTheme,
  onChangeLineSpacing,
  onChangeMarginLeft,
  onChangePageSize,
  pomodoroOpen,
  onTogglePomodoroPopover,
  onClosePomodoroPopover,
  onOpenBookshelf,
  onOpenJournalVault,
  isJournalVaultUnlocked = false,
  onLockJournalVault,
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
  autoHideChrome,
  onToggleAutoHideChrome,
  chromeHidden,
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
  const isHiddenInFocus = isFullscreen && autoHideChrome && chromeHidden;

  return (
    <header
      data-testid="studio-header"
      data-chrome-hidden={isHiddenInFocus ? 'true' : 'false'}
      className={`${
        isFullscreen ? 'fixed top-0 inset-x-0' : 'relative shrink-0'
      } z-[45] w-full h-12 px-2 sm:px-3.5 flex items-center justify-between gap-1.5 sm:gap-3 bg-[var(--studio-panel-translucent)] backdrop-blur-md border-b border-[var(--studio-border)] transition-[transform,opacity,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isHiddenInFocus ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
    >
      {/* Left Zone: Sidebar Toggle, Bookshelf Trigger & Document Title */}
      <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 shrink-0 sm:shrink">
        <button
          type="button"
          aria-label={sidebarOpen ? 'Collapse page sidebar' : 'Expand page sidebar'}
          title={sidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
          onClick={onToggleSidebar}
          className={`p-1.5 sm:p-2 rounded-xl transition-all duration-150 active:scale-[0.96] shrink-0 ${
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
          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-[var(--studio-elevated)] hover:opacity-90 border border-[var(--studio-border)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
          <span className="hidden sm:inline">Library</span>
        </button>

        {onOpenJournalVault && (
          <button
            type="button"
            data-testid="open-journal-vault-btn"
            aria-label="Private Daily Journal"
            title={
              isJournalVaultUnlocked
                ? 'Open Private Daily Journal Hub (Unlocked)'
                : 'Open Private Daily Journal Vault'
            }
            onClick={onOpenJournalVault}
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 ${
              isJournalVaultUnlocked
                ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
                : 'bg-[var(--studio-elevated)] hover:opacity-90 text-zinc-700 dark:text-zinc-200 border-[var(--studio-border)]'
            }`}
          >
            {isJournalVaultUnlocked ? (
              <BookHeart className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
            )}
            <span className="hidden sm:inline">Journal</span>
          </button>
        )}

        {isJournalVaultUnlocked && onLockJournalVault && (
          <button
            type="button"
            data-testid="quick-lock-journal-btn"
            aria-label="Lock Private Journal"
            title="Lock Private Journal now"
            onClick={onLockJournalVault}
            className="flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/25 transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">Lock</span>
          </button>
        )}

        <div className="hidden md:flex items-center gap-1.5 pl-0.5 min-w-0">
          <LekhanLogo size={22} />
          <LekhanWordmark className="text-[16px] font-bold leading-none text-zinc-900 dark:text-zinc-100 shrink-0" />
          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700 select-none">
            /
          </span>
        </div>

        <input
          type="text"
          aria-label="Notebook title"
          value={notebookTitle}
          onChange={(e) => onRenameNotebook(e.target.value)}
          className="hidden sm:block bg-transparent font-display text-sm font-medium tracking-tight text-zinc-800 dark:text-zinc-200 focus:outline-none focus:bg-[var(--studio-elevated)] focus:ring-1 focus:ring-[var(--studio-accent-ring)] rounded-lg px-2 py-1 min-w-[100px] max-w-[160px] xl:max-w-[220px] truncate hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.04] transition-colors"
        />
      </div>

      {/* Center Zone: Page Grid, Page Style Popover, Spread Toggle & Zoom Stepper */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="toolbar-grid-overview"
          aria-label="Open all pages grid overview"
          aria-expanded={gridOverviewOpen}
          title="All Pages Grid Overview (G)"
          onClick={onToggleGridOverview}
          className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium tabular-nums transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 border ${
            gridOverviewOpen
              ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
              : 'bg-[var(--studio-elevated)] hover:opacity-90 text-zinc-700 dark:text-zinc-200 border-[var(--studio-border)]'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
          <span className="hidden lg:inline">Page</span>
          <span>
            {pageNumber}/{pageCount}
          </span>
        </button>

        <PageStylePopover
          activePage={activePage}
          isOpen={pageStyleOpen}
          onToggleOpen={onTogglePageStylePopover}
          onClose={onClosePageStylePopover}
          applyGlobally={applyTemplateGlobally}
          onToggleApplyGlobally={onToggleApplyGlobally}
          onChangeTemplate={onChangeTemplate}
          onChangeTheme={onChangeTheme}
          onChangeLineSpacing={onChangeLineSpacing}
          onChangeMarginLeft={onChangeMarginLeft}
          onChangePageSize={onChangePageSize}
        />

        <button
          type="button"
          data-testid="view-mode-spread-toggle"
          aria-label={spreadView ? 'Switch to single-page vertical scroll' : 'Switch to two-page spread view'}
          aria-pressed={spreadView}
          title="Two-Page Spread View (D)"
          onClick={onToggleSpreadView}
          className={`hidden md:flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 border ${
            spreadView
              ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
              : 'bg-[var(--studio-elevated)] hover:opacity-90 text-zinc-700 dark:text-zinc-200 border-[var(--studio-border)]'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
          <span className="hidden xl:inline">{spreadView ? 'Spread' : 'Single'}</span>
        </button>

        {onToggleSplitScreen && (
          <button
            type="button"
            data-testid="view-mode-split-toggle"
            aria-label={splitScreenOpen ? 'Close split screen view' : 'Open split screen side-by-side view'}
            aria-pressed={splitScreenOpen}
            title="Split Screen Side-by-Side Workspace"
            onClick={onToggleSplitScreen}
            className={`hidden md:flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 border ${
              splitScreenOpen
                ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
                : 'bg-[var(--studio-elevated)] hover:opacity-90 text-zinc-700 dark:text-zinc-200 border-[var(--studio-border)]'
            }`}
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
            <span className="hidden xl:inline">Split</span>
          </button>
        )}

        <div className="flex items-center bg-[var(--studio-elevated)] rounded-xl p-0.5 border border-[var(--studio-border)]">
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={onZoomOut}
            className="p-1 sm:p-1.5 rounded-lg hover:bg-white/80 dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 transition-colors active:scale-[0.95]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Reset zoom to 100%"
            title="Click to reset to 100%"
            onClick={onResetZoom}
            className="px-1 sm:px-2 text-[11px] sm:text-xs font-mono font-medium tabular-nums text-zinc-700 dark:text-zinc-200 min-w-[34px] sm:min-w-[44px] text-center hover:text-[var(--studio-accent-text)] transition-colors"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            onClick={onZoomIn}
            className="p-1 sm:p-1.5 rounded-lg hover:bg-white/80 dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 transition-colors active:scale-[0.95]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="hidden sm:block h-3.5 w-px bg-zinc-300/70 dark:bg-white/[0.08] mx-0.5" />
          <button
            type="button"
            data-testid="toolbar-fit-width"
            onClick={onFitWidth}
            title="Fit page width"
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Fit</span>
          </button>
        </div>
      </div>

      {/* Right Zone: Pomodoro, Search, Shortcuts, Focus, Theme Picker & Export */}
      <div className="relative flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        {pwaButton}

        <PomodoroPopover
          isOpen={pomodoroOpen}
          onToggleOpen={onTogglePomodoroPopover}
          onClose={onClosePomodoroPopover}
        />

        <button
          type="button"
          data-testid="global-search-button"
          aria-label="Global search (Ctrl+K)"
          title="Search notebooks & notes (Ctrl+K)"
          onClick={onOpenSearch}
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06] border border-transparent hover:border-[var(--studio-border)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0"
        >
          <Search className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
          <span className="hidden xl:inline">Search</span>
        </button>

        <button
          type="button"
          data-testid="shortcuts-button"
          aria-label="Keyboard and tablet shortcuts"
          aria-expanded={showShortcuts}
          title="Keyboard & Tablet Shortcuts (?)"
          onClick={onToggleShortcuts}
          className={`hidden md:flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 ${
            showShortcuts
              ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border border-[var(--studio-accent-ring)]'
              : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06] border border-transparent'
          }`}
        >
          <Keyboard className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
          <span className="hidden 2xl:inline">Shortcuts</span>
        </button>

        {isFullscreen && (
          <button
            type="button"
            data-testid="focus-autohide-toggle"
            aria-label={autoHideChrome ? 'Disable auto-hide controls' : 'Auto-hide controls in focus mode'}
            aria-pressed={autoHideChrome}
            title={autoHideChrome ? 'Auto-Hide Controls: On' : 'Auto-Hide Controls: Off'}
            onClick={onToggleAutoHideChrome}
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 active:scale-[0.97] border whitespace-nowrap shrink-0 ${
              autoHideChrome
                ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
                : 'text-zinc-500 dark:text-zinc-400 border-[var(--studio-border)] hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06]'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Auto-Hide</span>
          </button>
        )}

        <button
          type="button"
          data-testid="fullscreen-focus-toggle"
          aria-label={isFullscreen ? 'Exit fullscreen focus mode' : 'Enter fullscreen focus mode'}
          title={isFullscreen ? 'Exit Focus Fullscreen (F)' : 'Focus Fullscreen (F)'}
          onClick={onToggleFullscreen}
          className={`hidden sm:inline-flex p-2 rounded-xl transition-all duration-150 active:scale-[0.96] ${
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
          className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] disabled:opacity-60 text-xs font-semibold transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 ml-0.5 shadow-sm"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isExportingPdf ? 'Exporting...' : 'Export PDF'}</span>
          <span className="sm:hidden">{isExportingPdf ? '...' : 'Export'}</span>
        </button>
      </div>
    </header>
  );
});
