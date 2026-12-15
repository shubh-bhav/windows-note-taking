import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookHeart,
  Bookmark,
  Check,
  FileDown,
  FileText,
  FileUp,
  Folder,
  FolderCheck,
  FolderCog,
  FolderOpen,
  FolderPlus,
  LayoutGrid,
  LayoutList,
  Lock,
  MoreVertical,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Notebook,
  NotebookCoverId,
  NotebookFolder,
  PageTemplate,
  PageTheme,
  StudioThemeId,
} from '../types/notebook';
import {
  BookshelfFilter,
  BookshelfSort,
  FOLDER_COLOR_SWATCHES,
  TRASH_RETENTION_DAYS,
  chunkNotebooksIntoShelves,
  computeFolderCounts,
  filterAndSortNotebooks,
  getCoverPresetById,
  getShelfColumnsForWidth,
  getTrashDaysRemaining,
  notebookHasPdfPages,
  resolveNotebookCover,
} from '../utils/bookshelf';
import { collectAllBookmarkedPages } from '../utils/studioLogic';
import { PageOrientation, PageSizeId, getDimensionsForPreset } from '../utils/pageSizes';
import { NOTEBOOK_PRESETS, NotebookPreset } from '../utils/notebookPresets';
import { StorageLocationStatus, openDocumentWithFolderPreference } from '../utils/storage';
import { CoverPickerModal } from './CoverPickerModal';
import { LekhanLogo, LekhanWordmark } from './LekhanLogo';
import { NotebookCoverArt } from './NotebookCoverArt';
import { NotebookCreatorModal } from './NotebookCreatorModal';
import { StudioSelect, StudioSelectOption } from './StudioSelect';
import { StudioThemePicker } from './StudioThemePicker';
import { TemplateGallerySection } from './TemplateGallerySection';

interface BookshelfLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  notebooks: Notebook[];
  activeNotebookId: string;
  activeNotebook: Notebook;
  folders: NotebookFolder[];
  onSelectNotebook: (id: string) => void;
  onSelectNotebookPage?: (notebookId: string, pageId: string) => void;
  onCreateNotebook: (
    title: string,
    template: PageTemplate,
    theme: PageTheme,
    customBgColor?: string,
    pageSize?: { width: number; height: number },
    coverId?: NotebookCoverId,
    folderId?: string | null
  ) => void;
  onCreatePresetNotebook: (
    preset: NotebookPreset,
    options?: {
      title?: string;
      theme?: PageTheme;
      customBgColor?: string;
      folderId?: string | null;
      coverId?: NotebookCoverId;
      pageSizeId?: PageSizeId;
      orientation?: PageOrientation;
    }
  ) => void;
  onRenameNotebookById: (id: string, title: string) => void;
  onToggleStarNotebook: (id: string) => void;
  onUpdateNotebookMeta: (
    id: string,
    patch: { folderId?: string | null; coverId?: NotebookCoverId }
  ) => void;
  onDeleteNotebook: (id: string) => void;
  onRestoreNotebook: (id: string) => void;
  onPermanentDeleteNotebook: (id: string) => void;
  onEmptyTrash: () => void;
  onOpenGlobalSearch?: () => void;
  onCreateFolder: (name: string, color: string) => NotebookFolder;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onImportPdf: (file: File, target: 'new' | 'append') => Promise<void>;
  onExportNoteBackup: (notebookId?: string) => void;
  onImportNoteBackup: (file: File) => Promise<void>;
  onExportSelectedPdf: (pageIds?: string[], notebookId?: string) => Promise<void>;
  storageStatus: StorageLocationStatus;
  onChooseStorageFolder: () => Promise<void>;
  onReconnectStorageFolder: () => Promise<void>;
  onResetStorageFolder: () => Promise<void>;
  onOpenStorageFolder: () => Promise<void>;
  uiDark: boolean;
  onToggleUiDark: () => void;
  onSetUiDark: (dark: boolean) => void;
  studioTheme: StudioThemeId;
  onChangeStudioTheme: (theme: StudioThemeId) => void;
  onOpenJournalVault?: () => void;
  isJournalVaultUnlocked?: boolean;
}

const SORT_OPTIONS: Array<StudioSelectOption<BookshelfSort>> = [
  { value: 'updated', label: 'Recently Edited' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'pages', label: 'Most Pages' },
];

