import React, { useMemo, useRef, useState } from 'react';
import {
  FileDown,
  FileUp,
  FolderCheck,
  FolderCog,
  FolderOpen,
  FolderPlus,
  Grid3x3,
  LayoutTemplate,
  NotebookPen,
  RotateCcw,
  Rows3,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Notebook, PageTemplate, PageTheme } from '../types/notebook';
import { StorageLocationStatus, openDocumentWithFolderPreference } from '../utils/storage';
import {
  PAGE_SIZE_PRESETS,
  PageOrientation,
  PageSizeId,
  formatPageSizeSummary,
  getDimensionsForPreset,
  getPresetById,
} from '../utils/pageSizes';
import { StudioSelect, StudioSelectOption } from './StudioSelect';

interface NotebookDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notebooks: Notebook[];
  activeNotebookId: string;
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: (
    title: string,
    template: PageTemplate,
    theme: PageTheme,
    customBgColor?: string,
    pageSize?: { width: number; height: number }
  ) => void;
  onDeleteNotebook: (id: string) => void;
  onImportPdf: (file: File, target: 'new' | 'append') => Promise<void>;
  onExportNoteBackup: () => void;
  onImportNoteBackup: (file: File) => Promise<void>;
  onExportSelectedPdf: (pageIds?: string[]) => Promise<void>;
  activeNotebook: Notebook;
  storageStatus: StorageLocationStatus;
  onChooseStorageFolder: () => Promise<void>;
  onReconnectStorageFolder: () => Promise<void>;
  onResetStorageFolder: () => Promise<void>;
  onOpenStorageFolder: () => Promise<void>;
}

