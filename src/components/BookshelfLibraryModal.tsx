import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FileDown,
  FileText,
  FileUp,
  Folder,
  FolderCheck,
  FolderCog,
  FolderOpen,
  FolderPlus,
  Grid3x3,
  LayoutGrid,
  LayoutList,
  LayoutTemplate,
  MoreVertical,
  NotebookPen,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Rows3,
  Search,
  Square,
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
  NOTEBOOK_COVERS,
  chunkNotebooksIntoShelves,
  computeFolderCounts,
  filterAndSortNotebooks,
  getShelfColumnsForWidth,
  notebookHasPdfPages,
  resolveNotebookCover,
} from '../utils/bookshelf';
import {
  PAGE_SIZE_PRESETS,
  PageOrientation,
  PageSizeId,
  formatPageSizeSummary,
  getDimensionsForPreset,
  getPresetById,
} from '../utils/pageSizes';
import { StorageLocationStatus, openDocumentWithFolderPreference } from '../utils/storage';
import { NotebookCoverArt } from './NotebookCoverArt';
import { StudioSelect, StudioSelectOption } from './StudioSelect';
import { StudioThemePicker } from './StudioThemePicker';

interface BookshelfLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  notebooks: Notebook[];
  activeNotebookId: string;
  activeNotebook: Notebook;
  folders: NotebookFolder[];
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: (
    title: string,
    template: PageTemplate,
    theme: PageTheme,
    customBgColor?: string,
    pageSize?: { width: number; height: number },
    coverId?: NotebookCoverId,
    folderId?: string | null
  ) => void;
  onRenameNotebookById: (id: string, title: string) => void;
  onToggleStarNotebook: (id: string) => void;
  onUpdateNotebookMeta: (
    id: string,
    patch: { folderId?: string | null; coverId?: NotebookCoverId }
  ) => void;
  onDeleteNotebook: (id: string) => void;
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
}

const TEMPLATE_OPTIONS: Array<StudioSelectOption<PageTemplate>> = [
  { value: 'dotted', label: 'Dotted Grid', icon: <Grid3x3 className="w-3.5 h-3.5" /> },
  { value: 'ruled', label: 'Ruled Lines', icon: <Rows3 className="w-3.5 h-3.5" /> },
  { value: 'grid', label: 'Square Grid', icon: <Grid3x3 className="w-3.5 h-3.5" /> },
  { value: 'cornell', label: 'Cornell Notes', icon: <LayoutTemplate className="w-3.5 h-3.5" /> },
  { value: 'blank', label: 'Blank Page', icon: <Square className="w-3.5 h-3.5" /> },
];

const SORT_OPTIONS: Array<StudioSelectOption<BookshelfSort>> = [
  { value: 'updated', label: 'Recently Edited' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'pages', label: 'Most Pages' },
];

const PageAspectGlyph: React.FC<{ ratio: number }> = ({ ratio }) => {
  const w = ratio >= 1 ? 13 : Math.max(7, Math.round(13 * ratio));
  const h = ratio >= 1 ? Math.max(7, Math.round(13 / ratio)) : 13;
  return (
    <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
      <rect
        x={(16 - w) / 2}
        y={(16 - h) / 2}
        width={w}
        height={h}
        rx="1.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
      />
    </svg>
  );
};

