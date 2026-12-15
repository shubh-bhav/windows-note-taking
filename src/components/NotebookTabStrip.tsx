import React from 'react';
import { Lock, Plus, X } from 'lucide-react';
import { Notebook } from '../types/notebook';
import { resolveNotebookCover } from '../utils/bookshelf';

interface NotebookTabStripProps {
  openNotebooks: Notebook[];
  activeNotebookId: string;
  onSelectTab: (notebookId: string) => void;
  onCloseTab: (notebookId: string) => void;
  onOpenBookshelf: () => void;
  isJournalVaultUnlocked?: boolean;
  onLockJournalVault?: () => void;
}

export const NotebookTabStrip: React.FC<NotebookTabStripProps> = ({
  openNotebooks,
  activeNotebookId,
  onSelectTab,
  onCloseTab,
  onOpenBookshelf,
  isJournalVaultUnlocked = false,
  onLockJournalVault,
}) => {
  if (openNotebooks.length === 0) return null;

  return (
    <div
      role="tablist"
      aria-label="Open notebooks"
      data-testid="notebook-tab-strip"
      className="h-9 px-2.5 sm:px-3.5 bg-zinc-100/90 dark:bg-[#111216]/95 border-b border-zinc-200/80 dark:border-white/[0.06] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0 select-none transition-colors duration-150"
    >
      {openNotebooks.map((nb) => {
        const isActive = nb.id === activeNotebookId;
        const cover = resolveNotebookCover(nb);
        return (
          <div
            key={nb.id}
            role="tab"
            aria-selected={isActive}
            data-testid={`notebook-tab-${nb.id}`}
            onClick={() => onSelectTab(nb.id)}
            className={`group relative h-[30px] pl-2.5 pr-1.5 rounded-t-md flex items-center gap-2 cursor-pointer shrink-0 max-w-[200px] border transition-colors ${
              isActive
                ? 'bg-white dark:bg-[#1b1c22] text-zinc-900 dark:text-zinc-100 border-zinc-200/90 dark:border-white/[0.1] border-b-transparent shadow-[0_-1px_4px_rgba(0,0,0,0.04)]'
                : 'bg-transparent hover:bg-zinc-200/60 dark:hover:bg-white/[0.05] text-zinc-600 dark:text-zinc-400 border-transparent'
            }`}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-full bg-[var(--studio-accent-solid)]"
              />
            )}
            {nb.isPrivateJournal ? (
              <Lock
                aria-hidden="true"
                size={11}
                className="text-[var(--studio-accent-text)] shrink-0"
              />
            ) : (
              <span
                aria-hidden="true"
                style={{ background: cover.surface }}
                className="w-2 h-3 rounded-[2px] border border-black/20 dark:border-white/15 shrink-0"
              />
            )}
            <span className="text-[12px] font-medium truncate whitespace-nowrap">
              {nb.title}
            </span>
            {openNotebooks.length > 1 && (
              <button
                type="button"
                aria-label={`Close ${nb.title} tab`}
                title={`Close ${nb.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(nb.id);
                }}
                className={`w-5 h-5 rounded flex items-center justify-center transition-colors shrink-0 ${
                  isActive
                    ? 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/10'
                    : 'text-zinc-400 opacity-0 group-hover:opacity-100 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/10'
                }`}
              >
                <X size={12} />
              </button>
            )}
          </div>
        );
      })}

      <button
        type="button"
        title="Open another notebook from Library"
        onClick={onOpenBookshelf}
        className="h-[28px] px-2 rounded-md flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 transition-colors"
      >
        <Plus size={13} />
        <span>Open</span>
      </button>

      {isJournalVaultUnlocked && onLockJournalVault && (
        <button
          type="button"
          onClick={onLockJournalVault}
          title="Lock Private Journal"
          className="ml-auto h-[26px] px-2.5 rounded-md flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 whitespace-nowrap shrink-0 transition-colors"
        >
          <Lock size={11} />
          <span>Lock Journal</span>
        </button>
      )}
    </div>
  );
};
