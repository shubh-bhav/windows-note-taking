import { useCallback, useEffect, useRef } from 'react';
import { Notebook } from '../types/notebook';
import { saveNotebook } from '../utils/storage';

interface UseAutoSaveOptions {
  activeNotebook: Notebook | undefined;
  isLoaded: boolean;
  isUserDrawingRef: React.MutableRefObject<boolean>;
  onSavePrivateNotebook?: (notebook: Notebook) => Promise<void> | void;
}

export function useAutoSave({
  activeNotebook,
  isLoaded,
  isUserDrawingRef,
  onSavePrivateNotebook,
}: UseAutoSaveOptions) {
  const dirtyNotebookRef = useRef<Notebook | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const idleSaveHandleRef = useRef<number | null>(null);
  const fastSaveRequestedRef = useRef<boolean>(false);
  const lastSavedStampRef = useRef<string>('');
  const onSavePrivateRef = useRef(onSavePrivateNotebook);
  onSavePrivateRef.current = onSavePrivateNotebook;

  const persistNotebookTarget = useCallback((notebook: Notebook) => {
    if (notebook.isPrivateJournal) {
      const savePrivate = onSavePrivateRef.current;
      if (savePrivate) {
        Promise.resolve(savePrivate(notebook)).catch(() => {});
      }
      return;
    }
    saveNotebook(notebook).catch(() => {});
  }, []);

  const cancelPendingSaveTimers = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (idleSaveHandleRef.current !== null) {
      if (typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleSaveHandleRef.current);
      } else {
        window.clearTimeout(idleSaveHandleRef.current);
      }
      idleSaveHandleRef.current = null;
    }
  }, []);

  const flushPendingSave = useCallback(() => {
    cancelPendingSaveTimers();
    const pending = dirtyNotebookRef.current;
    if (pending) {
      dirtyNotebookRef.current = null;
      fastSaveRequestedRef.current = false;
      lastSavedStampRef.current = `${pending.id}:${pending.updatedAt}`;
      persistNotebookTarget(pending);
    }
  }, [cancelPendingSaveTimers, persistNotebookTarget]);

  const scheduleAutoSave = useCallback(() => {
    cancelPendingSaveTimers();
    if (!dirtyNotebookRef.current || isUserDrawingRef.current) return;
    const delayMs = fastSaveRequestedRef.current ? 120 : 2500;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      if (isUserDrawingRef.current) {
        // Retry once the active stroke finishes instead of dropping the pending save
        saveTimerRef.current = window.setTimeout(() => {
          saveTimerRef.current = null;
          scheduleAutoSave();
        }, 400);
        return;
      }
      const runPersist = () => {
        idleSaveHandleRef.current = null;
        if (isUserDrawingRef.current) {
          scheduleAutoSave();
          return;
        }
        const toSave = dirtyNotebookRef.current;
        if (toSave) {
          dirtyNotebookRef.current = null;
          fastSaveRequestedRef.current = false;
          lastSavedStampRef.current = `${toSave.id}:${toSave.updatedAt}`;
          persistNotebookTarget(toSave);
        }
      };
      if (delayMs <= 200 || typeof window.requestIdleCallback !== 'function') {
        runPersist();
      } else {
        idleSaveHandleRef.current = window.requestIdleCallback(runPersist, { timeout: 1500 });
      }
    }, delayMs);
  }, [cancelPendingSaveTimers, isUserDrawingRef, persistNotebookTarget]);

  useEffect(() => {
    if (!isLoaded || !activeNotebook) return;
    const stamp = `${activeNotebook.id}:${activeNotebook.updatedAt}`;
    if (lastSavedStampRef.current === '') {
      lastSavedStampRef.current = stamp;
      return;
    }
    if (lastSavedStampRef.current === stamp) return;

    dirtyNotebookRef.current = activeNotebook;
    scheduleAutoSave();
  }, [activeNotebook, isLoaded, scheduleAutoSave]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushPendingSave();
    };
    const onBeforeUnload = () => {
      flushPendingSave();
    };
    const onPageHide = () => {
      flushPendingSave();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onPageHide);
      flushPendingSave();
    };
  }, [flushPendingSave]);

  return {
    dirtyNotebookRef,
    fastSaveRequestedRef,
    cancelPendingSaveTimers,
    flushPendingSave,
    scheduleAutoSave,
  };
}
