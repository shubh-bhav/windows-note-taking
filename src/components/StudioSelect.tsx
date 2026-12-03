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
            ? 'opacity-50 cursor-not-allowed bg-zinc-100/70 dark:bg-[#171b24]/60 border-zinc-200/80 dark:border-white/[0.06] text-zinc-500 dark:text-zinc-400'
            : open
            ? 'bg-white dark:bg-[#1a1f2b] border-sky-500/70 ring-2 ring-sky-500/20 text-zinc-900 dark:text-zinc-100'
            : 'bg-zinc-100/90 dark:bg-[#171b24] border-zinc-200/90 dark:border-white/[0.09] text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-[#1d222e]'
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
            open ? 'rotate-180 text-sky-500' : ''
          }`}
        />
      </button>

      {open && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 min-w-full w-max max-w-[260px] mt-1.5 z-40 py-1 rounded-xl bg-white dark:bg-[#171b24] border border-zinc-200 dark:border-white/[0.12] shadow-[0_18px_40px_-10px_rgba(0,0,0,0.55)] max-h-64 overflow-y-auto vellum-scroll"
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
                    ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 font-semibold'
                    : 'text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.07]'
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
                        isSelected ? 'text-sky-500' : 'text-zinc-500 dark:text-zinc-400'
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
                          ? 'text-sky-600/80 dark:text-sky-300/80'
                          : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {opt.hint}
                    </span>
                  )}
                  {isSelected && <Check className="w-3.5 h-3.5 text-sky-500 shrink-0" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
