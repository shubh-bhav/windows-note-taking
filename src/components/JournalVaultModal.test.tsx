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
    let lockClicks = 0;

    const Harness: React.FC = () => {
      const [tab, setTab] = useState<VaultModalTab>('today');
      return React.createElement(JournalVaultModal, {
        isOpen: true,
        hasVaultSetup: true,
        isVaultUnlocked: true,
        unlockedSession: createFakeUnlockedSession(),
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
        onOpenSpecificNotebookPage: () => {},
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
    assert.equal(openedDates[1], todayKey);

    fireEvent.click(screen.getByTestId('vault-lock-btn'));
    assert.equal(lockClicks, 1);
  });
});
