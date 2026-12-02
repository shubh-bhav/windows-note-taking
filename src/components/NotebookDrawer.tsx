import React, { useRef, useState } from 'react';
import {
  FileDown,
  FileUp,
  FolderPlus,
  NotebookPen,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Notebook, PageTemplate, PageTheme } from '../types/notebook';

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
    customBgColor?: string
  ) => void;
  onDeleteNotebook: (id: string) => void;
  onImportPdf: (file: File, target: 'new' | 'append') => Promise<void>;
  onExportNoteBackup: () => void;
  onImportNoteBackup: (file: File) => Promise<void>;
  onExportSelectedPdf: (pageIds?: string[]) => Promise<void>;
  activeNotebook: Notebook;
}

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
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newTemplate, setNewTemplate] = useState<PageTemplate>('dotted');
  const [newTheme, setNewTheme] = useState<PageTheme>('pitch-black');
  const [newCustomColor, setNewCustomColor] = useState('#10261e');
  const [pdfImportTarget, setPdfImportTarget] = useState<'new' | 'append'>('new');
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || 'Untitled Notebook';
    onCreateNotebook(title, newTemplate, newTheme, newTheme === 'custom' ? newCustomColor : undefined);
    setNewTitle('');
    onClose();
  };

  const handlePdfChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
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

  const handleBackupChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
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
      className="fixed inset-0 z-50 flex bg-black/55"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-white dark:bg-[#10131a] border-r border-zinc-200 dark:border-white/[0.08] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200/85 dark:border-white/[0.07] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <NotebookPen className="w-4 h-4 text-sky-500" />
            <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
              Notebooks &amp; Documents
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close library drawer"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto vellum-scroll p-5 space-y-6">
          {busyMessage && (
            <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs font-medium text-sky-600 dark:text-sky-300">
              {busyMessage}
            </div>
          )}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-600 dark:text-rose-300">
              {errorMessage}
            </div>
          )}

          {/* Create New Notebook */}
          <section className="space-y-3">
            <h3 className="font-display text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Create Notebook
            </h3>
            <form onSubmit={handleCreate} className="space-y-2.5">
              <input
                type="text"
                placeholder="Notebook title (e.g. Physics Lecture 04)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-sky-500/70"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Default template"
                  value={newTemplate}
                  onChange={(e) => setNewTemplate(e.target.value as PageTemplate)}
                  className="px-2.5 py-2 rounded-xl text-xs bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200"
                >
                  <option value="dotted">Dotted Grid</option>
                  <option value="ruled">Ruled Lines</option>
                  <option value="grid">Square Grid</option>
                  <option value="cornell">Cornell Notes</option>
                  <option value="blank">Blank Page</option>
                </select>
                <select
                  aria-label="Default paper theme"
                  value={newTheme}
                  onChange={(e) => setNewTheme(e.target.value as PageTheme)}
                  className="px-2.5 py-2 rounded-xl text-xs bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200"
                >
                  <option value="pitch-black">Pitch Black</option>
                  <option value="dark-slate">Dark Slate</option>
                  <option value="warm-paper">Warm Paper</option>
                  <option value="pure-white">Pure White</option>
                  <option value="custom">Custom Color...</option>
                </select>
              </div>
              {newTheme === 'custom' && (
                <label className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] cursor-pointer">
                  <span className="text-xs text-zinc-600 dark:text-zinc-300">Page background</span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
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
                className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold transition-colors"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Create Notebook</span>
              </button>
            </form>
          </section>

          {/* PDF Import & .note Backup */}
          <section className="space-y-3 pt-4 border-t border-zinc-200/80 dark:border-white/[0.07]">
            <h3 className="font-display text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              PDF Annotation &amp; Project Backup
            </h3>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-white/[0.04]">
              <button
                type="button"
                onClick={() => setPdfImportTarget('new')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  pdfImportTarget === 'new'
                    ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                Import PDF as New
              </button>
              <button
                type="button"
                onClick={() => setPdfImportTarget('append')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  pdfImportTarget === 'append'
                    ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                Append to Current
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.05] text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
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
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportNoteBackup}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.05] text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
              >
                <FileDown className="w-3.5 h-3.5 text-emerald-500" />
                <span>Export .note</span>
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.05] text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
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

          {/* Selective PDF Export */}
          <section className="space-y-2.5 pt-4 border-t border-zinc-200/80 dark:border-white/[0.07]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Export Current Notebook PDF
              </h3>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                {selectedPageIds.length === 0 ? 'All pages' : `${selectedPageIds.length} selected`}
              </span>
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
                        : 'bg-zinc-100 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-white/[0.08]'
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
              className="w-full py-2 px-4 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              {selectedPageIds.length > 0
                ? `Export ${selectedPageIds.length} Selected Page(s) as PDF`
                : 'Export Full Notebook as Vector PDF'}
            </button>
          </section>

          {/* Stored Notebooks List */}
          <section className="space-y-2.5 pt-4 border-t border-zinc-200/80 dark:border-white/[0.07]">
            <h3 className="font-display text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Saved Local Notebooks ({notebooks.length})
            </h3>
            <div className="space-y-2">
              {notebooks.map((nb) => {
                const isCurrent = nb.id === activeNotebookId;
                const dateLabel = new Date(nb.updatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                });
                return (
                  <div
                    key={nb.id}
                    className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${
                      isCurrent
                        ? 'bg-sky-500/10 border-sky-500/50'
                        : 'bg-zinc-50 dark:bg-white/[0.03] border-zinc-200 dark:border-white/[0.07]'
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
                      <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {nb.title}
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
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 disabled:opacity-25 transition-colors"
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
