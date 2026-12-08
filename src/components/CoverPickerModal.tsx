import React from 'react';
import { Check, X } from 'lucide-react';
import { Notebook, NotebookCoverId } from '../types/notebook';
import { NOTEBOOK_COVERS, notebookHasPdfPages, resolveNotebookCover } from '../utils/bookshelf';
import { NotebookCoverArt } from './NotebookCoverArt';

interface CoverPickerModalProps {
  notebook: Notebook | null;
  onSelectCover: (notebookId: string, coverId: NotebookCoverId) => void;
  onClose: () => void;
}

export const CoverPickerModal: React.FC<CoverPickerModalProps> = ({
  notebook,
  onSelectCover,
  onClose,
}) => {
  if (!notebook) return null;
  const activeCover = resolveNotebookCover(notebook);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Change cover for ${notebook.title}`}
      data-testid="notebook-cover-picker"
      onClick={onClose}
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
              {notebook.title} · {activeCover.label}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close cover picker"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[175px_1fr] gap-5 items-center">
          <div className="mx-auto w-[150px] sm:w-full">
            <NotebookCoverArt
              title={notebook.title}
              cover={activeCover}
              pageTheme={notebook.defaultTheme}
              customBgColor={notebook.defaultCustomBgColor}
              template={notebook.defaultTemplate}
              hasPdf={notebookHasPdfPages(notebook)}
              pageCount={notebook.pages.length}
            />
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            {NOTEBOOK_COVERS.map((cov) => {
              const selected = activeCover.id === cov.id;
              return (
                <button
                  key={cov.id}
                  type="button"
                  data-testid={`cover-picker-option-${cov.id}`}
                  aria-label={`Set cover ${cov.label}`}
                  aria-pressed={selected}
                  onClick={() => onSelectCover(notebook.id, cov.id)}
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
                      pageTheme={notebook.defaultTheme}
                      customBgColor={notebook.defaultCustomBgColor}
                      template={notebook.defaultTemplate}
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
            Collection: {activeCover.category}
          </span>
          <button
            type="button"
            data-testid="cover-picker-done-btn"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
