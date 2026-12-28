import { useCallback, useEffect, useRef, useState } from 'react';
import { Notebook, PageTheme } from '../types/notebook';
import {
  EncryptedVaultRecord,
  JournalTemplateId,
  PrivateVaultPayload,
  UnlockedVaultSession,
  changeVaultPassword,
  createPrivateJournalNotebook,
  findOrCreateDailyJournalEntry,
  formatLocalDateKey,
  loadEncryptedVaultRecord,
  lockNativeVaultKey,
  saveJournalVault,
  setupJournalVault,
  unlockJournalVault,
} from '../utils/journalVault';

export type VaultModalTab = 'today' | 'calendar' | 'settings';

export function usePrivateJournalVault() {
  const [vaultChecked, setVaultChecked] = useState(false);
  const [vaultRecord, setVaultRecord] = useState<EncryptedVaultRecord | null>(null);
  const [unlockedSession, setUnlockedSession] = useState<UnlockedVaultSession | null>(null);
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [vaultModalTab, setVaultModalTab] = useState<VaultModalTab>('today');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);

  const unlockedSessionRef = useRef<UnlockedVaultSession | null>(unlockedSession);
  unlockedSessionRef.current = unlockedSession;

  const vaultRecordRef = useRef<EncryptedVaultRecord | null>(vaultRecord);
  vaultRecordRef.current = vaultRecord;

  const saveChainRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    loadEncryptedVaultRecord()
      .then((rec) => {
        if (!active) return;
        setVaultRecord(rec);
        setVaultChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setVaultChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasVaultSetup = Boolean(vaultRecord);
  const isVaultUnlocked = Boolean(unlockedSession);
  const vaultHint = unlockedSession?.record.hint ?? vaultRecord?.hint;
  const privateNotebooks = unlockedSession?.payload.notebooks ?? [];

  const refreshVaultRecord = useCallback(
    async (options?: { lockExistingSession?: boolean }) => {
      if (options?.lockExistingSession) {
        try {
          await saveChainRef.current;
        } catch {
          // handled per-save
        }
        unlockedSessionRef.current = null;
        setUnlockedSession(null);
        lockNativeVaultKey();
      }
      try {
        const rec = await loadEncryptedVaultRecord();
        if (options?.lockExistingSession || !unlockedSessionRef.current) {
          vaultRecordRef.current = rec;
          setVaultRecord(rec);
        }
        setVaultChecked(true);
        return rec;
      } catch {
        setVaultChecked(true);
        return vaultRecordRef.current;
      }
    },
    []
  );

  const openVaultModal = useCallback(
    (tab: VaultModalTab = 'today') => {
      setVaultError(null);
      setVaultModalTab(tab);
      setVaultModalOpen(true);
      if (!unlockedSessionRef.current) {
        void refreshVaultRecord();
      }
    },
    [refreshVaultRecord]
  );

  const closeVaultModal = useCallback(() => {
    setVaultError(null);
    setVaultModalOpen(false);
  }, []);

  const flushPendingVaultSave = useCallback(async () => {
    try {
      await saveChainRef.current;
    } catch {
      // handled per-save
    }
  }, []);

  const queueEncryptedSave = useCallback(
    (key: CryptoKey | null, nextPayload: PrivateVaultPayload) => {
      const task = saveChainRef.current.then(async () => {
        const baseRecord = unlockedSessionRef.current?.record ?? vaultRecordRef.current;
        if (!baseRecord) return;
        const savedRecord = await saveJournalVault(key, nextPayload, baseRecord);
        vaultRecordRef.current = savedRecord;
        setVaultRecord(savedRecord);
        setUnlockedSession((curr) =>
          curr ? { ...curr, record: savedRecord } : null
        );
        if (unlockedSessionRef.current) {
          unlockedSessionRef.current = {
            ...unlockedSessionRef.current,
            record: savedRecord,
          };
        }
      });
      saveChainRef.current = task.catch((err) => {
        setVaultError(
          err instanceof Error ? err.message : 'Unable to save encrypted journal.'
        );
      });
      return task;
    },
    []
  );

  const persistVaultPayload = useCallback(
    (nextPayload: PrivateVaultPayload) => {
      const curr = unlockedSessionRef.current;
      if (!curr) return Promise.resolve();
      const nextSession: UnlockedVaultSession = {
        ...curr,
        payload: nextPayload,
      };
      unlockedSessionRef.current = nextSession;
      setUnlockedSession(nextSession);
      return queueEncryptedSave(curr.key, nextPayload);
    },
    [queueEncryptedSave]
  );

  const replacePrivateNotebooks = useCallback(
    (nextNotebooks: Notebook[]) => {
      const curr = unlockedSessionRef.current;
      if (!curr) return;
      const sanitized = nextNotebooks.map((nb) => ({
        ...nb,
        isPrivateJournal: true as const,
      }));
      const nextPayload: PrivateVaultPayload = {
        ...curr.payload,
        notebooks: sanitized,
      };
      const nextSession: UnlockedVaultSession = {
        ...curr,
        payload: nextPayload,
      };
      unlockedSessionRef.current = nextSession;
      setUnlockedSession(nextSession);
    },
    []
  );

  const savePrivateNotebook = useCallback(
    (updatedNotebook: Notebook) => {
      const curr = unlockedSessionRef.current;
      if (!curr) return Promise.resolve();
      const stamped: Notebook = {
        ...updatedNotebook,
        isPrivateJournal: true,
      };
      const exists = curr.payload.notebooks.some((nb) => nb.id === stamped.id);
      const nextNotebooks = exists
        ? curr.payload.notebooks.map((nb) => (nb.id === stamped.id ? stamped : nb))
        : [stamped, ...curr.payload.notebooks];
      return persistVaultPayload({
        ...curr.payload,
        notebooks: nextNotebooks,
      });
    },
    [persistVaultPayload]
  );

  const setupVault = useCallback(
    async (
      password: string,
      options?: {
        hint?: string;
        defaultTemplate?: JournalTemplateId;
        defaultTheme?: PageTheme;
        defaultCustomBgColor?: string;
        initialDateKey?: string;
      }
    ): Promise<UnlockedVaultSession> => {
      setVaultBusy(true);
      setVaultError(null);
      try {
        const session = await setupJournalVault(password, options);
        vaultRecordRef.current = session.record;
        unlockedSessionRef.current = session;
        setVaultRecord(session.record);
        setUnlockedSession(session);
        return session;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to create vault.';
        setVaultError(msg);
        throw err;
      } finally {
        setVaultBusy(false);
      }
    },
    []
  );

  const unlockVault = useCallback(async (password: string): Promise<UnlockedVaultSession> => {
    setVaultBusy(true);
    setVaultError(null);
    try {
      const session = await unlockJournalVault(password, vaultRecordRef.current);
      vaultRecordRef.current = session.record;
      unlockedSessionRef.current = session;
      setVaultRecord(session.record);
      setUnlockedSession(session);
      return session;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Incorrect vault password. Please try again.';
      setVaultError(msg);
      throw err;
    } finally {
      setVaultBusy(false);
    }
  }, []);

  const lockVaultSession = useCallback(async () => {
    await flushPendingVaultSave();
    unlockedSessionRef.current = null;
    setUnlockedSession(null);
    lockNativeVaultKey();
    setVaultModalOpen(false);
    setVaultModalTab('today');
    setVaultError(null);
  }, [flushPendingVaultSave]);

  const openOrCreateDailyEntry = useCallback(
    async (
      dateKey: string = formatLocalDateKey(),
      options?: {
        templateOverride?: JournalTemplateId;
        themeOverride?: PageTheme;
        customBgColorOverride?: string;
        notebookId?: string;
      }
    ): Promise<{ notebookId: string; pageId: string; created: boolean } | null> => {
      const curr = unlockedSessionRef.current;
      if (!curr) return null;
      const res = findOrCreateDailyJournalEntry(curr.payload, dateKey, options);
      if (res.created || res.payload !== curr.payload) {
        await persistVaultPayload(res.payload);
      }
      return {
        notebookId: res.notebookId,
        pageId: res.pageId,
        created: res.created,
      };
    },
    [persistVaultPayload]
  );

  const createJournalBook = useCallback(
    async (
      title: string,
      template: JournalTemplateId,
      theme: PageTheme,
      customBgColor?: string
    ): Promise<{ notebook: Notebook; pageId: string } | null> => {
      const curr = unlockedSessionRef.current;
      if (!curr) return null;
      const newBook = createPrivateJournalNotebook(
        title,
        template,
        theme,
        customBgColor,
        formatLocalDateKey()
      );
      await persistVaultPayload({
        ...curr.payload,
        defaultNotebookId: newBook.id,
        notebooks: [newBook, ...curr.payload.notebooks],
      });
      return { notebook: newBook, pageId: newBook.pages[0].id };
    },
    [persistVaultPayload]
  );

  const updateVaultDefaults = useCallback(
    async (patch: {
      defaultTemplate?: JournalTemplateId;
      defaultTheme?: PageTheme;
      defaultCustomBgColor?: string;
      defaultNotebookId?: string;
    }) => {
      const curr = unlockedSessionRef.current;
      if (!curr) return;
      const nextTheme = patch.defaultTheme ?? curr.payload.defaultTheme;
      const nextDefaultNotebookId =
        patch.defaultNotebookId !== undefined
          ? patch.defaultNotebookId
          : curr.payload.defaultNotebookId;
      await persistVaultPayload({
        ...curr.payload,
        defaultTemplate: patch.defaultTemplate ?? curr.payload.defaultTemplate,
        defaultTheme: nextTheme,
        ...(nextDefaultNotebookId ? { defaultNotebookId: nextDefaultNotebookId } : {}),
        ...(nextTheme === 'custom'
          ? {
              defaultCustomBgColor:
                patch.defaultCustomBgColor ?? curr.payload.defaultCustomBgColor ?? '#10261e',
            }
          : { defaultCustomBgColor: undefined }),
      });
    },
    [persistVaultPayload]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string, nextHint?: string) => {
      const currRecord = unlockedSessionRef.current?.record ?? vaultRecordRef.current;
      if (!currRecord) {
        throw new Error('No Private Journal Vault exists yet.');
      }
      setVaultBusy(true);
      setVaultError(null);
      try {
        await flushPendingVaultSave();
        const latestRecord = unlockedSessionRef.current?.record ?? vaultRecordRef.current ?? currRecord;
        const latestPayload = unlockedSessionRef.current?.payload;
        const updatedSession = await changeVaultPassword(
          latestRecord,
          currentPassword,
          newPassword,
          nextHint
        );
        const mergedSession: UnlockedVaultSession = latestPayload
          ? {
              ...updatedSession,
              payload: latestPayload,
            }
          : updatedSession;
        const saved = latestPayload
          ? await saveJournalVault(mergedSession.key, latestPayload, mergedSession.record)
          : updatedSession.record;
        const finalSession = { ...mergedSession, record: saved };
        vaultRecordRef.current = saved;
        unlockedSessionRef.current = finalSession;
        setVaultRecord(saved);
        setUnlockedSession(finalSession);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to change vault password.';
        setVaultError(msg);
        throw err;
      } finally {
        setVaultBusy(false);
      }
    },
    [flushPendingVaultSave]
  );

  return {
    vaultChecked,
    hasVaultSetup,
    isVaultUnlocked,
    vaultHint,
    vaultRecord,
    unlockedSession,
    privateNotebooks,
    vaultModalOpen,
    vaultModalTab,
    vaultBusy,
    vaultError,
    setVaultModalTab,
    setVaultError,
    openVaultModal,
    closeVaultModal,
    setupVault,
    unlockVault,
    lockVaultSession,
    replacePrivateNotebooks,
    savePrivateNotebook,
    flushPendingVaultSave,
    refreshVaultRecord,
    openOrCreateDailyEntry,
    createJournalBook,
    updateVaultDefaults,
    changePassword,
  };
}
