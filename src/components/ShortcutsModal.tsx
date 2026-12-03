import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { SHORTCUT_GROUPS, XP_PEN_RECOMMENDED_TIPS } from '../utils/shortcuts';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        data-testid="shortcuts-modal"
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#151922] border border-zinc-200 dark:border-white/[0.09] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-zinc-200/85 dark:border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Keyboard className="w-4 h-4 text-sky-500 shrink-0" />
            <h2
              id="shortcuts-modal-title"
              className="font-display text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate"
            >
              Keyboard &amp; Tablet Shortcuts
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close shortcuts"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.07] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto vellum-scroll space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            {SHORTCUT_GROUPS.map((group) => (
              <section key={group.id} aria-label={group.title} className="space-y-1.5">
                <h3 className="font-display text-xs font-semibold text-zinc-500 dark:text-zinc-400 pb-1 border-b border-zinc-200/80 dark:border-white/[0.07]">
                  {group.title}
                </h3>
                <ul className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                  {group.items.map((item) => (
                    <li
                      key={`${group.id}-${item.label}`}
                      className="py-1.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="text-zinc-800 dark:text-zinc-200 font-medium">
                          {item.label}
                        </span>
                        {item.detail && (
                          <span className="ml-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                            ({item.detail})
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {item.keys.map((keyLabel, idx) => (
                          <React.Fragment key={`${keyLabel}-${idx}`}>
                            {idx > 0 && (
                              <span
                                aria-hidden="true"
                                className="text-[11px] text-zinc-400 dark:text-zinc-500"
                              >
                                +
                              </span>
                            )}
                            <kbd className="inline-flex items-center justify-center min-w-[24px] px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.07] border border-zinc-200/90 dark:border-white/[0.12] font-mono text-[11px] font-medium text-zinc-700 dark:text-sky-300 whitespace-nowrap">
                              {keyLabel}
                            </kbd>
                          </React.Fragment>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div className="pt-3 border-t border-zinc-200/85 dark:border-white/[0.08]">
            <h3 className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
              XP-Pen &amp; Drawing Tablet Setup Tips
            </h3>
            <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {XP_PEN_RECOMMENDED_TIPS.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-sky-500 font-semibold">
                    ·
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
