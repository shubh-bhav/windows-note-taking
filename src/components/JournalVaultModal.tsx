import React, { useEffect, useMemo, useState } from 'react';
import {
  BookHeart,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  Settings2,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { Notebook, PageTheme } from '../types/notebook';
import {
  JOURNAL_TEMPLATE_OPTIONS,
  JournalTemplateId,
  UnlockedVaultSession,
  buildCalendarMonthGrid,
  countTotalJournalEntries,
  findDailyJournalEntry,
  formatDisplayDateLabel,
  formatLocalDateKey,
  formatMonthYearLabel,
  getJournalTemplateOption,
  isJournalTemplateId,
  validateVaultPassword,
} from '../utils/journalVault';
import { VaultModalTab } from '../hooks/usePrivateJournalVault';

interface JournalVaultModalProps {
  isOpen: boolean;
  hasVaultSetup: boolean;
  isVaultUnlocked: boolean;
  vaultHint?: string;
  unlockedSession: UnlockedVaultSession | null;
  activeTab: VaultModalTab;
  busy: boolean;
  error: string | null;
  onChangeTab: (tab: VaultModalTab) => void;
  onClearError: () => void;
  onClose: () => void;
  onSetupVault: (
    password: string,
    options: {
      hint?: string;
      defaultTemplate: JournalTemplateId;
      defaultTheme: PageTheme;
    }
  ) => Promise<void>;
  onUnlockVault: (password: string) => Promise<void>;
  onLockVault: () => Promise<void> | void;
  onOpenDailyEntry: (
    dateKey: string,
    templateOverride?: JournalTemplateId,
    notebookId?: string
  ) => Promise<void>;
  onCreateJournalBook: (
    title: string,
    template: JournalTemplateId,
    theme: PageTheme
  ) => Promise<void>;
  onOpenSpecificNotebookPage: (notebookId: string, pageId: string) => void;
  onUpdateDefaults: (patch: {
    defaultTemplate?: JournalTemplateId;
    defaultTheme?: PageTheme;
  }) => Promise<void>;
  onChangePassword: (
    currentPassword: string,
    newPassword: string,
    nextHint?: string
  ) => Promise<void>;
}

const PAPER_TONE_CHOICES: Array<{ id: PageTheme; label: string; swatch: string; dark: boolean }> = [
  { id: 'warm-paper', label: 'Warm Paper', swatch: '#fbf6e9', dark: false },
  { id: 'pure-white', label: 'Pure White', swatch: '#ffffff', dark: false },
  { id: 'dark-slate', label: 'Dark Slate', swatch: '#141923', dark: true },
  { id: 'pitch-black', label: 'Pitch Black', swatch: '#090b10', dark: true },
];

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const JournalVaultModal: React.FC<JournalVaultModalProps> = ({
  isOpen,
  hasVaultSetup,
  isVaultUnlocked,
  vaultHint,
  unlockedSession,
  activeTab,
  busy,
  error,
  onChangeTab,
  onClearError,
  onClose,
  onSetupVault,
  onUnlockVault,
  onLockVault,
  onOpenDailyEntry,
  onCreateJournalBook,
  onOpenSpecificNotebookPage,
  onUpdateDefaults,
  onChangePassword,
}) => {
  // Setup / Unlock form state
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hintDraft, setHintDraft] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [setupTemplate, setSetupTemplate] = useState<JournalTemplateId>('journal');
  const [setupTheme, setSetupTheme] = useState<PageTheme>('warm-paper');

  // Unlocked hub state
  const todayKey = formatLocalDateKey();
  const [selectedTemplateForNew, setSelectedTemplateForNew] = useState<JournalTemplateId>('journal');
  const [calendarCursor, setCalendarCursor] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [creatingBook, setCreatingBook] = useState(false);
  const [newBookTitle, setNewBookTitle] = useState('');
  const [newBookTemplate, setNewBookTemplate] = useState<JournalTemplateId>('journal');

  // Change password form state
  const [currentPwd, setCurrentPwd] = useState('');
  const [nextPwd, setNextPwd] = useState('');
  const [confirmNextPwd, setConfirmNextPwd] = useState('');
  const [nextHint, setNextHint] = useState('');
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setLocalError(null);
    setSettingsNotice(null);
    setCurrentPwd('');
    setNextPwd('');
    setConfirmNextPwd('');
    if (unlockedSession) {
      setSelectedTemplateForNew(unlockedSession.payload.defaultTemplate);
      setNewBookTemplate(unlockedSession.payload.defaultTemplate);
      setNextHint(unlockedSession.record.hint ?? '');
    }
  }, [isOpen, unlockedSession?.payload.defaultTemplate, unlockedSession?.record.hint, isVaultUnlocked]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const notebooks: Notebook[] = unlockedSession?.payload.notebooks ?? [];
  const activeBooks = useMemo(
    () => notebooks.filter((nb) => !nb.trashedAt),
    [notebooks]
  );

  const todayEntry = useMemo(
    () => findDailyJournalEntry(activeBooks, todayKey),
    [activeBooks, todayKey]
  );

  const totalEntries = useMemo(
    () => countTotalJournalEntries(activeBooks),
    [activeBooks]
  );

  const recentEntries = useMemo(() => {
    const items: Array<{
      dateKey: string;
      notebookId: string;
      notebookTitle: string;
      pageId: string;
      template: JournalTemplateId;
      hasContent: boolean;
    }> = [];
    for (const nb of activeBooks) {
      for (const p of nb.pages) {
        if (!p.entryDate) continue;
        const hasContent =
          p.strokes.length > 0 ||
          p.images.length > 0 ||
          Boolean(p.texts && p.texts.some((t) => t.content.trim().length > 0)) ||
          Boolean(p.stickyNotes && p.stickyNotes.some((s) => s.content.trim().length > 0));
        items.push({
          dateKey: p.entryDate,
          notebookId: nb.id,
          notebookTitle: nb.title,
          pageId: p.id,
          template: isJournalTemplateId(p.template) ? p.template : 'journal',
          hasContent,
        });
      }
    }
    items.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    return items.slice(0, 6);
  }, [activeBooks]);

  const calendarCells = useMemo(
    () =>
      buildCalendarMonthGrid(
        calendarCursor.year,
        calendarCursor.month,
        activeBooks,
        todayKey
      ),
    [calendarCursor.year, calendarCursor.month, activeBooks, todayKey]
  );

  if (!isOpen) return null;

  const displayedError = localError || error;

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    const check = validateVaultPassword(password);
    if (!check.ok) {
      setLocalError(check.error ?? 'Invalid password.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    try {
      await onSetupVault(password, {
        hint: hintDraft.trim() || undefined,
        defaultTemplate: setupTemplate,
        defaultTheme: setupTheme,
      });
    } catch {
      // handled by vaultError
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    if (!password) {
      setLocalError('Enter your vault password.');
      return;
    }
    try {
      await onUnlockVault(password);
    } catch {
      // handled by vaultError
    }
  };

  const handleCreateBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newBookTitle.trim() || 'Personal Journal';
    await onCreateJournalBook(
      title,
      newBookTemplate,
      unlockedSession?.payload.defaultTheme ?? 'warm-paper'
    );
    setNewBookTitle('');
    setCreatingBook(false);
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSettingsNotice(null);
    onClearError();
    if (!currentPwd) {
      setLocalError('Enter your current vault password.');
      return;
    }
    const check = validateVaultPassword(nextPwd);
    if (!check.ok) {
      setLocalError(check.error ?? 'Invalid new password.');
      return;
    }
    if (nextPwd !== confirmNextPwd) {
      setLocalError('New passwords do not match.');
      return;
    }
    try {
      await onChangePassword(currentPwd, nextPwd, nextHint.trim());
      setCurrentPwd('');
      setNextPwd('');
      setConfirmNextPwd('');
      setSettingsNotice('Password updated and journal vault re-encrypted.');
    } catch {
      // handled by error prop
    }
  };

  const shiftMonth = (delta: number) => {
    setCalendarCursor((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const jumpToCurrentMonth = () => {
    const now = new Date();
    setCalendarCursor({ year: now.getFullYear(), month: now.getMonth() });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Private Daily Journal Vault"
      data-testid="journal-vault-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${
          isVaultUnlocked
            ? 'max-w-4xl max-h-[88vh]'
            : hasVaultSetup
              ? 'max-w-md'
              : 'max-w-2xl max-h-[90vh]'
        } rounded-2xl bg-[var(--studio-card)] border border-[var(--studio-border)] shadow-2xl flex flex-col overflow-hidden`}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[var(--studio-border)] bg-[var(--studio-panel-translucent)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--studio-accent-soft)] border border-[var(--studio-accent-ring)] flex items-center justify-center text-[var(--studio-accent-text)] shrink-0">
              {isVaultUnlocked ? <BookHeart className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {!hasVaultSetup
                  ? 'Create Private Journal Vault'
                  : !isVaultUnlocked
                    ? 'Unlock Private Journal'
                    : 'Private Daily Journal'}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate tabular-nums">
                {!hasVaultSetup
                  ? 'Hidden from public notebooks & AES-256 encrypted on this device'
                  : !isVaultUnlocked
                    ? 'Enter your password to view, write, or browse daily entries'
                    : `${totalEntries} dated ${totalEntries === 1 ? 'entry' : 'entries'} across ${activeBooks.length} ${activeBooks.length === 1 ? 'journal' : 'journals'}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isVaultUnlocked && (
              <button
                type="button"
                data-testid="vault-lock-btn"
                onClick={() => void onLockVault()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/25 transition-colors whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Journal</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Close journal modal"
              onClick={onClose}
              className="p-1.5 rounded-xl text-zinc-500 dark:text-zinc-400 hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unlocked Navigation Tabs */}
        {isVaultUnlocked && unlockedSession && (
          <div className="px-5 py-2 border-b border-[var(--studio-border)] bg-[var(--studio-sidebar)] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <button
              type="button"
              data-testid="vault-tab-today"
              onClick={() => onChangeTab('today')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
                activeTab === 'today'
                  ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)] font-semibold'
                  : 'text-zinc-600 dark:text-zinc-300 border-transparent hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Today &amp; Books</span>
            </button>

            <button
              type="button"
              data-testid="vault-tab-calendar"
              onClick={() => onChangeTab('calendar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
                activeTab === 'calendar'
                  ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)] font-semibold'
                  : 'text-zinc-600 dark:text-zinc-300 border-transparent hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>

            <button
              type="button"
              data-testid="vault-tab-settings"
              onClick={() => onChangeTab('settings')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
                activeTab === 'settings'
                  ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] border-[var(--studio-accent-ring)] font-semibold'
                  : 'text-zinc-600 dark:text-zinc-300 border-transparent hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Vault Settings</span>
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto vellum-scroll p-5">
          {!hasVaultSetup ? (
            /* 1. First-Time Vault Creation */
            <form onSubmit={handleSetupSubmit} className="space-y-5">
              {displayedError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {displayedError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Vault Password
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoFocus
                      data-testid="setup-vault-password"
                      placeholder="At least 4 characters"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setLocalError(null);
                        onClearError();
                      }}
                      className="w-full pl-3 pr-9 py-2 rounded-xl text-xs bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--studio-accent)]"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Confirm Password
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    data-testid="setup-vault-confirm"
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setLocalError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--studio-accent)]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  Optional Memory Hint
                </span>
                <input
                  type="text"
                  data-testid="setup-vault-hint"
                  placeholder="Optional clue (never write the actual password)"
                  value={hintDraft}
                  onChange={(e) => setHintDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--studio-accent)]"
                />
              </label>

              {/* Default Daily Journal Template */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Choose Your Default Daily Template
                  </span>
                  <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    Switchable anytime per day
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {JOURNAL_TEMPLATE_OPTIONS.map((opt) => {
                    const selected = setupTemplate === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`setup-template-${opt.id}`}
                        onClick={() => setSetupTemplate(opt.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)] ring-1 ring-[var(--studio-accent-ring)]'
                            : 'bg-[var(--studio-elevated)] border-[var(--studio-border)] hover:border-zinc-400/50 dark:hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {opt.title}
                          </span>
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
                          )}
                        </div>
                        <div className="mt-0.5 text-[10px] font-medium text-[var(--studio-accent-text)]">
                          Inspired by {opt.inspiredBy}
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paper Tone */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  Journal Paper Tone
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PAPER_TONE_CHOICES.map((tone) => {
                    const selected = setupTheme === tone.id;
                    return (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() => setSetupTheme(tone.id)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                          selected
                            ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)] text-[var(--studio-accent-text)]'
                            : 'bg-[var(--studio-elevated)] border-[var(--studio-border)] text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: tone.swatch }}
                          className="w-4 h-4 rounded-md border border-black/15 dark:border-white/20 shrink-0"
                        />
                        <span className="truncate">{tone.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--studio-border)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Encrypted locally. Password cannot be recovered if lost.</span>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  data-testid="setup-vault-submit"
                  className="px-4 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] disabled:opacity-60 text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm"
                >
                  {busy ? 'Encrypting...' : "Create & Open Today's Journal"}
                </button>
              </div>
            </form>
          ) : !isVaultUnlocked ? (
            /* 2. Unlock Existing Private Journal */
            <form onSubmit={handleUnlockSubmit} className="space-y-4">
              {displayedError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {displayedError}
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  Vault Password
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoFocus
                    data-testid="unlock-vault-password"
                    placeholder="Enter your journal password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setLocalError(null);
                      onClearError();
                    }}
                    className="w-full pl-3 pr-9 py-2.5 rounded-xl text-sm bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--studio-accent)]"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              {vaultHint && (
                <div className="px-3 py-2 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-xs text-zinc-600 dark:text-zinc-300">
                  <span className="font-semibold">Hint:</span> {vaultHint}
                </div>
              )}

              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Private journals stay completely hidden from Library, tabs, and search until unlocked, and re-lock when you quit Lekhan or click Lock.
              </p>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl border border-[var(--studio-border)] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  data-testid="unlock-vault-submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] disabled:opacity-60 text-xs font-semibold shadow-sm whitespace-nowrap shrink-0"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>{busy ? 'Unlocking...' : 'Unlock Journal'}</span>
                </button>
              </div>
            </form>
          ) : activeTab === 'today' ? (
            /* 3A. Unlocked Hub: Today & Quick Start */
            <div className="space-y-5">
              {/* Featured Today Entry Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--studio-accent-text)]">
                      Today&apos;s Entry
                    </div>
                    <h3 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5 tabular-nums">
                      {formatDisplayDateLabel(todayKey)}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {todayEntry
                        ? `Ready in "${todayEntry.notebook.title}" · ${
                            getJournalTemplateOption(
                              isJournalTemplateId(todayEntry.page.template)
                                ? todayEntry.page.template
                                : 'journal'
                            ).title
                          }`
                        : 'Pick a daily template below and start writing or handwriting immediately.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    data-testid="open-today-journal-btn"
                    onClick={() =>
                      void onOpenDailyEntry(
                        todayKey,
                        todayEntry ? undefined : selectedTemplateForNew
                      )
                    }
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold shadow-sm whitespace-nowrap shrink-0"
                  >
                    <BookHeart className="w-4 h-4" />
                    <span>{todayEntry ? "Open Today's Entry" : "Start Today's Entry"}</span>
                  </button>
                </div>

                {/* 4 Daily Template Cards */}
                <div className="space-y-2 pt-2 border-t border-[var(--studio-border)]">
                  <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {todayEntry
                      ? 'Templates available for future dates or new journal books:'
                      : 'Template for today:'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {JOURNAL_TEMPLATE_OPTIONS.map((opt) => {
                      const active = selectedTemplateForNew === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedTemplateForNew(opt.id)}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            active
                              ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)]'
                              : 'bg-[var(--studio-card)] border-[var(--studio-border)] hover:border-zinc-400/50 dark:hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {opt.shortLabel}
                            </span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
                            )}
                          </div>
                          <div className="text-[10px] text-[var(--studio-accent-text)] truncate mt-0.5">
                            {opt.inspiredBy}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Two Columns: Journal Books & Recent Entries */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Private Journal Books */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      Your Private Journals ({activeBooks.length})
                    </h4>
                    <button
                      type="button"
                      data-testid="vault-new-book-toggle"
                      onClick={() => setCreatingBook((v) => !v)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-[var(--studio-accent-text)] hover:bg-[var(--studio-accent-soft)] whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Journal</span>
                    </button>
                  </div>

                  {creatingBook && (
                    <form
                      onSubmit={handleCreateBookSubmit}
                      className="p-3 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] space-y-2.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        placeholder="e.g. Gratitude 2026 or Night Thoughts"
                        value={newBookTitle}
                        onChange={(e) => setNewBookTitle(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-[var(--studio-card)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--studio-accent)]"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <select
                          aria-label="New journal template"
                          value={newBookTemplate}
                          onChange={(e) =>
                            setNewBookTemplate(e.target.value as JournalTemplateId)
                          }
                          className="flex-1 px-2 py-1.5 rounded-lg text-xs bg-[var(--studio-card)] border border-[var(--studio-border)] text-zinc-800 dark:text-zinc-100"
                        >
                          {JOURNAL_TEMPLATE_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.title}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] whitespace-nowrap shrink-0"
                        >
                          Create
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-1.5">
                    {activeBooks.map((nb) => {
                      const entryCount = nb.pages.filter((p) => Boolean(p.entryDate)).length;
                      return (
                        <button
                          key={nb.id}
                          type="button"
                          onClick={() =>
                            onOpenSpecificNotebookPage(nb.id, nb.pages[0]?.id ?? '')
                          }
                          className="w-full p-3 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] hover:border-[var(--studio-accent)] text-left flex items-center justify-between gap-3 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {nb.title}
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                              {nb.pages.length} {nb.pages.length === 1 ? 'page' : 'pages'} ·{' '}
                              {entryCount} dated
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-[var(--studio-accent-text)] whitespace-nowrap shrink-0">
                            Open
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Dated Entries */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      Recent Daily Entries
                    </h4>
                    <button
                      type="button"
                      onClick={() => onChangeTab('calendar')}
                      className="text-[11px] font-medium text-[var(--studio-accent-text)] hover:underline whitespace-nowrap shrink-0"
                    >
                      Open Calendar →
                    </button>
                  </div>

                  {recentEntries.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-xs text-zinc-500 dark:text-zinc-400">
                      No dated entries yet. Click &ldquo;Start Today&apos;s Entry&rdquo; above or pick any day in the Calendar tab.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {recentEntries.map((item) => (
                        <button
                          key={item.pageId}
                          type="button"
                          onClick={() =>
                            onOpenSpecificNotebookPage(item.notebookId, item.pageId)
                          }
                          className="w-full p-2.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] hover:border-[var(--studio-accent)] text-left flex items-center justify-between gap-2.5 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums truncate">
                              {formatDisplayDateLabel(item.dateKey)}
                              {item.dateKey === todayKey ? ' (Today)' : ''}
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                              {getJournalTemplateOption(item.template).shortLabel} ·{' '}
                              {item.notebookTitle}
                            </div>
                          </div>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              item.hasContent
                                ? 'bg-[var(--studio-accent)]'
                                : 'bg-zinc-300 dark:bg-zinc-600'
                            }`}
                            title={item.hasContent ? 'Has written notes' : 'Blank template ready'}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeTab === 'calendar' ? (
            /* 3B. Unlocked Hub: Monthly Calendar View */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => shiftMonth(-1)}
                    className="p-1.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-700 dark:text-zinc-200 hover:opacity-90"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <h3
                    data-testid="calendar-month-label"
                    className="font-display text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 min-w-[155px] text-center tabular-nums"
                  >
                    {formatMonthYearLabel(calendarCursor.year, calendarCursor.month)}
                  </h3>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => shiftMonth(1)}
                    className="p-1.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-zinc-700 dark:text-zinc-200 hover:opacity-90"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={jumpToCurrentMonth}
                    className="px-2.5 py-1.5 rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:opacity-90 whitespace-nowrap shrink-0"
                  >
                    This Month
                  </button>
                </div>

                {/* New-day template selector */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    New day template:
                  </span>
                  {JOURNAL_TEMPLATE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedTemplateForNew(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        selectedTemplateForNew === opt.id
                          ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)] text-[var(--studio-accent-text)]'
                          : 'bg-[var(--studio-elevated)] border-[var(--studio-border)] text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* 7-Column Calendar Grid */}
              <div className="rounded-2xl border border-[var(--studio-border)] overflow-hidden bg-[var(--studio-elevated)]">
                <div className="grid grid-cols-7 border-b border-[var(--studio-border)] bg-[var(--studio-sidebar)]">
                  {WEEKDAY_LABELS.map((day) => (
                    <div
                      key={day}
                      className="py-2 text-center text-[11px] font-semibold text-zinc-500 dark:text-zinc-400"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7">
                  {calendarCells.map((cell) => {
                    const firstEntry = cell.entries[0];
                    const hasAnyContent = cell.entries.some((e) => e.hasContent);
                    const templateShort = firstEntry
                      ? getJournalTemplateOption(
                          isJournalTemplateId(firstEntry.template)
                            ? firstEntry.template
                            : 'journal'
                        ).shortLabel
                      : null;

                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        data-testid={`calendar-day-${cell.dateKey}`}
                        onClick={() =>
                          void onOpenDailyEntry(cell.dateKey, selectedTemplateForNew)
                        }
                        className={`min-h-[68px] sm:min-h-[76px] p-2 border-r border-b border-[var(--studio-border)] text-left flex flex-col justify-between transition-colors hover:bg-[var(--studio-accent-soft)]/55 ${
                          cell.isToday
                            ? 'ring-1 ring-inset ring-[var(--studio-accent)] bg-[var(--studio-accent-soft)]/40'
                            : firstEntry
                              ? 'bg-[var(--studio-card)]'
                              : 'bg-transparent'
                        } ${!cell.isCurrentMonth ? 'opacity-45' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1 w-full">
                          <span
                            className={`text-xs font-semibold tabular-nums ${
                              cell.isToday
                                ? 'text-[var(--studio-accent-text)]'
                                : 'text-zinc-800 dark:text-zinc-200'
                            }`}
                          >
                            {cell.dayNumber}
                          </span>
                          {firstEntry && (
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                hasAnyContent
                                  ? 'bg-[var(--studio-accent)]'
                                  : 'bg-zinc-400/60 dark:bg-zinc-500'
                              }`}
                            />
                          )}
                        </div>

                        {templateShort ? (
                          <span className="text-[10px] font-medium text-[var(--studio-accent-text)] truncate">
                            {templateShort}
                          </span>
                        ) : (
                          <span className="text-[10px] text-zinc-400/0 group-hover:text-zinc-400">
                            &nbsp;
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* 3C. Unlocked Hub: Settings & Change Password */
            <div className="space-y-6">
              {displayedError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {displayedError}
                </div>
              )}
              {settingsNotice && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {settingsNotice}
                </div>
              )}

              {/* Default Template & Paper Tone */}
              <div className="p-4 rounded-2xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] space-y-3.5">
                <h3 className="font-display text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                  Default Daily Entry Preferences
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {JOURNAL_TEMPLATE_OPTIONS.map((opt) => {
                    const active = unlockedSession?.payload.defaultTemplate === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void onUpdateDefaults({ defaultTemplate: opt.id })}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)]'
                            : 'bg-[var(--studio-card)] border-[var(--studio-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {opt.title}
                          </span>
                          {active && (
                            <Check className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
                          )}
                        </div>
                        <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {opt.inspiredBy}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {PAPER_TONE_CHOICES.map((tone) => {
                    const active = unlockedSession?.payload.defaultTheme === tone.id;
                    return (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() => void onUpdateDefaults({ defaultTheme: tone.id })}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium ${
                          active
                            ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)] text-[var(--studio-accent-text)]'
                            : 'bg-[var(--studio-card)] border-[var(--studio-border)] text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: tone.swatch }}
                          className="w-3.5 h-3.5 rounded border border-black/15 shrink-0"
                        />
                        <span className="truncate">{tone.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Change Vault Password */}
              <form
                onSubmit={handleChangePasswordSubmit}
                className="p-4 rounded-2xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] space-y-3.5"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[var(--studio-accent-text)]" />
                  <h3 className="font-display text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                    Change Vault Password
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="password"
                    placeholder="Current password"
                    value={currentPwd}
                    onChange={(e) => {
                      setCurrentPwd(e.target.value);
                      setLocalError(null);
                      onClearError();
                    }}
                    className="px-3 py-2 rounded-xl text-xs bg-[var(--studio-card)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--studio-accent)]"
                  />
                  <input
                    type="password"
                    placeholder="New password (4+ chars)"
                    value={nextPwd}
                    onChange={(e) => {
                      setNextPwd(e.target.value);
                      setLocalError(null);
                    }}
                    className="px-3 py-2 rounded-xl text-xs bg-[var(--studio-card)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--studio-accent)]"
                  />
                  <input
                    type="password"
                    placeholder="Confirm new password"
                    value={confirmNextPwd}
                    onChange={(e) => {
                      setConfirmNextPwd(e.target.value);
                      setLocalError(null);
                    }}
                    className="px-3 py-2 rounded-xl text-xs bg-[var(--studio-card)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--studio-accent)]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <input
                    type="text"
                    placeholder="Optional memory hint"
                    value={nextHint}
                    onChange={(e) => setNextHint(e.target.value)}
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-xl text-xs bg-[var(--studio-card)] border border-[var(--studio-border)] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--studio-accent)]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] disabled:opacity-60 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {busy ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
