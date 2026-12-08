import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Bookmark, FileText, Search, StickyNote, X } from 'lucide-react';
import { Notebook } from '../types/notebook';
import { buildGlobalSearchResults, GlobalSearchResult } from '../utils/studioLogic';

interface GlobalSearchModalProps {
  isOpen: boolean;
  notebooks: Notebook[];
  onClose: () => void;
  onSelectResult: (notebookId: string, pageId?: string) => void;
}

const KIND_META: Record<
  GlobalSearchResult['kind'],
  { label: string; Icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  notebook: { label: 'Notebook', Icon: BookOpen },
  bookmark: { label: 'Bookmark', Icon: Bookmark },
  sticky: { label: 'Sticky Note', Icon: StickyNote },
  text: { label: 'Typed Note', Icon: FileText },
  page: { label: 'Page Label', Icon: FileText },
};

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  notebooks,
  onClose,
  onSelectResult,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(
    () => buildGlobalSearchResults(notebooks, query, 40),
    [notebooks, query]
  );

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(Math.max(0, results.length - 1), prev + 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(0, prev - 1));
      return;
    }
    if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      const target = results[selectedIndex];
      onSelectResult(target.notebookId, target.pageId);
      onClose();
    }
  };

  return (
    <div
      data-testid="global-search-modal"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center pt-[10vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#16171c] shadow-2xl overflow-hidden flex flex-col max-h-[74vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center gap-3">
          <Search size={18} className="text-[var(--studio-accent-text)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search notebooks, bookmarks, sticky notes, or typed text..."
            aria-label="Global search across Lekhan"
            className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
              title="Clear search"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded-md text-[11px] font-mono text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-white/10 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            ESC
          </button>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                No matching notebooks or notes found
              </p>
              <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                Try another notebook title, page label, sticky note phrase, or typed keyword.
              </p>
            </div>
          ) : (
            results.map((item, index) => {
              const meta = KIND_META[item.kind];
              const Icon = meta.Icon;
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => {
                    onSelectResult(item.notebookId, item.pageId);
                    onClose();
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center gap-3 transition-colors ${
                    isSelected
                      ? 'bg-[var(--studio-accent-soft)] text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100/80 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[var(--studio-accent-solid)] text-white'
                        : 'bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    <Icon size={15} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{item.title}</div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {item.snippet}
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 whitespace-nowrap shrink-0">
                    {meta.label}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 border-t border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/70 dark:bg-black/25 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
          <span>↑↓ Navigate · Enter to jump</span>
          <span className="tabular-nums">
            {results.length} {results.length === 1 ? 'result' : 'results'}
          </span>
        </div>
      </div>
    </div>
  );
};
