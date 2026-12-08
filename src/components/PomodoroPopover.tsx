import React, { useEffect, useRef, useState } from 'react';
import { Minus, Pause, Play, Plus, RotateCcw, Timer, Volume2, VolumeX } from 'lucide-react';
import { formatPomodoroClock } from '../utils/pageTemplates';

export type PomodoroMode = 'focus' | 'short-break' | 'long-break';

const MODE_PRESETS: Record<PomodoroMode, { label: string; defaultMinutes: number }> = {
  focus: { label: 'Focus', defaultMinutes: 25 },
  'short-break': { label: 'Short Break', defaultMinutes: 5 },
  'long-break': { label: 'Long Break', defaultMinutes: 15 },
};

function playCompletionChime(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const notes = [587.33, 880]; // D5 -> A5 gentle chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore blocked audio context silently
  }
}

interface PomodoroPopoverProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
}

export const PomodoroPopover: React.FC<PomodoroPopoverProps> = ({
  isOpen,
  onToggleOpen,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<PomodoroMode>('focus');
  const [customMinutes, setCustomMinutes] = useState<Record<PomodoroMode, number>>({
    focus: 25,
    'short-break': 5,
    'long-break': 15,
  });
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [completedBanner, setCompletedBanner] = useState<string | null>(null);
  const targetEndMsRef = useRef<number | null>(null);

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

  useEffect(() => {
    if (!isRunning) {
      targetEndMsRef.current = null;
      return;
    }

    if (targetEndMsRef.current === null) {
      targetEndMsRef.current = Date.now() + remainingSeconds * 1000;
    }

    const interval = window.setInterval(() => {
      if (targetEndMsRef.current === null) return;
      const secs = Math.max(0, Math.ceil((targetEndMsRef.current - Date.now()) / 1000));
      setRemainingSeconds(secs);
      if (secs === 0) {
        setIsRunning(false);
        targetEndMsRef.current = null;
        if (chimeEnabled) playCompletionChime();
        setCompletedBanner(
          mode === 'focus' ? 'Focus session complete — ready for a break' : 'Break complete'
        );
      }
    }, 250);

    return () => {
      window.clearInterval(interval);
    };
  }, [isRunning, chimeEnabled, mode, remainingSeconds]);

  const handleSelectMode = (nextMode: PomodoroMode) => {
    setIsRunning(false);
    targetEndMsRef.current = null;
    setCompletedBanner(null);
    setMode(nextMode);
    setRemainingSeconds(customMinutes[nextMode] * 60);
  };

  const handleToggleRunning = () => {
    setCompletedBanner(null);
    if (isRunning) {
      if (targetEndMsRef.current !== null) {
        setRemainingSeconds(Math.max(0, Math.ceil((targetEndMsRef.current - Date.now()) / 1000)));
      }
      targetEndMsRef.current = null;
      setIsRunning(false);
    } else {
      const nextSecs = remainingSeconds > 0 ? remainingSeconds : customMinutes[mode] * 60;
      setRemainingSeconds(nextSecs);
      targetEndMsRef.current = Date.now() + nextSecs * 1000;
      setIsRunning(true);
    }
  };

  const handleReset = () => {
    setIsRunning(false);
    targetEndMsRef.current = null;
    setCompletedBanner(null);
    setRemainingSeconds(customMinutes[mode] * 60);
  };

  const handleAdjustMinutes = (delta: number) => {
    if (isRunning) return;
    const nextMins = Math.min(90, Math.max(1, customMinutes[mode] + delta));
    setCustomMinutes((prev) => ({ ...prev, [mode]: nextMins }));
    setRemainingSeconds(nextMins * 60);
    setCompletedBanner(null);
  };

  const clockText = formatPomodoroClock(remainingSeconds);
  const totalSecondsForMode = Math.max(60, customMinutes[mode] * 60);
  const progressRatio = Math.min(1, Math.max(0, 1 - remainingSeconds / totalSecondsForMode));

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        data-testid="pomodoro-trigger"
        aria-label={`Study timer ${clockText}${isRunning ? ' running' : ''}`}
        aria-expanded={isOpen}
        title={completedBanner || `Study Timer (${MODE_PRESETS[mode].label})`}
        onClick={onToggleOpen}
        className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 border ${
          isRunning || isOpen
            ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)]'
            : 'bg-[var(--studio-elevated)] hover:opacity-90 text-zinc-700 dark:text-zinc-200 border-[var(--studio-border)]'
        }`}
      >
        <Timer className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
        <span data-testid="pomodoro-header-clock" className="font-mono tabular-nums">
          {clockText}
        </span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Study Focus Timer"
          data-testid="pomodoro-popover"
          className="studio-sheet-enter absolute right-0 top-full mt-2 w-[304px] max-w-[calc(100vw-16px)] rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.45)] p-3.5 space-y-3 z-50"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Study Timer
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {MODE_PRESETS[mode].label} session
              </p>
            </div>
            <button
              type="button"
              aria-label={chimeEnabled ? 'Mute completion chime' : 'Enable completion chime'}
              title={chimeEnabled ? 'Chime On' : 'Chime Muted'}
              onClick={() => setChimeEnabled((c) => !c)}
              className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.06] transition-colors"
            >
              {chimeEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Mode Selector */}
          <div
            role="group"
            aria-label="Timer session mode"
            className="grid grid-cols-3 gap-0.5 p-0.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)]"
          >
            {(['focus', 'short-break', 'long-break'] as PomodoroMode[]).map((m) => {
              const selected = m === mode;
              const shortText = m === 'focus' ? 'Focus' : m === 'short-break' ? 'Short' : 'Long';
              return (
                <button
                  key={m}
                  type="button"
                  data-testid={`pomodoro-mode-${m}`}
                  aria-pressed={selected}
                  onClick={() => handleSelectMode(m)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-medium transition-colors active:scale-[0.97] ${
                    selected
                      ? 'bg-[var(--studio-card)] text-zinc-900 dark:text-white shadow-sm font-semibold'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {shortText}
                </button>
              );
            })}
          </div>

          {/* Clock Display & Minute Adjust */}
          <div className="py-3 px-3 rounded-xl bg-[var(--studio-card)] border border-[var(--studio-border)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Decrease session duration by 1 minute"
                disabled={isRunning || customMinutes[mode] <= 1}
                onClick={() => handleAdjustMinutes(-1)}
                className="p-1.5 rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-600 dark:text-zinc-300 disabled:opacity-35 active:scale-[0.95] transition-transform"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              <div
                data-testid="pomodoro-popover-clock"
                className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-zinc-100"
              >
                {clockText}
              </div>

              <button
                type="button"
                aria-label="Increase session duration by 1 minute"
                disabled={isRunning || customMinutes[mode] >= 90}
                onClick={() => handleAdjustMinutes(1)}
                className="p-1.5 rounded-lg bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-600 dark:text-zinc-300 disabled:opacity-35 active:scale-[0.95] transition-transform"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="w-full h-1 rounded-full bg-[var(--studio-elevated)] overflow-hidden">
              <div
                className="h-full bg-[var(--studio-accent)] transition-[width] duration-200"
                style={{ width: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>

            {completedBanner && (
              <p className="text-[11px] font-medium text-center text-[var(--studio-accent-text)]">
                {completedBanner}
              </p>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="pomodoro-start-pause"
              onClick={handleToggleRunning}
              className="flex-1 min-h-[36px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold shadow-sm transition-all active:scale-[0.97]"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              data-testid="pomodoro-reset"
              aria-label="Reset timer"
              onClick={handleReset}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-700 dark:text-zinc-200 hover:opacity-90 text-xs font-medium flex items-center gap-1.5 transition-all active:scale-[0.97]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
