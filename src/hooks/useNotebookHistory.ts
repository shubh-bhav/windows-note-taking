import { useCallback, useRef, useState } from 'react';
import { Notebook, NotePage } from '../types/notebook';
import {
  HistoryState,
  applyRedoEntry,
  applyUndoEntry,
  createPageHistoryEntry,
  pushHistoryEntry,
} from '../utils/studioLogic';

const EMPTY_HISTORY: HistoryState = { undoStack: [], redoStack: [] };

export function useNotebookHistory(
  notebooksRef: React.MutableRefObject<Notebook[]>,
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>
) {
  const [history, setHistory] = useState<HistoryState>(EMPTY_HISTORY);
  const historyRef = useRef<HistoryState>(EMPTY_HISTORY);

  const commitState = useCallback((next: HistoryState) => {
    historyRef.current = next;
    setHistory(next);
  }, []);

  const pushPageDelta = useCallback(
    (notebookId: string, beforePage: NotePage, afterPage: NotePage) => {
      const next = pushHistoryEntry(
        historyRef.current,
        createPageHistoryEntry(notebookId, beforePage, afterPage)
      );
      commitState(next);
    },
    [commitState]
  );

  const pushNotebookDelta = useCallback(
    (notebookId: string, before: Notebook, after: Notebook) => {
      const next = pushHistoryEntry(historyRef.current, {
        kind: 'notebook',
        notebookId,
        before,
        after,
      });
      commitState(next);
    },
    [commitState]
  );

  const clearHistory = useCallback(() => {
    commitState(EMPTY_HISTORY);
  }, [commitState]);

  const undo = useCallback(
    (onRestoreTarget?: (notebookId: string, pageId?: string) => void) => {
      const res = applyUndoEntry(notebooksRef.current, historyRef.current);
      if (!res) return false;
      commitState(res.state);
      setNotebooks(res.notebooks);
      onRestoreTarget?.(res.targetNotebookId, res.targetPageId);
      return true;
    },
    [commitState, notebooksRef, setNotebooks]
  );

  const redo = useCallback(
    (onRestoreTarget?: (notebookId: string, pageId?: string) => void) => {
      const res = applyRedoEntry(notebooksRef.current, historyRef.current);
      if (!res) return false;
      commitState(res.state);
      setNotebooks(res.notebooks);
      onRestoreTarget?.(res.targetNotebookId, res.targetPageId);
      return true;
    },
    [commitState, notebooksRef, setNotebooks]
  );

  return {
    canUndo: history.undoStack.length > 0,
    canRedo: history.redoStack.length > 0,
    pushPageDelta,
    pushNotebookDelta,
    clearHistory,
    undo,
    redo,
  };
}