export const BookshelfLibraryModal: React.FC<BookshelfLibraryModalProps> = ({
  isOpen,
  onClose,
  notebooks,
  activeNotebookId,
  activeNotebook,
  folders,
  onSelectNotebook,
  onSelectNotebookPage,
  onCreateNotebook,
  onCreatePresetNotebook,
  onRenameNotebookById,
  onToggleStarNotebook,
  onUpdateNotebookMeta,
  onDeleteNotebook,
  onRestoreNotebook,
  onPermanentDeleteNotebook,
  onEmptyTrash,
  onOpenGlobalSearch,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onImportPdf,
  onExportNoteBackup,
  onImportNoteBackup,
  onExportSelectedPdf,
  storageStatus,
  onChooseStorageFolder,
  onReconnectStorageFolder,
  onResetStorageFolder,
  onOpenStorageFolder,
  uiDark,
  onToggleUiDark,
  onSetUiDark,
  studioTheme,
  onChangeStudioTheme,
  onOpenJournalVault,
  isJournalVaultUnlocked = false,
}) => {
  const [filter, setFilter] = useState<BookshelfFilter | 'templates'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<BookshelfSort>('updated');
  const [viewLayout, setViewLayout] = useState<'grid' | 'list'>('grid');
  const [dashboardThemeOpen, setDashboardThemeOpen] = useState(false);

  const [creatorOpen, setCreatorOpen] = useState(false);
  const [activePresetForCreator, setActivePresetForCreator] = useState<NotebookPreset | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newTemplate, setNewTemplate] = useState<PageTemplate>('dotted');
  const [newTheme, setNewTheme] = useState<PageTheme>('pitch-black');
  const [newCustomColor, setNewCustomColor] = useState('#10261e');
  const [newPageSizeId, setNewPageSizeId] = useState<PageSizeId>('letter');
  const [newOrientation, setNewOrientation] = useState<PageOrientation>('portrait');
  const [newCoverId, setNewCoverId] = useState<NotebookCoverId>('midnight-indigo');
  const [newFolderId, setNewFolderId] = useState<string>('');

  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderDraftName, setFolderDraftName] = useState('');
  const [folderDraftColor, setFolderDraftColor] = useState(FOLDER_COLOR_SWATCHES[0]);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  const [openMenuNotebookId, setOpenMenuNotebookId] = useState<string | null>(null);
  const [coverPickerNotebookId, setCoverPickerNotebookId] = useState<string | null>(null);
  const [renamingNotebookId, setRenamingNotebookId] = useState<string | null>(null);
  const [renamingNotebookTitle, setRenamingNotebookTitle] = useState('');

  const [pdfImportTarget, setPdfImportTarget] = useState<'new' | 'append'>('new');
  const [exportPanelOpen, setExportPanelOpen] = useState(false);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shelfColumns, setShelfColumns] = useState<number>(() =>
    getShelfColumnsForWidth(typeof window !== 'undefined' ? window.innerWidth - 320 : 1080)
  );

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const shelfStageRef = useRef<HTMLDivElement | null>(null);

  const folderCounts = useMemo(
    () => computeFolderCounts(notebooks, folders),
    [notebooks, folders]
  );

  const visibleNotebooks = useMemo(
    () =>
      filter === 'templates'
        ? []
        : filterAndSortNotebooks(notebooks, {
            filter,
            searchQuery,
            sortBy,
          }),
    [notebooks, filter, searchQuery, sortBy]
  );

  const shelfRows = useMemo(
    () => chunkNotebooksIntoShelves(visibleNotebooks, shelfColumns),
    [visibleNotebooks, shelfColumns]
  );

  const folderMap = useMemo(() => {
    const map = new Map<string, NotebookFolder>();
    for (const f of folders) map.set(f.id, f);
    return map;
  }, [folders]);

  const bookmarkedPages = useMemo(() => {
    const all = collectAllBookmarkedPages(notebooks);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.notebookTitle.toLowerCase().includes(q) ||
        item.pageLabel.toLowerCase().includes(q)
    );
  }, [notebooks, searchQuery]);

  useEffect(() => {
    if (!isOpen) return;
    if (!coverPickerNotebookId && !dashboardThemeOpen && !openMenuNotebookId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (coverPickerNotebookId) {
        e.stopPropagation();
        setCoverPickerNotebookId(null);
      } else if (dashboardThemeOpen) {
        e.stopPropagation();
        setDashboardThemeOpen(false);
      } else if (openMenuNotebookId) {
        e.stopPropagation();
        setOpenMenuNotebookId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, coverPickerNotebookId, dashboardThemeOpen, openMenuNotebookId]);

  useEffect(() => {
    if (!isOpen) return;
    const node = shelfStageRef.current;
    if (!node) return;
    const updateColumns = () => {
      const next = getShelfColumnsForWidth(node.clientWidth);
      setShelfColumns((prev) => (prev === next ? prev : next));
    };
    updateColumns();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateColumns);
    observer.observe(node);
    return () => observer.disconnect();
  }, [isOpen]);

  if (!isOpen) return null;

  const resolvedDims = getDimensionsForPreset(newPageSizeId, newOrientation);
  const coverPickerNotebook = coverPickerNotebookId
    ? notebooks.find((n) => n.id === coverPickerNotebookId) ?? null
    : null;

  const activeFilterHeading =
    filter === 'templates'
      ? 'Ready-Made Templates & Kits'
      : filter === 'all'
        ? 'All Notebooks'
        : filter === 'starred'
          ? 'Starred Notebooks'
          : filter === 'bookmarks'
            ? 'Bookmarks'
            : filter === 'pdf'
              ? 'PDF Notebooks'
              : filter === 'trash'
                ? 'Trash'
                : folderMap.get(filter.folderId)?.name ?? 'Folder';

  const handleOpenCreator = () => {
    setActivePresetForCreator(null);
    setNewFolderId(typeof filter === 'object' ? filter.folderId : '');
    setCreatorOpen(true);
  };

  const handleUsePresetDirect = (preset: NotebookPreset, themeOverride?: PageTheme) => {
    onCreatePresetNotebook(preset, {
      theme: themeOverride,
      folderId: typeof filter === 'object' ? filter.folderId : null,
    });
    setCreatorOpen(false);
    setActivePresetForCreator(null);
    onClose();
  };

  const handleCustomizePreset = (preset: NotebookPreset, themeOverride?: PageTheme) => {
    setActivePresetForCreator(preset);
    setNewTitle(preset.title);
    setNewTemplate(preset.defaultTemplate);
    setNewTheme(themeOverride ?? preset.defaultTheme);
    setNewPageSizeId(preset.pageSizeId);
    setNewOrientation(preset.orientation);
    setNewCoverId(preset.coverId);
    setNewFolderId(typeof filter === 'object' ? filter.folderId : '');
    setCreatorOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || 'Untitled Notebook';
    if (activePresetForCreator) {
      onCreatePresetNotebook(activePresetForCreator, {
        title,
        theme: newTheme,
        customBgColor: newTheme === 'custom' ? newCustomColor : undefined,
        coverId: newCoverId,
        folderId: newFolderId || null,
        pageSizeId: newPageSizeId,
        orientation: newOrientation,
      });
    } else {
      onCreateNotebook(
        title,
        newTemplate,
        newTheme,
        newTheme === 'custom' ? newCustomColor : undefined,
        resolvedDims,
        newCoverId,
        newFolderId || null
      );
    }
    setNewTitle('');
    setActivePresetForCreator(null);
    setCreatorOpen(false);
    onClose();
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderDraftName.trim()) return;
    const created = onCreateFolder(folderDraftName.trim(), folderDraftColor);
    setFolderDraftName('');
    setCreatingFolder(false);
    setFilter({ folderId: created.id });
  };

  const runImportPdfFile = async (file: File) => {
    setErrorMessage(null);
    setBusyMessage(`Importing ${file.name}...`);
    try {
      await onImportPdf(file, pdfImportTarget);
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import PDF.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handlePdfChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await runImportPdfFile(file);
  };

  const runImportBackupFile = async (file: File) => {
    setErrorMessage(null);
    setBusyMessage('Restoring .note backup...');
    try {
      await onImportNoteBackup(file);
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid .note backup file.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleBackupChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await runImportBackupFile(file);
  };

  const toggleExportPage = (id: string) => {
    setSelectedPageIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  return (
    <div
      role="region"
      aria-label="Bookshelf Dashboard"
      data-testid="library-drawer"
      onClick={() => {
        if (openMenuNotebookId) setOpenMenuNotebookId(null);
      }}
      className="fixed inset-0 z-50 w-screen h-screen bg-[var(--studio-surround)] flex flex-col md:flex-row overflow-hidden transition-colors duration-150"
    >
      {/* Left Navigation & Folders Rail */}
      <aside className="w-full md:w-[272px] shrink-0 bg-[var(--studio-sidebar)] border-b md:border-b-0 md:border-r border-[var(--studio-border)] flex flex-col max-h-[36vh] md:max-h-full overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--studio-border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <LekhanLogo size={38} />
            <div className="min-w-0">
              <h2 className="leading-none truncate">
                <LekhanWordmark className="text-[22px] font-bold text-zinc-900 dark:text-zinc-50" />
              </h2>
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                {folderCounts.all} {folderCounts.all === 1 ? 'notebook' : 'notebooks'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Back to active note"
            onClick={onClose}
            className="md:hidden px-2.5 py-1.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-xs font-medium text-zinc-700 dark:text-zinc-200"
          >
            Open Note
          </button>
        </div>

          <div className="flex-1 overflow-y-auto vellum-scroll px-3.5 py-4 space-y-5">
            {/* Primary Collections */}
            <nav aria-label="Library collections" className="space-y-1">
              <button
                type="button"
                data-testid="bookshelf-filter-all"
                onClick={() => setFilter('all')}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-xs font-medium transition-colors ${
                  filter === 'all'
                    ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] font-semibold'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutGrid className="w-4 h-4 text-[var(--studio-accent-text)] shrink-0" />
                  <span>All Notebooks</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                  {folderCounts.all}
                </span>
              </button>

              <button
                type="button"
                data-testid="bookshelf-filter-starred"
                onClick={() => setFilter('starred')}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-xs font-medium transition-colors ${
                  filter === 'starred'
                    ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] font-semibold'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Star className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Starred</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                  {folderCounts.starred}
                </span>
              </button>

              <button
                type="button"
                data-testid="bookshelf-filter-bookmarks"
                onClick={() => setFilter('bookmarks')}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-xs font-medium transition-colors ${
                  filter === 'bookmarks'
                    ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] font-semibold'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Bookmark className="w-4 h-4 text-sky-500 shrink-0" />
                  <span>Bookmarks</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                  {folderCounts.bookmarks}
                </span>
              </button>

              <button
                type="button"
                data-testid="bookshelf-filter-pdf"
                onClick={() => setFilter('pdf')}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-xs font-medium transition-colors ${
                  filter === 'pdf'
                    ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] font-semibold'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>PDF Notebooks</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                  {folderCounts.pdf}
                </span>
              </button>

              <button
                type="button"
                data-testid="bookshelf-filter-templates"
                onClick={() => {
                  setCreatorOpen(false);
                  setFilter('templates');
                }}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-xs font-medium transition-colors ${
                  filter === 'templates'
                    ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] font-semibold'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[var(--studio-accent-text)] shrink-0" />
                  <span>Templates &amp; Kits</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                  {NOTEBOOK_PRESETS.length}
                </span>
              </button>

              <button
                type="button"
                data-testid="bookshelf-filter-trash"
                onClick={() => setFilter('trash')}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-xs font-medium transition-colors ${
                  filter === 'trash'
                    ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400 font-semibold'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Trash2 className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>Trash</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                  {folderCounts.trash}
                </span>
              </button>

              {onOpenJournalVault && (
                <button
                  type="button"
                  data-testid="bookshelf-open-journal-vault"
                  onClick={onOpenJournalVault}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-[var(--studio-accent-soft)] hover:text-[var(--studio-accent-text)] transition-colors border border-transparent hover:border-[var(--studio-accent-ring)]"
                >
                  <span className="flex items-center gap-2.5">
                    {isJournalVaultUnlocked ? (
                      <BookHeart className="w-4 h-4 text-[var(--studio-accent-text)] shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-[var(--studio-accent-text)] shrink-0" />
                    )}
                    <span>Private Journal</span>
                  </span>
                  <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500">
                    {isJournalVaultUnlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </button>
              )}
            </nav>

            {/* User Folders */}
            <div className="space-y-2 pt-3 border-t border-[var(--studio-border)]">
              <div className="px-2 flex items-center justify-between gap-2">
                <span className="font-display text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  Folders
                </span>
                <button
                  type="button"
                  data-testid="bookshelf-add-folder-btn"
                  aria-label="New folder"
                  onClick={() => setCreatingFolder((c) => !c)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--studio-accent-text)] hover:bg-[var(--studio-accent-soft)] transition-colors"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
              </div>

              {creatingFolder && (
                <form
                  onSubmit={handleCreateFolderSubmit}
                  className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#19202d] border border-zinc-200 dark:border-white/[0.09] space-y-2"
                >
                  <input
                    type="text"
                    autoFocus
                    data-testid="bookshelf-folder-name-input"
                    aria-label="Folder name"
                    placeholder="Subject or folder name"
                    value={folderDraftName}
                    onChange={(e) => setFolderDraftName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#11151f] border border-zinc-200 dark:border-white/[0.1] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {FOLDER_COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Folder color ${hex}`}
                          onClick={() => setFolderDraftColor(hex)}
                          style={{ backgroundColor: hex }}
                          className={`w-4 h-4 rounded-full transition-transform ${
                            folderDraftColor === hex
                              ? 'scale-110 ring-2 ring-sky-500 ring-offset-1 ring-offset-white dark:ring-offset-[#19202d]'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCreatingFolder(false)}
                        className="px-2 py-1 rounded-md text-[11px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        data-testid="bookshelf-create-folder-submit"
                        className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)]"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {folders.length === 0 && !creatingFolder ? (
                <p className="px-2.5 py-1 text-[11px] text-zinc-400 dark:text-zinc-500">
                  Group subjects like Physics, Work, or Journals into folders.
                </p>
              ) : (
                <div className="space-y-1">
                  {folders.map((folder) => {
                    const isSelected =
                      typeof filter === 'object' && filter.folderId === folder.id;
                    const count = folderCounts.byFolder[folder.id] ?? 0;

                    if (editingFolderId === folder.id) {
                      return (
                        <form
                          key={folder.id}
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (editingFolderName.trim()) {
                              onRenameFolder(folder.id, editingFolderName.trim());
                            }
                            setEditingFolderId(null);
                          }}
                          className="flex items-center gap-1 px-2 py-1"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={editingFolderName}
                            onChange={(e) => setEditingFolderName(e.target.value)}
                            className="flex-1 min-w-0 px-2 py-1 rounded-lg text-xs bg-[var(--studio-card)] border border-[var(--studio-accent)] text-zinc-900 dark:text-zinc-100 focus:outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="Save folder name"
                            className="p-1.5 rounded-lg bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </form>
                      );
                    }

                    return (
                      <div
                        key={folder.id}
                        className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 transition-colors ${
                          isSelected
                            ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] font-semibold'
                            : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <button
                          type="button"
                          data-testid={`bookshelf-folder-${folder.id}`}
                          onClick={() => setFilter({ folderId: folder.id })}
                          className="flex-1 min-w-0 flex items-center gap-2.5 py-1 text-left text-xs"
                        >
                          <Folder
                            className="w-4 h-4 shrink-0"
                            style={{ color: folder.color }}
                          />
                          <span className="truncate">{folder.name}</span>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <span className="group-hover:hidden font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500 pr-1">
                            {count}
                          </span>
                          <button
                            type="button"
                            aria-label={`Rename folder ${folder.name}`}
                            onClick={() => {
                              setEditingFolderId(folder.id);
                              setEditingFolderName(folder.name);
                            }}
                            className="hidden group-hover:flex p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete folder ${folder.name}`}
                            onClick={() => {
                              if (isSelected) setFilter('all');
                              onDeleteFolder(folder.id);
                            }}
                            className="hidden group-hover:flex p-1 rounded-md text-zinc-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Local Storage & Backups */}
            <div
              data-testid="storage-location-section"
              className="space-y-3 pt-3 border-t border-[var(--studio-border)]"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="font-display text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  Storage &amp; Backups
                </span>
                {(storageStatus.backend === 'electron-folder' ||
                  storageStatus.backend === 'browser-folder') && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    <FolderCheck className="w-3.5 h-3.5" />
                    <span>Synced</span>
                  </span>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] space-y-2.5">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-medium text-zinc-800 dark:text-zinc-100">
                    {storageStatus.backend === 'electron-folder' ||
                    storageStatus.backend === 'browser-folder'
                      ? 'Custom Auto-Save Folder'
                      : storageStatus.backend === 'electron-default'
                        ? 'App Default Storage'
                        : 'Browser Local Storage'}
                  </div>
                  {storageStatus.folderLabel ? (
                    <>
                      <p
                        data-testid="storage-folder-path"
                        title={storageStatus.folderLabel}
                        className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 break-all leading-snug"
                      >
                        {storageStatus.folderLabel}
                      </p>
                      <p
                        data-testid="storage-folder-routing-note"
                        className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug"
                      >
                        PDF and .note exports and file pickers start in this folder, while still letting you choose any other location.
                      </p>
                    </>
                  ) : (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                      {storageStatus.previewNotice ??
                        'Choose any folder (such as on your D: drive) to auto-save notebooks and default exports/imports there.'}
                    </p>
                  )}
                </div>

                {storageStatus.needsReconnect && (
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMessage(null);
                      setBusyMessage('Reconnecting storage folder...');
                      try {
                        await onReconnectStorageFolder();
                      } catch (err) {
                        setErrorMessage(
                          err instanceof Error ? err.message : 'Could not reconnect folder.'
                        );
                      } finally {
                        setBusyMessage(null);
                      }
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-700 dark:text-amber-300 transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Reconnect Folder</span>
                  </button>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="choose-storage-folder-btn"
                    onClick={async () => {
                      setErrorMessage(null);
                      if (!storageStatus.canPickFolder) {
                        setErrorMessage(
                          storageStatus.previewNotice ??
                            'Choose Storage Folder is ready in the Windows desktop app (.exe) or standalone Chrome/Edge.'
                        );
                        return;
                      }
                      setBusyMessage('Updating storage folder...');
                      try {
                        await onChooseStorageFolder();
                      } catch (err) {
                        setErrorMessage(
                          err instanceof Error ? err.message : 'Failed to change storage folder.'
                        );
                      } finally {
                        setBusyMessage(null);
                      }
                    }}
                    className="flex-1 min-h-[36px] flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] hover:bg-zinc-100 dark:hover:bg-white/[0.12] text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors"
                  >
                    <FolderCog className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
                    <span className="truncate">
                      {storageStatus.folderLabel && !storageStatus.needsReconnect
                        ? 'Change Folder'
                        : 'Choose Folder'}
                    </span>
                  </button>

                  {storageStatus.canOpenFolder && (
                    <button
                      type="button"
                      aria-label="Open storage folder in Explorer"
                      title="Open folder in File Explorer"
                      onClick={() => void onOpenStorageFolder()}
                      className="p-2 rounded-xl bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] hover:bg-zinc-100 dark:hover:bg-white/[0.12] text-zinc-600 dark:text-zinc-300 transition-colors shrink-0"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {(storageStatus.backend === 'electron-folder' ||
                    storageStatus.backend === 'browser-folder' ||
                    storageStatus.needsReconnect) && (
                    <button
                      type="button"
                      data-testid="reset-storage-folder-btn"
                      aria-label="Reset to default app storage"
                      title="Return to App Default Storage"
                      onClick={async () => {
                        setErrorMessage(null);
                        setBusyMessage('Switching to default storage...');
                        try {
                          await onResetStorageFolder();
                        } finally {
                          setBusyMessage(null);
                        }
                      }}
                      className="p-2 rounded-xl bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 text-zinc-500 dark:text-zinc-400 transition-colors shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    data-testid="drawer-export-note"
                    onClick={() => onExportNoteBackup()}
                    className="min-h-[36px] flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-white dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.1] text-[11px] font-medium whitespace-nowrap text-zinc-800 dark:text-zinc-100 transition-colors"
                  >
                    <FileDown className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>Export .note</span>
                  </button>
                  <button
                    type="button"
                    data-testid="drawer-import-note"
                    onClick={() => {
                      void openDocumentWithFolderPreference(
                        'note',
                        () => backupInputRef.current?.click()
                      ).then((res) => {
                        if (res.status === 'picked') void runImportBackupFile(res.file);
                      });
                    }}
                    className="min-h-[36px] flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-white dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.1] text-[11px] font-medium whitespace-nowrap text-zinc-800 dark:text-zinc-100 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>Import .note</span>
                  </button>
                  <input
                    ref={backupInputRef}
                    type="file"
                    accept=".note,.json,application/json"
                    className="hidden"
                    onChange={handleBackupChange}
                  />
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Bookshelf Cover Grid Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Top Search, Controls & Return Bar */}
          <header className="px-5 sm:px-7 py-3.5 bg-[var(--studio-panel-translucent)] border-b border-[var(--studio-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <button
                type="button"
                data-testid="dashboard-resume-btn"
                aria-label="Back to active note"
                onClick={onClose}
                title={`Open ${activeNotebook.title}`}
                className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--studio-elevated)] hover:opacity-90 border border-[var(--studio-border)] text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
                <span>Resume Note</span>
              </button>

              <div className="relative flex-1 max-w-sm min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  data-testid="bookshelf-search-input"
                  aria-label="Search notebooks or page titles"
                  placeholder="Search notebooks or pages..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl text-xs bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[var(--studio-accent)]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onOpenGlobalSearch && (
                <button
                  type="button"
                  data-testid="bookshelf-global-search-btn"
                  title="Global Search (Ctrl+K)"
                  onClick={onOpenGlobalSearch}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--studio-elevated)] hover:opacity-90 border border-[var(--studio-border)] text-xs font-medium text-zinc-700 dark:text-zinc-200 hidden lg:inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <Search className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
                  <span>Find Notes</span>
                  <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                    Ctrl+K
                  </span>
                </button>
              )}

              <div className="w-40">
                <StudioSelect
                  ariaLabel="Sort notebooks"
                  value={sortBy}
                  options={SORT_OPTIONS}
                  onChange={setSortBy}
                />
              </div>

              <div
                role="group"
                aria-label="Bookshelf layout"
                className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)]"
              >
                <button
                  type="button"
                  aria-label="Cover grid view"
                  aria-pressed={viewLayout === 'grid'}
                  onClick={() => setViewLayout('grid')}
                  className={`p-2 rounded-lg transition-colors ${
                    viewLayout === 'grid'
                      ? 'bg-[var(--studio-card)] text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Compact list view"
                  aria-pressed={viewLayout === 'list'}
                  onClick={() => setViewLayout('list')}
                  className={`p-2 rounded-lg transition-colors ${
                    viewLayout === 'list'
                      ? 'bg-[var(--studio-card)] text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                </button>
              </div>

              <StudioThemePicker
                uiDark={uiDark}
                onToggleUiDark={onToggleUiDark}
                onSetUiDark={onSetUiDark}
                studioTheme={studioTheme}
                onChangeStudioTheme={onChangeStudioTheme}
                isOpen={dashboardThemeOpen}
                onToggleOpen={() => setDashboardThemeOpen((o) => !o)}
                onClose={() => setDashboardThemeOpen(false)}
                testIdPrefix="dashboard-"
              />
            </div>
          </header>

          {/* Main Scrollable Shelf */}
          <div ref={shelfStageRef} className="flex-1 overflow-y-auto vellum-scroll px-5 sm:px-6 py-5 space-y-5">
            {busyMessage && (
              <div className="px-4 py-2.5 rounded-xl bg-[var(--studio-accent-soft)] border border-[var(--studio-accent-ring)] text-xs font-medium text-[var(--studio-accent-text)]">
                {busyMessage}
              </div>
            )}
            {errorMessage && (
              <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300">
                {errorMessage}
              </div>
            )}

            {/* Quick Studio Actions Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                {typeof filter === 'object' && (
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <button
                      type="button"
                      onClick={() => setFilter('all')}
                      className="hover:text-[var(--studio-accent-text)] transition-colors"
                    >
                      All Notebooks
                    </button>
                    <span aria-hidden="true">/</span>
                    <span className="text-zinc-800 dark:text-zinc-200">{activeFilterHeading}</span>
                  </div>
                )}
                <h1 className="font-display text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                  {activeFilterHeading}
                </h1>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {filter === 'templates'
                    ? `${NOTEBOOK_PRESETS.length} curated starter notebooks ready to open and customize`
                    : filter === 'bookmarks'
                      ? `${bookmarkedPages.length} bookmarked ${bookmarkedPages.length === 1 ? 'page' : 'pages'} across ${visibleNotebooks.length} ${visibleNotebooks.length === 1 ? 'notebook' : 'notebooks'}`
                      : filter === 'trash'
                        ? `${visibleNotebooks.length} ${visibleNotebooks.length === 1 ? 'notebook' : 'notebooks'} in Trash · Auto-purged after ${TRASH_RETENTION_DAYS} days`
                        : `${visibleNotebooks.length} ${visibleNotebooks.length === 1 ? 'notebook' : 'notebooks'} shown · Active: ${activeNotebook.title}`}
                </p>
              </div>

              {filter === 'trash' ? (
                <div className="flex items-center gap-2">
                  {folderCounts.trash > 0 && (
                    <button
                      type="button"
                      data-testid="bookshelf-empty-trash-btn"
                      onClick={onEmptyTrash}
                      className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Empty Trash</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--studio-card)] border border-[var(--studio-border)]">
                    <button
                      type="button"
                      onClick={() => setPdfImportTarget('new')}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                        pdfImportTarget === 'new'
                          ? 'bg-zinc-900 dark:bg-white/[0.15] text-white'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      New Note
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfImportTarget('append')}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                        pdfImportTarget === 'append'
                          ? 'bg-zinc-900 dark:bg-white/[0.15] text-white'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      Append
                    </button>
                    <button
                      type="button"
                      data-testid="drawer-import-pdf"
                      onClick={() => {
                        void openDocumentWithFolderPreference(
                          'pdf',
                          () => pdfInputRef.current?.click()
                        ).then((res) => {
                          if (res.status === 'picked') void runImportPdfFile(res.file);
                        });
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--studio-accent-soft)] hover:opacity-90 text-[var(--studio-accent-text)] text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      <span>Import PDF</span>
                    </button>
                    <input
                      ref={pdfInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={handlePdfChange}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setExportPanelOpen((o) => !o)}
                    aria-expanded={exportPanelOpen}
                    className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--studio-card)] border border-[var(--studio-border)] hover:opacity-90 text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors whitespace-nowrap"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
                    <span>Selective PDF Export</span>
                  </button>

                  {filter !== 'templates' && (
                    <button
                      type="button"
                      data-testid="bookshelf-templates-btn"
                      onClick={() => {
                        setCreatorOpen(false);
                        setFilter('templates');
                      }}
                      className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--studio-card)] border border-[var(--studio-border)] hover:border-[var(--studio-accent-ring)] text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
                      <span>Templates</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="bookshelf-new-notebook-btn"
                    onClick={handleOpenCreator}
                    className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Notebook</span>
                  </button>
                </div>
              )}
            </div>

            {/* Selective Page Export Panel */}
            {exportPanelOpen && (
              <section className="p-4 rounded-2xl bg-[var(--studio-card)] border border-[var(--studio-border)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Export Vector PDF — {activeNotebook.title}
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {selectedPageIds.length === 0
                        ? `All ${activeNotebook.pages.length} pages selected`
                        : `${selectedPageIds.length} selected`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedPageIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedPageIds([])}
                        className="text-xs font-medium text-[var(--studio-accent-text)] hover:underline"
                      >
                        Clear Selection
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        setBusyMessage('Building vector PDF...');
                        try {
                          await onExportSelectedPdf(
                            selectedPageIds.length > 0 ? selectedPageIds : undefined
                          );
                        } finally {
                          setBusyMessage(null);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors"
                    >
                      {selectedPageIds.length > 0
                        ? `Export ${selectedPageIds.length} Page(s)`
                        : 'Export Full Notebook PDF'}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeNotebook.pages.map((p, i) => {
                    const picked = selectedPageIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleExportPage(p.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
                          picked
                            ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] font-semibold border-[var(--studio-accent)]'
                            : 'bg-[var(--studio-elevated)] text-zinc-700 dark:text-zinc-300 border-[var(--studio-border)]'
                        }`}
                      >
                        p.{i + 1}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Notebook Studio Creator (Cover + Folder + Paper + Size) */}
            {creatorOpen && filter !== 'trash' && (
              <NotebookCreatorModal
                title={newTitle}
                onChangeTitle={setNewTitle}
                template={newTemplate}
                onChangeTemplate={(tpl) => {
                  setActivePresetForCreator(null);
                  setNewTemplate(tpl);
                }}
                theme={newTheme}
                onChangeTheme={setNewTheme}
                customColor={newCustomColor}
                onChangeCustomColor={setNewCustomColor}
                pageSizeId={newPageSizeId}
                onChangePageSizeId={setNewPageSizeId}
                orientation={newOrientation}
                onChangeOrientation={setNewOrientation}
                coverId={newCoverId}
                onChangeCoverId={setNewCoverId}
                folderId={newFolderId}
                onChangeFolderId={setNewFolderId}
                folders={folders}
                onSubmit={handleCreate}
                onCancel={() => {
                  setActivePresetForCreator(null);
                  setCreatorOpen(false);
                }}
                onBrowseTemplates={() => {
                  setActivePresetForCreator(null);
                  setCreatorOpen(false);
                  setFilter('templates');
                }}
              />
            )}

            {/* Bookmarked Pages Quick-Jump Grid */}
            {filter === 'bookmarks' && bookmarkedPages.length > 0 && (
              <section
                data-testid="bookshelf-bookmarks-grid"
                className="space-y-3"
              >
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Bookmarked Pages
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {bookmarkedPages.map((bm) => {
                    const cov = getCoverPresetById(bm.coverId) ?? resolveNotebookCover({ id: bm.notebookId, defaultTheme: 'pitch-black' });
                    return (
                      <button
                        key={`${bm.notebookId}-${bm.pageId}`}
                        type="button"
                        data-testid={`bookmark-jump-${bm.notebookId}-${bm.pageId}`}
                        onClick={() => {
                          if (onSelectNotebookPage) {
                            onSelectNotebookPage(bm.notebookId, bm.pageId);
                          } else {
                            onSelectNotebook(bm.notebookId);
                          }
                          onClose();
                        }}
                        className="flex items-center gap-3 p-3 rounded-xl bg-[var(--studio-card)] border border-[var(--studio-border)] hover:border-[var(--studio-accent)] text-left transition-colors group"
                      >
                        <span
                          aria-hidden="true"
                          style={{ background: cov.surface }}
                          className="w-3 h-9 rounded-[3px] border border-black/20 dark:border-white/15 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate group-hover:text-[var(--studio-accent-text)] transition-colors">
                            {bm.pageLabel}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate tabular-nums">
                            {bm.notebookTitle} · Page {bm.pageNumber}
                          </div>
                        </div>
                        <Bookmark className="w-4 h-4 text-[var(--studio-accent-text)] shrink-0" fill="currentColor" />
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Ready-Made Templates Gallery */}
            {filter === 'templates' ? (
              <TemplateGallerySection
                searchQuery={searchQuery}
                onUsePreset={handleUsePresetDirect}
                onCustomizePreset={handleCustomizePreset}
              />
            ) : filter === 'trash' ? (
              visibleNotebooks.length === 0 ? (
                <div
                  data-testid="bookshelf-trash-empty"
                  className="py-16 px-4 text-center rounded-2xl border border-dashed border-[var(--studio-border)] bg-[var(--studio-card)]/60 space-y-2"
                >
                  <Trash2 className="w-6 h-6 mx-auto text-zinc-400" />
                  <p className="font-display text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                    Trash is empty
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Notebooks moved to Trash remain recoverable here for {TRASH_RETENTION_DAYS} days.
                  </p>
                </div>
              ) : (
                <div data-testid="bookshelf-trash-list" className="space-y-2.5 pb-6">
                  {visibleNotebooks.map((nb) => {
                    const cover = resolveNotebookCover(nb);
                    const daysLeft = getTrashDaysRemaining(nb.trashedAt ?? Date.now());
                    return (
                      <div
                        key={nb.id}
                        data-testid={`trash-item-${nb.id}`}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--studio-card)] border border-[var(--studio-border)]"
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <div className="w-10 shrink-0 opacity-75">
                            <NotebookCoverArt
                              title=""
                              cover={cover}
                              pageTheme={nb.defaultTheme}
                              customBgColor={nb.defaultCustomBgColor}
                              template={nb.defaultTemplate}
                              compact
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {nb.title}
                            </div>
                            <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
                              {nb.pages.length} {nb.pages.length === 1 ? 'page' : 'pages'} ·{' '}
                              {daysLeft === 0
                                ? 'Expires today'
                                : `Deletes permanently in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid={`bookshelf-restore-${nb.id}`}
                            onClick={() => onRestoreNotebook(nb.id)}
                            className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--studio-accent-soft)] hover:opacity-90 text-[var(--studio-accent-text)] text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`bookshelf-delete-forever-${nb.id}`}
                            onClick={() => onPermanentDeleteNotebook(nb.id)}
                            className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Forever</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : visibleNotebooks.length === 0 ? (
              <div className="py-16 px-4 text-center rounded-2xl border border-dashed border-[var(--studio-border)] bg-[var(--studio-card)]/60 space-y-3">
                <p className="font-display text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  {filter === 'bookmarks' ? 'No bookmarked pages yet' : 'No matching notebooks here'}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {filter === 'bookmarks'
                    ? 'Tap the bookmark icon above any studio page to pin quick references here.'
                    : 'Try clearing your search or create a fresh notebook in this collection.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  {(searchQuery || filter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setFilter('all');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-xs font-medium text-zinc-700 dark:text-zinc-200"
                    >
                      Show All Notes
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenCreator}
                    className="px-4 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold"
                  >
                    Create Notebook
                  </button>
                </div>
              </div>
            ) : viewLayout === 'grid' ? (
              /* Physical 3D Bookshelf Rows */
              <div
                data-testid="bookshelf-cover-grid"
                className="space-y-9 pt-2 pb-8"
              >
                {shelfRows.map((row, rowIdx) => (
                  <div key={`shelf-row-${rowIdx}`} className="relative">
                    {/* Hardcover Books Resting Flush on Shelf Deck */}
                    <div
                      className="grid gap-x-6 px-3 sm:px-4 items-end"
                      style={{
                        gridTemplateColumns: `repeat(${shelfColumns}, minmax(0, 1fr))`,
                      }}
                    >
                      {row.map((nb) => {
                        const isCurrent = nb.id === activeNotebookId;
                        const cover = resolveNotebookCover(nb);
                        const hasPdf = notebookHasPdfPages(nb);

                        return (
                          <div
                            key={nb.id}
                            data-testid={`bookshelf-card-${nb.id}`}
                            className="group relative z-10 translate-y-[2px]"
                          >
                            {/* Soft resting contact shadow directly on the shelf deck */}
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute -bottom-[3px] left-[3%] right-[1%] h-2.5 rounded-full bg-black/45 blur-[4px] opacity-85"
                            />

                            <button
                              type="button"
                              aria-label={`Open notebook ${nb.title}`}
                              onClick={() => {
                                onSelectNotebook(nb.id);
                                onClose();
                              }}
                              className="w-full text-left focus:outline-none block"
                            >
                              <NotebookCoverArt
                                title={nb.title}
                                cover={cover}
                                pageTheme={nb.defaultTheme}
                                customBgColor={nb.defaultCustomBgColor}
                                template={nb.defaultTemplate}
                                hasPdf={hasPdf}
                                pageCount={nb.pages.length}
                                isActive={isCurrent}
                              />
                            </button>

                            {/* Star Toggle on Book Corner */}
                            <button
                              type="button"
                              data-testid={`bookshelf-star-${nb.id}`}
                              aria-label={
                                nb.starred
                                  ? `Unstar notebook ${nb.title}`
                                  : `Star notebook ${nb.title}`
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleStarNotebook(nb.id);
                              }}
                              className={`absolute top-2.5 right-3 z-30 p-1.5 rounded-lg backdrop-blur-sm transition-all ${
                                nb.starred
                                  ? 'bg-black/50 text-amber-400 opacity-100'
                                  : 'bg-black/40 text-white/80 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-amber-300'
                              }`}
                            >
                              <Star
                                className="w-3.5 h-3.5"
                                fill={nb.starred ? 'currentColor' : 'none'}
                              />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Sculpted 3D Bookshelf Plank */}
                    <div
                      aria-hidden="true"
                      data-testid={`bookshelf-plank-${rowIdx}`}
                      className="relative z-0 mx-0.5 rounded-t-[4px] rounded-b-[6px]"
                      style={{
                        boxShadow: 'var(--studio-shelf-shadow)',
                      }}
                    >
                      <div
                        className="h-3 rounded-t-[4px]"
                        style={{
                          background: 'var(--studio-shelf-top)',
                          borderTop: '1px solid var(--studio-shelf-edge)',
                        }}
                      />
                      <div
                        className="h-3 rounded-b-[6px]"
                        style={{
                          background: 'var(--studio-shelf-face)',
                          borderTop: '1px solid var(--studio-shelf-edge)',
                          borderBottom: '1px solid rgba(0,0,0,0.28)',
                        }}
                      />
                    </div>

                    {/* Shelf Nameplate Metadata & Quick Controls Aligned Directly Under Each Book */}
                    <div
                      className="mt-2.5 grid gap-x-6 px-3 sm:px-4"
                      style={{
                        gridTemplateColumns: `repeat(${shelfColumns}, minmax(0, 1fr))`,
                      }}
                    >
                      {row.map((nb) => {
                        const isCurrent = nb.id === activeNotebookId;
                        const folderName = nb.folderId ? folderMap.get(nb.folderId)?.name : undefined;
                        const dateLabel = new Date(nb.updatedAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        });
                        const menuOpen = openMenuNotebookId === nb.id;

                        return (
                          <div
                            key={`${nb.id}-meta`}
                            className="px-0.5 flex items-start justify-between gap-1 min-w-0"
                          >
                            <div className="min-w-0 flex-1">
                              {renamingNotebookId === nb.id ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    if (renamingNotebookTitle.trim()) {
                                      onRenameNotebookById(nb.id, renamingNotebookTitle.trim());
                                    }
                                    setRenamingNotebookId(null);
                                  }}
                                  className="flex items-center gap-1"
                                >
                                  <input
                                    type="text"
                                    autoFocus
                                    value={renamingNotebookTitle}
                                    onChange={(e) => setRenamingNotebookTitle(e.target.value)}
                                    onBlur={() => {
                                      if (renamingNotebookTitle.trim()) {
                                        onRenameNotebookById(nb.id, renamingNotebookTitle.trim());
                                      }
                                      setRenamingNotebookId(null);
                                    }}
                                    className="w-full px-1.5 py-0.5 rounded text-xs bg-zinc-100 dark:bg-[#1e2535] border border-[var(--studio-accent)] text-zinc-900 dark:text-zinc-100 focus:outline-none"
                                  />
                                </form>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectNotebook(nb.id);
                                    onClose();
                                  }}
                                  className="w-full text-left font-display text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 truncate hover:text-[var(--studio-accent-text)] transition-colors"
                                >
                                  {nb.title}
                                </button>
                              )}
                              <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                                <span className="truncate">
                                  {nb.pages.length} {nb.pages.length === 1 ? 'pg' : 'pgs'} · {dateLabel}
                                </span>
                                {isCurrent && (
                                  <span className="font-semibold text-[var(--studio-accent-text)] shrink-0">
                                    Active
                                  </span>
                                )}
                              </div>
                              {folderName &&
                                !(typeof filter === 'object' && filter.folderId === nb.folderId) && (
                                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-400 dark:text-zinc-500 truncate">
                                    <Folder
                                      className="w-3 h-3 shrink-0"
                                      style={{
                                        color: folderMap.get(nb.folderId!)?.color ?? '#38bdf8',
                                      }}
                                    />
                                    <span className="truncate">{folderName}</span>
                                  </div>
                                )}
                            </div>

                            <div className="relative flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                data-testid={`bookshelf-cover-btn-${nb.id}`}
                                aria-label={`Change cover for ${nb.title}`}
                                title="Change Cover"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuNotebookId(null);
                                  setCoverPickerNotebookId(nb.id);
                                }}
                                className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-[var(--studio-accent-text)] hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] transition-colors"
                              >
                                <Palette className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                aria-label={`More actions for ${nb.title}`}
                                aria-expanded={menuOpen}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuNotebookId(menuOpen ? null : nb.id);
                                }}
                                className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] transition-colors"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>

                              {menuOpen && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 bottom-full mb-1.5 w-48 rounded-xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-xl py-1.5 z-30 text-xs"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuNotebookId(null);
                                      setCoverPickerNotebookId(nb.id);
                                    }}
                                    className="w-full px-3 py-1.5 text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2"
                                  >
                                    <Palette className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
                                    <span>Change Cover</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuNotebookId(null);
                                      setRenamingNotebookId(nb.id);
                                      setRenamingNotebookTitle(nb.title);
                                    }}
                                    className="w-full px-3 py-1.5 text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Rename</span>
                                  </button>

                                  {folders.length > 0 && (
                                    <div className="px-3 py-1.5 border-y border-[var(--studio-border)] space-y-1">
                                      <div className="text-[10px] font-medium text-zinc-400">
                                        Move to Folder
                                      </div>
                                      <select
                                        aria-label={`Move ${nb.title} to folder`}
                                        value={nb.folderId ?? ''}
                                        onChange={(e) => {
                                          onUpdateNotebookMeta(nb.id, {
                                            folderId: e.target.value || null,
                                          });
                                          setOpenMenuNotebookId(null);
                                        }}
                                        className="w-full px-2 py-1 rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-xs text-zinc-800 dark:text-zinc-100"
                                      >
                                        <option value="">Unfiled</option>
                                        {folders.map((f) => (
                                          <option key={f.id} value={f.id}>
                                            {f.name}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuNotebookId(null);
                                      onExportNoteBackup(nb.id);
                                    }}
                                    className="w-full px-3 py-1.5 text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2"
                                  >
                                    <FileDown className="w-3.5 h-3.5 text-emerald-500" />
                                    <span>Export .note</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuNotebookId(null);
                                      void onExportSelectedPdf(undefined, nb.id);
                                    }}
                                    className="w-full px-3 py-1.5 text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2"
                                  >
                                    <FileDown className="w-3.5 h-3.5 text-sky-500" />
                                    <span>Export PDF</span>
                                  </button>

                                  <button
                                    type="button"
                                    data-testid={`bookshelf-trash-${nb.id}`}
                                    disabled={folderCounts.all <= 1}
                                    onClick={() => {
                                      setOpenMenuNotebookId(null);
                                      onDeleteNotebook(nb.id);
                                    }}
                                    className="w-full px-3 py-1.5 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-35 flex items-center gap-2"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Move to Trash</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* Compact List View */
              <div className="space-y-2">
                {visibleNotebooks.map((nb) => {
                  const isCurrent = nb.id === activeNotebookId;
                  const cover = resolveNotebookCover(nb);
                  const folderName = nb.folderId ? folderMap.get(nb.folderId)?.name : undefined;
                  const dateLabel = new Date(nb.updatedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  });

                  return (
                    <div
                      key={nb.id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-2xl border transition-colors ${
                        isCurrent
                          ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent-ring)]'
                          : 'bg-[var(--studio-card)] border-[var(--studio-border)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectNotebook(nb.id);
                          onClose();
                        }}
                        className="flex items-center gap-3.5 flex-1 min-w-0 text-left"
                      >
                        <div className="w-10 shrink-0">
                          <NotebookCoverArt
                            title=""
                            cover={cover}
                            pageTheme={nb.defaultTheme}
                            customBgColor={nb.defaultCustomBgColor}
                            template={nb.defaultTemplate}
                            compact
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {nb.title}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
                            {nb.pages.length} {nb.pages.length === 1 ? 'page' : 'pages'} · Updated{' '}
                            {dateLabel}
                            {folderName ? ` · ${folderName}` : ''}
                            {isCurrent ? ' · Active' : ''}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Change cover for ${nb.title}`}
                          title="Change Cover"
                          onClick={() => setCoverPickerNotebookId(nb.id)}
                          className="p-2 rounded-xl text-zinc-500 dark:text-zinc-400 hover:text-[var(--studio-accent-text)] hover:bg-zinc-100 dark:hover:bg-white/[0.07] transition-colors"
                        >
                          <Palette className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={
                            nb.starred
                              ? `Unstar notebook ${nb.title}`
                              : `Star notebook ${nb.title}`
                          }
                          onClick={() => onToggleStarNotebook(nb.id)}
                          className={`p-2 rounded-xl transition-colors ${
                            nb.starred
                              ? 'text-amber-500 bg-amber-500/10'
                              : 'text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.07]'
                          }`}
                        >
                          <Star
                            className="w-4 h-4"
                            fill={nb.starred ? 'currentColor' : 'none'}
                          />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move notebook ${nb.title} to trash`}
                          disabled={folderCounts.all <= 1}
                          onClick={() => onDeleteNotebook(nb.id)}
                          className="p-2 rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 disabled:opacity-25 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Cover Studio Picker Modal for Changing Any Notebook's Cover */}
        <CoverPickerModal
          notebook={coverPickerNotebook}
          onSelectCover={(notebookId, covId) =>
            onUpdateNotebookMeta(notebookId, { coverId: covId })
          }
          onClose={() => setCoverPickerNotebookId(null)}
        />
    </div>
  );
};
