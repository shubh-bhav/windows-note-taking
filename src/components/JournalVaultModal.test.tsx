import '../test/domTestEnv';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { JournalVaultModal } from './JournalVaultModal';
import {
  JournalTemplateId,
  UnlockedVaultSession,
  createPrivateJournalNotebook,
  formatLocalDateKey,
} from '../utils/journalVault';
import { VaultModalTab } from '../hooks/usePrivateJournalVault';

afterEach(() => {
  cleanup();
});

function createFakeUnlockedSession(): UnlockedVaultSession {
  const todayKey = formatLocalDateKey();
  const nb = createPrivateJournalNotebook('Daily Journal', 'journal', 'warm-paper', undefined, todayKey);
  return {
    key: {} as CryptoKey,
    payload: {
      version: 1,
      defaultTemplate: 'journal',
      defaultTheme: 'warm-paper',
      notebooks: [nb],
    },
    record: {
      version: 1,
      kdf: 'PBKDF2-SHA256',
      iterations: 210_000,
      saltB64: 'c2FsdA==',
      ivB64: 'aXY=',
      ciphertextB64: 'Y2lwaGVy',
      hint: 'Coffee shop',
      updatedAt: Date.now(),
    },
  };
}

describe('JournalVaultModal UI', () => {
  it('supports first-time vault setup with template & password validation', async () => {
    let capturedPwd = '';
    let capturedTemplate: JournalTemplateId | null = null;

    render(
      React.createElement(JournalVaultModal, {
        isOpen: true,
        hasVaultSetup: false,
        isVaultUnlocked: false,
        unlockedSession: null,
        activeTab: 'today',
        busy: false,
        error: null,
        onChangeTab: () => {},
        onClearError: () => {},
        onClose: () => {},
        onSetupVault: async (pwd, opts) => {
          capturedPwd = pwd;
          capturedTemplate = opts.defaultTemplate;
        },
        onUnlockVault: async () => {},
        onLockVault: () => {},
        onOpenDailyEntry: async () => {},
        onCreateJournalBook: async () => {},
        onOpenSpecificNotebookPage: () => {},
        onUpdateDefaults: async () => {},
        onChangePassword: async () => {},
      })
    );

    fireEvent.click(screen.getByTestId('setup-template-journal-planner'));
    fireEvent.change(screen.getByTestId('setup-vault-password'), {
      target: { value: 'secret-diary' },
    });
    fireEvent.change(screen.getByTestId('setup-vault-confirm'), {
      target: { value: 'mismatch' },
    });
    fireEvent.click(screen.getByTestId('setup-vault-submit'));

    assert.ok(screen.getByRole('alert').textContent?.includes('Passwords do not match'));
    assert.equal(capturedPwd, '');

    fireEvent.change(screen.getByTestId('setup-vault-confirm'), {
      target: { value: 'secret-diary' },
    });
    fireEvent.click(screen.getByTestId('setup-vault-submit'));

    assert.equal(capturedPwd, 'secret-diary');
    assert.equal(capturedTemplate, 'journal-planner');
  });

  it('shows hint and forwards password on unlock screen', () => {
    let submittedPwd = '';
    render(
      React.createElement(JournalVaultModal, {
        isOpen: true,
        hasVaultSetup: true,
        isVaultUnlocked: false,
        vaultHint: 'Blue mug',
        unlockedSession: null,
        activeTab: 'today',
        busy: false,
        error: 'Incorrect vault password. Please try again.',
        onChangeTab: () => {},
        onClearError: () => {},
        onClose: () => {},
        onSetupVault: async () => {},
        onUnlockVault: async (pwd) => {
          submittedPwd = pwd;
        },
        onLockVault: () => {},
        onOpenDailyEntry: async () => {},
        onCreateJournalBook: async () => {},
        onOpenSpecificNotebookPage: () => {},
        onUpdateDefaults: async () => {},
        onChangePassword: async () => {},
      })
    );

    assert.ok(screen.getByText('Blue mug'));
    assert.ok(screen.getByRole('alert').textContent?.includes('Incorrect vault password'));

    fireEvent.change(screen.getByTestId('unlock-vault-password'), {
      target: { value: 'my-pass-99' },
    });
    fireEvent.click(screen.getByTestId('unlock-vault-submit'));
    assert.equal(submittedPwd, 'my-pass-99');
  });

  it('navigates Today quick-start, monthly Calendar day selection, and Lock Journal', () => {
    const openedDates: string[] = [];
    const openedSpecific: Array<{ notebookId: string; pageId: string }> = [];
    const session = createFakeUnlockedSession();
    let lockClicks = 0;

    const Harness: React.FC = () => {
      const [tab, setTab] = useState<VaultModalTab>('today');
      return React.createElement(JournalVaultModal, {
        isOpen: true,
        hasVaultSetup: true,
        isVaultUnlocked: true,
        unlockedSession: session,
        activeTab: tab,
        busy: false,
        error: null,
        onChangeTab: setTab,
        onClearError: () => {},
        onClose: () => {},
        onSetupVault: async () => {},
        onUnlockVault: async () => {},
        onLockVault: () => {
          lockClicks += 1;
        },
        onOpenDailyEntry: async (dateKey) => {
          openedDates.push(dateKey);
        },
        onCreateJournalBook: async () => {},
        onOpenSpecificNotebookPage: (notebookId, pageId) => {
          openedSpecific.push({ notebookId, pageId });
        },
        onUpdateDefaults: async () => {},
        onChangePassword: async () => {},
      });
    };

    render(React.createElement(Harness));

    const todayKey = formatLocalDateKey();
    fireEvent.click(screen.getByTestId('open-today-journal-btn'));
    assert.equal(openedDates[0], todayKey);

    fireEvent.click(screen.getByTestId('vault-tab-calendar'));
    assert.ok(screen.getByTestId('calendar-month-label'));
    fireEvent.click(screen.getByTestId(`calendar-day-${todayKey}`));
    assert.deepEqual(openedSpecific[0], {
      notebookId: session.payload.notebooks[0].id,
      pageId: session.payload.notebooks[0].pages[0].id,
    });

    fireEvent.click(screen.getByTestId('vault-lock-btn'));
    assert.equal(lockClicks, 1);
  });

  it('lets user choose target journal book on Today card, book list, and unified Calendar day picker', () => {
    const todayKey = formatLocalDateKey();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = formatLocalDateKey(yesterday);

    const decemberDiary = createPrivateJournalNotebook(
      'December Diary',
      'diary',
      'warm-paper',
      undefined,
      todayKey
    );
    const habitTracker = createPrivateJournalNotebook(
      'Habit Tracker',
      'journal-planner',
      'pure-white',
      undefined,
      yesterdayKey
    );

    const session: UnlockedVaultSession = {
      key: {} as CryptoKey,
      payload: {
        version: 1,
        defaultTemplate: 'diary',
        defaultTheme: 'warm-paper',
        defaultNotebookId: decemberDiary.id,
        notebooks: [decemberDiary, habitTracker],
      },
      record: createFakeUnlockedSession().record,
    };

    const openedCalls: Array<{ dateKey: string; notebookId?: string }> = [];
    const defaultUpdates: Array<string | undefined> = [];

    const Harness: React.FC = () => {
      const [tab, setTab] = useState<VaultModalTab>('today');
      return React.createElement(JournalVaultModal, {
        isOpen: true,
        hasVaultSetup: true,
        isVaultUnlocked: true,
        unlockedSession: session,
        activeTab: tab,
        busy: false,
        error: null,
        onChangeTab: setTab,
        onClearError: () => {},
        onClose: () => {},
        onSetupVault: async () => {},
        onUnlockVault: async () => {},
        onLockVault: () => {},
        onOpenDailyEntry: async (dateKey, _tpl, notebookId) => {
          openedCalls.push({ dateKey, notebookId });
        },
        onCreateJournalBook: async () => {},
        onOpenSpecificNotebookPage: () => {},
        onUpdateDefaults: async (patch) => {
          defaultUpdates.push(patch.defaultNotebookId);
        },
        onChangePassword: async () => {},
      });
    };

    render(React.createElement(Harness));

    // Initially selected book is December Diary (which already has today's entry)
    assert.ok(
      screen.getByTestId('open-today-journal-btn').textContent?.includes("Open Today's Entry")
    );

    // Switching picker to Habit Tracker updates button label and persists preference
    fireEvent.change(screen.getByTestId('today-journal-book-select'), {
      target: { value: habitTracker.id },
    });
    assert.equal(defaultUpdates[0], habitTracker.id);
    assert.ok(
      screen.getByTestId('open-today-journal-btn').textContent?.includes("Start Today's Entry")
    );

    fireEvent.click(screen.getByTestId('open-today-journal-btn'));
    assert.deepEqual(openedCalls[0], { dateKey: todayKey, notebookId: habitTracker.id });

    // Quick per-book Today button targets that specific book
    fireEvent.click(screen.getByTestId(`vault-book-today-${habitTracker.id}`));
    assert.deepEqual(openedCalls[1], { dateKey: todayKey, notebookId: habitTracker.id });

    // Calendar tab shows chooser for dates when multiple journal books exist
    fireEvent.click(screen.getByTestId('vault-tab-calendar'));
    fireEvent.click(screen.getByTestId(`calendar-day-${todayKey}`));
    assert.ok(screen.getByTestId('calendar-day-entries-picker'));
    assert.ok(screen.getByTestId(`calendar-picker-open-${decemberDiary.id}`));
    assert.ok(screen.getByTestId(`calendar-picker-create-${habitTracker.id}`));

    fireEvent.click(screen.getByTestId(`calendar-picker-create-${habitTracker.id}`));
    assert.deepEqual(openedCalls[2], { dateKey: todayKey, notebookId: habitTracker.id });
  });
});