export const BookshelfLibraryModal: React.FC<BookshelfLibraryModalProps> = ({
  isOpen,
  onClose,
  notebooks,
  activeNotebookId,
  activeNotebook,
  folders,
  onSelectNotebook,
  onCreateNotebook,
  onRenameNotebookById,
  onToggleStarNotebook,
  onUpdateNotebookMeta,
  onDeleteNotebook,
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
}) => {
  const [filter, setFilter] = useState<BookshelfFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<BookshelfSort>('updated');
  const [viewLayout, setViewLayout] = useState<'grid' | 'list'>('grid');
  const [dashboardThemeOpen, setDashboardThemeOpen] = useState(false);

  const [creatorOpen, setCreatorOpen] = useState(false);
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
      filterAndSortNotebooks(notebooks, {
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

  const themeOptions = useMemo<Array<StudioSelectOption<PageTheme>>>(
    () => [
      { value: 'pitch-black', label: 'Pitch Black', swatch: '#07090d' },
      { value: 'dark-slate', label: 'Dark Slate', swatch: '#131926' },
      { value: 'warm-paper', label: 'Warm Paper', swatch: '#fbf6ec' },
      { value: 'pure-white', label: 'Pure White', swatch: '#ffffff' },
      {
        value: 'custom',
        label: 'Custom Color...',
        swatch:
          newTheme === 'custom'
            ? newCustomColor
            : 'conic-gradient(from 90deg, #38bdf8, #a855f7, #f43f5e, #f59e0b, #10b981, #38bdf8)',
      },
    ],
    [newTheme, newCustomColor]
  );

  const pageSizeOptions = useMemo<Array<StudioSelectOption<PageSizeId>>>(
    () =>
      PAGE_SIZE_PRESETS.map((preset) => {
        const dims = getDimensionsForPreset(preset.id);
        return {
          value: preset.id,
          label: preset.label,
          hint: preset.dimensionHint,
          icon: <PageAspectGlyph ratio={dims.width / dims.height} />,
        };
      }),
    []
  );

  const folderSelectOptions = useMemo<Array<StudioSelectOption<string>>>(
    () => [
      { value: '', label: 'Unfiled (All Notes)' },
      ...folders.map((f) => ({
        value: f.id,
        label: f.name,
        swatch: f.color,
      })),
    ],
    [folders]
  );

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

  const selectedPreset = getPresetById(newPageSizeId);
  const resolvedDims = getDimensionsForPreset(newPageSizeId, newOrientation);
  const activeCoverPreset =
    NOTEBOOK_COVERS.find((c) => c.id === newCoverId) ?? NOTEBOOK_COVERS[0];
  const coverPickerNotebook = coverPickerNotebookId
    ? notebooks.find((n) => n.id === coverPickerNotebookId) ?? null
    : null;

  const activeFilterHeading =
    filter === 'all'
      ? 'All Notebooks'
      : filter === 'starred'
        ? 'Starred Notebooks'
        : filter === 'pdf'
          ? 'PDF Notebooks'
          : folderMap.get(filter.folderId)?.name ?? 'Folder';

  const handleOpenCreator = () => {
    setNewFolderId(typeof filter === 'object' ? filter.folderId : '');
    setCreatorOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || 'Untitled Notebook';
    onCreateNotebook(
      title,
      newTemplate,
      newTheme,
      newTheme === 'custom' ? newCustomColor : undefined,
      resolvedDims,
      newCoverId,
      newFolderId || null
    );
    setNewTitle('');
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
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--studio-accent-soft)] border border-[var(--studio-accent-ring)] flex items-center justify-center shrink-0">
              <NotebookPen className="w-4 h-4 text-[var(--studio-accent-text)]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                Vellum Note
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {notebooks.length} {notebooks.length === 1 ? 'notebook' : 'notebooks'}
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
                    className="min-h-[36px] flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-white dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.1] text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors"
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
                    className="min-h-[36px] flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-white dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.1] text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors"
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
                  {visibleNotebooks.length}{' '}
                  {visibleNotebooks.length === 1 ? 'notebook' : 'notebooks'} shown · Active:{' '}
                  {activeNotebook.title}
                </p>
              </div>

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
            {creatorOpen && (
              <section
                data-testid="bookshelf-creator-panel"
                className="p-5 rounded-2xl bg-[var(--studio-card)] border border-[var(--studio-accent-ring)] shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Create New Notebook
                  </h3>
                  <button
                    type="button"
                    aria-label="Cancel notebook creation"
                    onClick={() => setCreatorOpen(false)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleCreate} className="grid grid-cols-1 lg:grid-cols-[170px_1fr] gap-5 items-start">
                  <div className="mx-auto w-[140px] lg:w-full">
                    <NotebookCoverArt
                      title={newTitle.trim() || 'Untitled Notebook'}
                      cover={activeCoverPreset}
                      pageTheme={newTheme}
                      customBgColor={newCustomColor}
                      template={newTemplate}
                      pageCount={1}
                    />
                  </div>

                  <div className="space-y-3.5 min-w-0">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        autoFocus
                        data-testid="bookshelf-new-title-input"
                        aria-label="New notebook title"
                        placeholder="Notebook title (e.g. Organic Chemistry)"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="w-full min-h-[40px] px-3.5 py-2 rounded-xl text-sm bg-zinc-100/90 dark:bg-[#1b2130] border border-zinc-200 dark:border-white/[0.09] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-sky-500"
                      />
                      <StudioSelect
                        ariaLabel="Assign folder"
                        testId="bookshelf-new-folder-select"
                        value={newFolderId}
                        options={folderSelectOptions}
                        onChange={setNewFolderId}
                      />
                    </div>

                    {/* Cover Swatches */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          Hardcover Style · {activeCoverPreset.label}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                          {activeCoverPreset.category}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                        {NOTEBOOK_COVERS.map((cov) => {
                          const selected = cov.id === newCoverId;
                          return (
                            <button
                              key={cov.id}
                              type="button"
                              data-testid={`cover-option-${cov.id}`}
                              aria-label={`Cover style ${cov.label}`}
                              aria-pressed={selected}
                              title={cov.label}
                              onClick={() => setNewCoverId(cov.id)}
                              className={`relative rounded-lg p-1 transition-all ${
                                selected
                                  ? 'ring-2 ring-[var(--studio-accent)] bg-[var(--studio-accent-soft)] scale-105'
                                  : 'hover:scale-105 opacity-90 hover:opacity-100'
                              }`}
                            >
                              <div className="w-full">
                                <NotebookCoverArt
                                  title=""
                                  cover={cov}
                                  pageTheme={newTheme}
                                  customBgColor={newCustomColor}
                                  template={newTemplate}
                                  compact
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <StudioSelect
                        ariaLabel="Default template"
                        label="Template"
                        testId="library-template-select"
                        value={newTemplate}
                        options={TEMPLATE_OPTIONS}
                        onChange={setNewTemplate}
                      />
                      <StudioSelect
                        ariaLabel="Default paper theme"
                        label="Paper"
                        testId="library-theme-select"
                        value={newTheme}
                        options={themeOptions}
                        onChange={setNewTheme}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          Page Size
                        </span>
                        <span
                          data-testid="library-size-readout"
                          className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500"
                        >
                          {formatPageSizeSummary(resolvedDims.width, resolvedDims.height)}
                        </span>
                      </div>
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <div className="flex-1 min-w-[180px]">
                          <StudioSelect
                            ariaLabel="Default page size"
                            testId="library-size-select"
                            value={newPageSizeId}
                            options={pageSizeOptions}
                            onChange={(id) => {
                              setNewPageSizeId(id);
                              setNewOrientation(getPresetById(id).defaultOrientation);
                            }}
                          />
                        </div>
                        <div
                          role="group"
                          aria-label="New notebook page orientation"
                          className="flex items-center gap-0.5 p-0.5 rounded-xl bg-zinc-100/90 dark:bg-[#1b2130] border border-zinc-200 dark:border-white/[0.09] shrink-0"
                        >
                          <button
                            type="button"
                            data-testid="library-orientation-portrait"
                            aria-label="Portrait orientation"
                            aria-pressed={!selectedPreset.isSquare && newOrientation === 'portrait'}
                            disabled={selectedPreset.isSquare}
                            onClick={() => setNewOrientation('portrait')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-35 ${
                              !selectedPreset.isSquare && newOrientation === 'portrait'
                                ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                                : 'text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            Portrait
                          </button>
                          <button
                            type="button"
                            data-testid="library-orientation-landscape"
                            aria-label="Landscape orientation"
                            aria-pressed={!selectedPreset.isSquare && newOrientation === 'landscape'}
                            disabled={selectedPreset.isSquare}
                            onClick={() => setNewOrientation('landscape')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-35 ${
                              !selectedPreset.isSquare && newOrientation === 'landscape'
                                ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                                : 'text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            Landscape
                          </button>
                        </div>
                      </div>
                    </div>

                    {newTheme === 'custom' && (
                      <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-100/90 dark:bg-[#1b2130] border border-zinc-200 dark:border-white/[0.09] cursor-pointer">
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
                          Custom page color
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="text-xs font-mono tabular-nums text-zinc-500">
                            {newCustomColor}
                          </span>
                          <input
                            type="color"
                            aria-label="New notebook custom page color"
                            value={newCustomColor}
                            onChange={(e) => setNewCustomColor(e.target.value)}
                            className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                          />
                        </span>
                      </label>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setCreatorOpen(false)}
                        className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        data-testid="bookshelf-create-submit-btn"
                        className="min-h-[40px] flex items-center gap-2 px-5 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold shadow-sm transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Create &amp; Open</span>
                      </button>
                    </div>
                  </div>
                </form>
              </section>
            )}

            {/* Empty State */}
            {visibleNotebooks.length === 0 ? (
              <div className="py-16 px-4 text-center rounded-2xl border border-dashed border-[var(--studio-border)] bg-[var(--studio-card)]/60 space-y-3">
                <p className="font-display text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  No matching notebooks here
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Try clearing your search or create a fresh notebook in this collection.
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
                                    disabled={notebooks.length <= 1}
                                    onClick={() => {
                                      setOpenMenuNotebookId(null);
                                      onDeleteNotebook(nb.id);
                                    }}
                                    className="w-full px-3 py-1.5 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-35 flex items-center gap-2"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete</span>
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
                          aria-label={`Delete notebook ${nb.title}`}
                          disabled={notebooks.length <= 1}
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
        {coverPickerNotebook && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Change cover for ${coverPickerNotebook.title}`}
            data-testid="notebook-cover-picker"
            onClick={() => setCoverPickerNotebookId(null)}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[680px] rounded-2xl bg-[var(--studio-popover-bg)] border border-[var(--studio-border)] shadow-[0_28px_70px_-16px_rgba(0,0,0,0.65)] p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    Change Notebook Cover
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {coverPickerNotebook.title} · {resolveNotebookCover(coverPickerNotebook).label}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close cover picker"
                  onClick={() => setCoverPickerNotebookId(null)}
                  className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[175px_1fr] gap-5 items-center">
                <div className="mx-auto w-[150px] sm:w-full">
                  <NotebookCoverArt
                    title={coverPickerNotebook.title}
                    cover={resolveNotebookCover(coverPickerNotebook)}
                    pageTheme={coverPickerNotebook.defaultTheme}
                    customBgColor={coverPickerNotebook.defaultCustomBgColor}
                    template={coverPickerNotebook.defaultTemplate}
                    hasPdf={notebookHasPdfPages(coverPickerNotebook)}
                    pageCount={coverPickerNotebook.pages.length}
                  />
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  {NOTEBOOK_COVERS.map((cov) => {
                    const selected = resolveNotebookCover(coverPickerNotebook).id === cov.id;
                    return (
                      <button
                        key={cov.id}
                        type="button"
                        data-testid={`cover-picker-option-${cov.id}`}
                        aria-label={`Set cover ${cov.label}`}
                        aria-pressed={selected}
                        onClick={() => {
                          onUpdateNotebookMeta(coverPickerNotebook.id, { coverId: cov.id });
                        }}
                        className={`group relative flex flex-col items-center gap-1.5 p-2 rounded-xl border text-center transition-all ${
                          selected
                            ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)] ring-1 ring-[var(--studio-accent-ring)]'
                            : 'bg-[var(--studio-elevated)]/70 hover:bg-[var(--studio-elevated)] border-[var(--studio-border)]'
                        }`}
                      >
                        <div className="relative w-12">
                          <NotebookCoverArt
                            title=""
                            cover={cov}
                            pageTheme={coverPickerNotebook.defaultTheme}
                            customBgColor={coverPickerNotebook.defaultCustomBgColor}
                            template={coverPickerNotebook.defaultTemplate}
                            compact
                          />
                          {selected && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-1.5 -right-1.5 z-30 w-4 h-4 rounded-full bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] flex items-center justify-center shadow"
                            >
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-medium leading-tight text-zinc-800 dark:text-zinc-200 line-clamp-1">
                          {cov.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--studio-border)]">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 capitalize">
                  Collection: {resolveNotebookCover(coverPickerNotebook).category}
                </span>
                <button
                  type="button"
                  data-testid="cover-picker-done-btn"
                  onClick={() => setCoverPickerNotebookId(null)}
                  className="px-4 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
};
