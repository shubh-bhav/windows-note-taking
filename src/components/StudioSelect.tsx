import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface StudioSelectOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
  swatch?: string;
  icon?: React.ReactNode;
}

interface StudioSelectProps<T extends string> {
  ariaLabel: string;
  label?: string;
  value: T;
  options: Array<StudioSelectOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
  testId?: string;
}

export function StudioSelect<T extends string>({
  ariaLabel,
  label,
  value,
  options,
  onChange,
  disabled = false,
  testId,
}: StudioSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = options.findIndex((o) => o.value === value);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = (idx + delta + options.length) % options.length;
        onChange(options[nextIdx].value);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, options, value, onChange]);

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1">
      {label && (
        <span className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
          {label}
        </span>
      )}
      <button
        type="button"
        data-testid={testId}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => {
          if (!disabled) setOpen((o) => !o);
        }}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-colors text-left ${
          disabled
            ? 'opacity-50 cursor-not-allowed bg-[var(--studio-elevated)]/60 border-[var(--studio-border)] text-zinc-500 dark:text-zinc-400'
            : open
            ? 'bg-[var(--studio-card)] border-[var(--studio-accent)] ring-2 ring-[var(--studio-accent-ring)] text-zinc-900 dark:text-zinc-100'
            : 'bg-[var(--studio-elevated)] border-[var(--studio-border)] text-zinc-800 dark:text-zinc-100 hover:opacity-90'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selected?.swatch && (
            <span
              aria-hidden="true"
              style={{ background: selected.swatch }}
              className="w-3.5 h-3.5 rounded-[4px] border border-zinc-300 dark:border-white/20 shrink-0"
            />
          )}
          {selected?.icon && (
            <span aria-hidden="true" className="text-zinc-500 dark:text-zinc-400 shrink-0">
              {selected.icon}
            </span>
          )}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 dark:text-zinc-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[var(--studio-accent-text)]' : ''
          }`}
        />
      </button>

      {open && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 min-w-full w-max max-w-[260px] mt-1.5 z-40 py-1 rounded-xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-[0_18px_40px_-10px_rgba(0,0,0,0.55)] max-h-64 overflow-y-auto vellum-scroll"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] font-semibold'
                    : 'text-zinc-800 dark:text-zinc-100 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {opt.swatch && (
                    <span
                      aria-hidden="true"
                      style={{ background: opt.swatch }}
                      className="w-3.5 h-3.5 rounded-[4px] border border-zinc-300 dark:border-white/20 shrink-0"
                    />
                  )}
                  {opt.icon && (
                    <span
                      aria-hidden="true"
                      className={`shrink-0 ${
                        isSelected ? 'text-[var(--studio-accent-text)]' : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {opt.icon}
                    </span>
                  )}
                  <span className="truncate">{opt.label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {opt.hint && (
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        isSelected
                          ? 'text-[var(--studio-accent-text)] opacity-85'
                          : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {opt.hint}
                    </span>
                  )}
                  {isSelected && <Check className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