const TEMPLATE_OPTIONS: Array<StudioSelectOption<PageTemplate>> = [
  { value: 'dotted', label: 'Dotted Grid', icon: <Grid3x3 className="w-3.5 h-3.5" /> },
  { value: 'ruled', label: 'Ruled Lines', icon: <Rows3 className="w-3.5 h-3.5" /> },
  { value: 'grid', label: 'Square Grid', icon: <Grid3x3 className="w-3.5 h-3.5" /> },
  { value: 'cornell', label: 'Cornell Notes', icon: <LayoutTemplate className="w-3.5 h-3.5" /> },
  { value: 'blank', label: 'Blank Page', icon: <Square className="w-3.5 h-3.5" /> },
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

export const NotebookDrawer: React.FC<NotebookDrawerProps> = ({
  isOpen,
  onClose,
  notebooks,
  activeNotebookId,
  onSelectNotebook,
  onCreateNotebook,
  onDeleteNotebook,
  onImportPdf,
  onExportNoteBackup,
  onImportNoteBackup,
  onExportSelectedPdf,
  activeNotebook,
  storageStatus,
  onChooseStorageFolder,
  onReconnectStorageFolder,
  onResetStorageFolder,
  onOpenStorageFolder,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newTemplate, setNewTemplate] = useState<PageTemplate>('dotted');
  const [newTheme, setNewTheme] = useState<PageTheme>('pitch-black');
  const [newCustomColor, setNewCustomColor] = useState('#10261e');
  const [newPageSizeId, setNewPageSizeId] = useState<PageSizeId>('letter');
  const [newOrientation, setNewOrientation] = useState<PageOrientation>('portrait');
  const [pdfImportTarget, setPdfImportTarget] = useState<'new' | 'append'>('new');
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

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

  const selectedPreset = getPresetById(newPageSizeId);
  const resolvedDims = getDimensionsForPreset(newPageSizeId, newOrientation);

  if (!isOpen) return null;

  const handleSelectSizePreset = (id: PageSizeId) => {
    setNewPageSizeId(id);
    const preset = getPresetById(id);
    setNewOrientation(preset.defaultOrientation);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || 'Untitled Notebook';
    onCreateNotebook(
      title,
      newTemplate,
      newTheme,
      newTheme === 'custom' ? newCustomColor : undefined,
      resolvedDims
    );
    setNewTitle('');
    onClose();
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
      role="dialog"
      aria-modal="true"
      aria-label="Notebook Library and PDF Workflow"
      data-testid="library-drawer"
      className="fixed inset-0 z-50 flex bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] h-full bg-white dark:bg-[#10131a] border-r border-zinc-200 dark:border-white/[0.08] shadow-[20px_0_50px_-12px_rgba(0,0,0,0.55)] flex flex-col overflow-hidden"
      >
        {/* Studio Drawer Header */}
        <div className="px-5 py-4 border-b border-zinc-200/85 dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <NotebookPen className="w-4 h-4 text-sky-500 shrink-0" />
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="font-display text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                Notebooks &amp; Library
              </h2>
              <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">
                · {notebooks.length}
              </span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close library drawer"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.07] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto vellum-scroll px-5 py-5 space-y-6">
          {busyMessage && (
            <div className="px-3.5 py-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs font-medium text-sky-700 dark:text-sky-300">
              {busyMessage}
            </div>
          )}
          {errorMessage && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300">
              {errorMessage}
            </div>
          )}

          {/* Create New Notebook */}
          <section className="space-y-3">
            <h3 className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              New Notebook
            </h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                type="text"
                aria-label="New notebook title"
                placeholder="Notebook title (e.g. Physics Lecture 04)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-zinc-100/90 dark:bg-[#171b24] border border-zinc-200/90 dark:border-white/[0.09] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-sky-500/70 focus:ring-2 focus:ring-sky-500/20 transition-colors"
              />

              <div className="grid grid-cols-2 gap-2.5">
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
                <div className="flex items-center gap-2">
                  <StudioSelect
                    ariaLabel="Default page size"
                    testId="library-size-select"
                    value={newPageSizeId}
                    options={pageSizeOptions}
                    onChange={handleSelectSizePreset}
                  />
                  <div
                    role="group"
                    aria-label="New notebook page orientation"
                    className="flex items-center gap-0.5 p-0.5 rounded-xl bg-zinc-100/90 dark:bg-[#171b24] border border-zinc-200/90 dark:border-white/[0.09] shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="library-orientation-portrait"
                      aria-label="Portrait orientation"
                      aria-pressed={!selectedPreset.isSquare && newOrientation === 'portrait'}
                      disabled={selectedPreset.isSquare}
                      onClick={() => setNewOrientation('portrait')}
                      title="Portrait"
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-35 ${
                        !selectedPreset.isSquare && newOrientation === 'portrait'
                          ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      <svg viewBox="0 0 14 14" className="w-3 h-3" aria-hidden="true">
                        <rect x="3.25" y="1.5" width="7.5" height="11" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.35" />
                      </svg>
                      <span>Port</span>
                    </button>
                    <button
                      type="button"
                      data-testid="library-orientation-landscape"
                      aria-label="Landscape orientation"
                      aria-pressed={!selectedPreset.isSquare && newOrientation === 'landscape'}
                      disabled={selectedPreset.isSquare}
                      onClick={() => setNewOrientation('landscape')}
                      title="Landscape"
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-35 ${
                        !selectedPreset.isSquare && newOrientation === 'landscape'
                          ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      <svg viewBox="0 0 14 14" className="w-3 h-3" aria-hidden="true">
                        <rect x="1.5" y="3.25" width="11" height="7.5" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.35" />
                      </svg>
                      <span>Land</span>
                    </button>
                  </div>
                </div>
              </div>

              {newTheme === 'custom' && (
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-100/90 dark:bg-[#171b24] border border-zinc-200/90 dark:border-white/[0.09] cursor-pointer">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    Custom page color
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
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

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold shadow-sm transition-colors"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Create Notebook</span>
              </button>
            </form>
          </section>

          {/* PDF Import & Project Backup */}
          <section className="space-y-3 pt-5 border-t border-zinc-200/80 dark:border-white/[0.08]">
            <h3 className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              Documents &amp; Backups
            </h3>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-[#171b24] border border-zinc-200/70 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => setPdfImportTarget('new')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  pdfImportTarget === 'new'
                    ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                Import as New
              </button>
              <button
                type="button"
                onClick={() => setPdfImportTarget('append')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  pdfImportTarget === 'append'
                    ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                Append to Current
              </button>
            </div>

            <button
              type="button"
              data-testid="drawer-import-pdf"
              onClick={() => {
                void openDocumentWithFolderPreference('pdf', () => pdfInputRef.current?.click()).then(
                  (res) => {
                    if (res.status === 'picked') void runImportPdfFile(res.file);
                  }
                );
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-50 dark:bg-[#171b24] border border-zinc-200 dark:border-white/[0.09] hover:bg-zinc-100 dark:hover:bg-[#1d222e] text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors"
            >
              <FileUp className="w-4 h-4 text-sky-500" />
              <span>Import PDF Document</span>
            </button>
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={handlePdfChange}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="drawer-export-note"
                onClick={onExportNoteBackup}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-50 dark:bg-[#171b24] border border-zinc-200 dark:border-white/[0.09] hover:bg-zinc-100 dark:hover:bg-[#1d222e] text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors"
              >
                <FileDown className="w-3.5 h-3.5 text-emerald-500" />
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
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-50 dark:bg-[#171b24] border border-zinc-200 dark:border-white/[0.09] hover:bg-zinc-100 dark:hover:bg-[#1d222e] text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-amber-500" />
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
          </section>

          {/* Storage Location (Desktop & Folder Auto-Save) */}
          <section
            data-testid="storage-location-section"
            className="space-y-3 pt-5 border-t border-zinc-200/80 dark:border-white/[0.08]"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                Storage Folder
              </h3>
              {(storageStatus.backend === 'electron-folder' ||
                storageStatus.backend === 'browser-folder') && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <FolderCheck className="w-3.5 h-3.5" />
                  <span>Auto-Saving</span>
                </span>
              )}
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#171b24] border border-zinc-200/90 dark:border-white/[0.08] space-y-2.5">
              <div className="space-y-0.5 min-w-0">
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
                      className="pt-1 text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug"
                    >
                      PDF and .note exports and file pickers start in this folder, while still letting you choose any other location.
                    </p>
                  </>
                ) : (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                    {storageStatus.previewNotice ??
                      'Choose any folder (such as on your D: drive) to auto-save notebooks and open or export files there by default.'}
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
                        err instanceof Error ? err.message : 'Could not reconnect storage folder.'
                      );
                    } finally {
                      setBusyMessage(null);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-700 dark:text-amber-300 transition-colors"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Reconnect Folder Permission</span>
                </button>
              )}

              <div className="flex items-center gap-2">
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
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] hover:bg-zinc-100 dark:hover:bg-white/[0.12] text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors"
                >
                  <FolderCog className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  <span>
                    {storageStatus.folderLabel && !storageStatus.needsReconnect
                      ? 'Change Folder'
                      : 'Choose Storage Folder'}
                  </span>
                </button>

                {storageStatus.canOpenFolder && (
                  <button
                    type="button"
                    aria-label="Open storage folder in Explorer"
                    title="Open folder in File Explorer"
                    onClick={() => void onOpenStorageFolder()}
                    className="p-2 rounded-lg bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] hover:bg-zinc-100 dark:hover:bg-white/[0.12] text-zinc-600 dark:text-zinc-300 transition-colors shrink-0"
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
                    className="p-2 rounded-lg bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 text-zinc-500 dark:text-zinc-400 transition-colors shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Selective PDF Export */}
          <section className="space-y-3 pt-5 border-t border-zinc-200/80 dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                Export Current Notebook PDF
              </h3>
              <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                <span>
                  {selectedPageIds.length === 0 ? 'All pages' : `${selectedPageIds.length} selected`}
                </span>
                {selectedPageIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedPageIds([])}
                    className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
                  >
                    Reset
                  </button>
                )}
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
                        ? 'bg-sky-500 text-slate-950 font-semibold border-sky-500'
                        : 'bg-zinc-100 dark:bg-[#171b24] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/20'
                    }`}
                  >
                    p.{i + 1}
                  </button>
                );
              })}
            </div>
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
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              {selectedPageIds.length > 0
                ? `Export ${selectedPageIds.length} Selected Page(s) as PDF`
                : 'Export Full Notebook as Vector PDF'}
            </button>
          </section>

          {/* Stored Notebooks List */}
          <section className="space-y-3 pt-5 border-t border-zinc-200/80 dark:border-white/[0.08]">
            <h3 className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              Saved Notebooks ({notebooks.length})
            </h3>
            <div className="space-y-1.5">
              {notebooks.map((nb) => {
                const isCurrent = nb.id === activeNotebookId;
                const dateLabel = new Date(nb.updatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                });
                return (
                  <div
                    key={nb.id}
                    className={`group flex items-center justify-between p-3 rounded-xl border transition-colors ${
                      isCurrent
                        ? 'bg-sky-500/10 border-sky-500/45'
                        : 'bg-zinc-50 dark:bg-[#171b24] border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.16]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNotebook(nb.id);
                        onClose();
                      }}
                      className="flex-1 text-left min-w-0 pr-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {nb.title}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400 shrink-0">
                            · Open
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                        {nb.pages.length} {nb.pages.length === 1 ? 'page' : 'pages'} · Updated {dateLabel}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete notebook ${nb.title}`}
                      disabled={notebooks.length <= 1}
                      onClick={() => onDeleteNotebook(nb.id)}
                      className="p-1.5 rounded-lg text-zinc-400 dark:text-zinc-500 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-25 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
