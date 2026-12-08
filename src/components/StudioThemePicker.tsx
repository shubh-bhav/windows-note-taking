import React, { useEffect, useRef } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { StudioThemeId } from '../types/notebook';
import { STUDIO_THEMES, getStudioThemeOption } from '../utils/studioThemes';

interface StudioThemePickerProps {
  uiDark: boolean;
  onToggleUiDark: () => void;
  onSetUiDark: (dark: boolean) => void;
  studioTheme: StudioThemeId;
  onChangeStudioTheme: (theme: StudioThemeId) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  testIdPrefix?: string;
}

export const StudioThemePicker: React.FC<StudioThemePickerProps> = ({
  uiDark,
  onToggleUiDark,
  onSetUiDark,
  studioTheme,
  onChangeStudioTheme,
  isOpen,
  onToggleOpen,
  onClose,
  testIdPrefix = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeTheme = getStudioThemeOption(studioTheme);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [isOpen, onClose]);

  return (
    <div ref={containerRef} className="relative flex items-center gap-0.5 sm:gap-1.5 shrink-0">
      <button
        type="button"
        data-testid={`${testIdPrefix}studio-theme-trigger`}
        aria-label={`Studio color theme: ${activeTheme.name}`}
        aria-expanded={isOpen}
        title={`Color Theme (${activeTheme.name})`}
        onClick={onToggleOpen}
        className={`relative p-1.5 sm:p-2 rounded-xl transition-all active:scale-[0.95] ${
          isOpen
            ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] ring-1 ring-[var(--studio-accent-ring)]'
            : 'text-[var(--studio-accent-text)] hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06]'
        }`}
      >
        <Palette className="w-4 h-4" />
      </button>

      <button
        type="button"
        data-testid={`${testIdPrefix}theme-dark-toggle`}
        aria-label={uiDark ? 'Switch workspace to light mode' : 'Switch workspace to dark mode'}
        title={uiDark ? 'Light Mode' : 'Dark Mode'}
        onClick={onToggleUiDark}
        className="p-1.5 sm:p-2 rounded-xl text-zinc-500 dark:text-zinc-400 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06] transition-all active:scale-[0.95]"
      >
        {uiDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Studio color themes"
          data-testid={`${testIdPrefix}studio-theme-popover`}
          className="studio-sheet-enter absolute right-0 top-full mt-2 w-[356px] sm:w-[372px] max-w-[calc(100vw-16px)] rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.45)] p-3.5 space-y-3 z-50"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Studio Theme
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {activeTheme.name} · {uiDark ? 'Dark' : 'Light'}
              </p>
            </div>

            <div
              role="group"
              aria-label="Workspace appearance mode"
              className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] shrink-0"
            >
              <button
                type="button"
                data-testid={`${testIdPrefix}theme-mode-dark`}
                aria-pressed={uiDark}
                onClick={() => onSetUiDark(true)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                  uiDark
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Moon className="w-3 h-3" />
                <span>Dark</span>
              </button>
              <button
                type="button"
                data-testid={`${testIdPrefix}theme-mode-light`}
                aria-pressed={!uiDark}
                onClick={() => onSetUiDark(false)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                  !uiDark
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Sun className="w-3 h-3" />
                <span>Light</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {STUDIO_THEMES.map((theme) => {
              const selected = theme.id === studioTheme;
              const activeSwatch = uiDark ? theme.darkAccent : theme.lightAccent;
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`${testIdPrefix}studio-theme-option-${theme.id}`}
                  aria-pressed={selected}
                  onClick={() => onChangeStudioTheme(theme.id)}
                  className={`group relative flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all ${
                    selected
                      ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)] ring-1 ring-[var(--studio-accent-ring)]'
                      : 'bg-[var(--studio-elevated)]/70 hover:bg-[var(--studio-elevated)] border-[var(--studio-border)]'
                  }`}
                >
                  <span className="relative shrink-0">
                    <span
                      aria-hidden="true"
                      className="relative w-7 h-7 rounded-lg overflow-hidden border border-black/15 dark:border-white/15 grid grid-cols-2"
                    >
                      <span style={{ backgroundColor: theme.lightSurround }} />
                      <span style={{ backgroundColor: theme.darkSurround }} />
                      <span
                        className="absolute inset-0 m-auto w-3 h-3 rounded-full ring-2 ring-white/90 dark:ring-black/50 shadow-sm"
                        style={{ backgroundColor: activeSwatch }}
                      />
                    </span>
                    {selected && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] flex items-center justify-center shadow-sm"
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                      {theme.name}
                    </span>
                    <span className="block text-[10px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {theme.tagline}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-snug pt-1 border-t border-[var(--studio-border)]">
            Styles workspace chrome across dark and light modes while keeping paper colors crisp.
          </p>
        </div>
      )}
    </div>
  );
};
