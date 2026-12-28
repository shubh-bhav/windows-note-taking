import { useCallback, useState } from 'react';
import {
  Notebook,
  NotebookBackupPayload,
  NotebookCoverId,
  NotebookFolder,
  PageTemplate,
  PageTheme,
  RulerState,
  SelectionState,
  ToolKind,
  ZoomBoxState,
} from '../types/notebook';
import { createNotebookFolder, isNotebookTrashed } from '../utils/bookshelf';
import { NotebookPreset, instantiatePresetNotebook } from '../utils/notebookPresets';
import { PageOrientation, PageSizeId } from '../utils/pageSizes';
import { importPdfFileToPages } from '../utils/pdfService';
import {
  StorageLocationStatus,
  chooseStorageFolderAndSync,
  createNotebookBackupPayload,
  deleteNotebookById,
  exportWithFolderPreference,
  reconnectBrowserStorageFolder,
  resetStorageFolderAndSync,
  restoreNotebookBackupPayload,
  saveNotebook,
  setMeta,
} from '../utils/storage';
import { closeTabInList, openTabInList } from '../utils/studioLogic';
import { createBlankNotebook } from '../utils/welcomeNotebook';

interface UseNotebookLibraryActionsOptions {
  notebooks: Notebook[];
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setFolders: React.Dispatch<React.SetStateAction<NotebookFolder[]>>;
  openTabIds: string[];
  setOpenTabIds: React.Dispatch<React.SetStateAction<string[]>>;
  activeNotebookId: string;
  setActiveNotebookId: React.Dispatch<React.SetStateAction<string>>;
  setActivePageId: React.Dispatch<React.SetStateAction<string>>;
  flushPendingSave: () => void;
  clearHistory: () => void;
  mutateActiveNotebook: (updater: (nb: Notebook) => Notebook, pushUndo?: boolean) => void;
  scrollPageIntoView: (pageId: string, delayMs?: number) => void;
  setSelection: React.Dispatch<React.SetStateAction<SelectionState | null>>;
  setSelectedImageId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedShapeId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedTextId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedStickyNoteId: React.Dispatch<React.SetStateAction<string | null>>;
  setEditingTextId: React.Dispatch<React.SetStateAction<string | null>>;
  setActiveRuler: React.Dispatch<React.SetStateAction<RulerState | null>>;
  setZoomBox: React.Dispatch<React.SetStateAction<ZoomBoxState | null>>;
  setActiveTool: React.Dispatch<React.SetStateAction<ToolKind>>;
  setStorageStatus: React.Dispatch<React.SetStateAction<StorageLocationStatus>>;
  setImportNotice: React.Dispatch<React.SetStateAction<string | null>>;
  setExportNotice: React.Dispatch<React.SetStateAction<string | null>>;
  onSavePrivateNotebook?: (notebook: Notebook) => Promise<void> | void;
  onStorageLocationChanged?: () => Promise<void> | void;
}

export function useNotebookLibraryActions({
  notebooks,
  notebooksRef,
  setNotebooks,
  setFolders,
  openTabIds,
  setOpenTabIds,
  activeNotebookId,
  setActiveNotebookId,
  setActivePageId,
  flushPendingSave,
  clearHistory,
  mutateActiveNotebook,
  scrollPageIntoView,
  setSelection,
  setSelectedImageId,
  setSelectedShapeId,
  setSelectedTextId,
  setSelectedStickyNoteId,
  setEditingTextId,
  setActiveRuler,
  setZoomBox,
  setActiveTool,
  setStorageStatus,
  setImportNotice,
  setExportNotice,
  onSavePrivateNotebook,
  onStorageLocationChanged,
}: UseNotebookLibraryActionsOptions) {
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [isImportingPdf, setIsImportingPdf] = useState<boolean>(false);
  const [pendingPdfFile, setPendingPdfFile] = useState<File | null>(null);

  const persistTargetNotebook = useCallback(
    (notebook: Notebook) => {
      if (notebook.isPrivateJournal) {
        if (onSavePrivateNotebook) {
          Promise.resolve(onSavePrivateNotebook(notebook)).catch(() => {});
        }
        return;
      }
      saveNotebook(notebook).catch(() => {});
    },
    [onSavePrivateNotebook]
  );

  const handleSwitchToNotebook = useCallback(
    (id: string, targetPageId?: string) => {
      flushPendingSave();
      const found = notebooksRef.current.find(
        (n) => n.id === id && !isNotebookTrashed(n)
      );
      if (!found) return;
      setOpenTabIds((prev) => openTabInList(prev, id));
      setActiveNotebookId(id);
      const nextPid =
        targetPageId && found.pages.some((p) => p.id === targetPageId)
          ? targetPageId
          : found.pages[0]?.id ?? '';
      setActivePageId(nextPid);
      setSelection(null);
      setSelectedImageId(null);
      setSelectedShapeId(null);
      setSelectedTextId(null);
      setSelectedStickyNoteId(null);
      setEditingTextId(null);
      setActiveRuler(null);
      setZoomBox((prev) => (prev && prev.pageId !== nextPid ? null : prev));
      if (targetPageId) {
        scrollPageIntoView(nextPid, 80);
      }
    },
    [
      flushPendingSave,
      notebooksRef,
      scrollPageIntoView,
      setActiveNotebookId,
      setActivePageId,
      setActiveRuler,
      setEditingTextId,
      setOpenTabIds,
      setSelectedImageId,
      setSelectedShapeId,
      setSelectedStickyNoteId,
      setSelectedTextId,
      setSelection,
      setZoomBox,
    ]
  );

  const handleCloseTab = useCallback(
    (closingId: string) => {
      const { openTabIds: nextTabs, nextActiveId } = closeTabInList(
        openTabIds,
        closingId,
        activeNotebookId
      );
      if (nextTabs.length === 0) return;
      setOpenTabIds(nextTabs);
      if (nextActiveId && nextActiveId !== activeNotebookId) {
        handleSwitchToNotebook(nextActiveId);
      }
    },
    [activeNotebookId, handleSwitchToNotebook, openTabIds, setOpenTabIds]
  );

  const handleCreateNotebook = useCallback(
    async (
      title: string,
      template: PageTemplate,
      theme: PageTheme,
      customBgColor?: string,
      pageSize?: { width: number; height: number },
      coverId?: NotebookCoverId,
      folderId?: string | null
    ) => {
      flushPendingSave();
      const nb = createBlankNotebook(
        title,
        template,
        theme,
        customBgColor,
        pageSize,
        coverId,
        folderId
      );
      await saveNotebook(nb);
      setNotebooks((prev) => [nb, ...prev]);
      setOpenTabIds((prev) => openTabInList(prev, nb.id));
      setActiveNotebookId(nb.id);
      setActivePageId(nb.pages[0].id);
      clearHistory();
    },
    [
      clearHistory,
      flushPendingSave,
      setActiveNotebookId,
      setActivePageId,
      setNotebooks,
      setOpenTabIds,
    ]
  );

  const handleCreatePresetNotebook = useCallback(
    async (
      preset: NotebookPreset,
      options?: {
        title?: string;
        theme?: PageTheme;
        customBgColor?: string;
        folderId?: string | null;
        coverId?: NotebookCoverId;
        pageSizeId?: PageSizeId;
        orientation?: PageOrientation;
      }
    ) => {
      flushPendingSave();
      const nb = instantiatePresetNotebook(preset, options);
      await saveNotebook(nb);
      setNotebooks((prev) => [nb, ...prev]);
      setOpenTabIds((prev) => openTabInList(prev, nb.id));
      setActiveNotebookId(nb.id);
      setActivePageId(nb.pages[0].id);
      clearHistory();
    },
    [
      clearHistory,
      flushPendingSave,
      setActiveNotebookId,
      setActivePageId,
      setNotebooks,
      setOpenTabIds,
    ]
  );

  const handleRenameNotebookById = useCallback(
    (id: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      let updatedTarget: Notebook | null = null;
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.id !== id) return nb;
          updatedTarget = { ...nb, title: trimmed, updatedAt: Date.now() };
          return updatedTarget;
        })
      );
      if (updatedTarget) {
        persistTargetNotebook(updatedTarget);
      }
    },
    [persistTargetNotebook, setNotebooks]
  );

  const handleToggleStarNotebook = useCallback(
    (id: string) => {
      let updatedTarget: Notebook | null = null;
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.id !== id) return nb;
          updatedTarget = { ...nb, starred: !nb.starred, updatedAt: Date.now() };
          return updatedTarget;
        })
      );
      if (updatedTarget) {
        persistTargetNotebook(updatedTarget);
      }
    },
    [persistTargetNotebook, setNotebooks]
  );

  const handleUpdateNotebookMeta = useCallback(
    (id: string, patch: { folderId?: string | null; coverId?: NotebookCoverId }) => {
      let updatedTarget: Notebook | null = null;
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.id !== id) return nb;
          updatedTarget = {
            ...nb,
            ...(patch.folderId !== undefined ? { folderId: patch.folderId } : {}),
            ...(patch.coverId !== undefined ? { coverId: patch.coverId } : {}),
            updatedAt: Date.now(),
          };
          return updatedTarget;
        })
      );
      if (updatedTarget) {
        persistTargetNotebook(updatedTarget);
      }
    },
    [persistTargetNotebook, setNotebooks]
  );

  const handleCreateFolder = useCallback(
    (name: string, color: string) => {
      const folder = createNotebookFolder(name, color);
      setFolders((prev) => {
        const next = [...prev, folder];
        setMeta('notebookFolders', next).catch(() => {});
        return next;
      });
      return folder;
    },
    [setFolders]
  );

  const handleRenameFolder = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setFolders((prev) => {
        const next = prev.map((f) => (f.id === id ? { ...f, name: trimmed } : f));
        setMeta('notebookFolders', next).catch(() => {});
        return next;
      });
    },
    [setFolders]
  );

  const handleDeleteFolder = useCallback(
    (id: string) => {
      setFolders((prev) => {
        const next = prev.filter((f) => f.id !== id);
        setMeta('notebookFolders', next).catch(() => {});
        return next;
      });
      const affected: Notebook[] = [];
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.folderId !== id) return nb;
          const updated = { ...nb, folderId: null, updatedAt: Date.now() };
          affected.push(updated);
          return updated;
        })
      );
      affected.forEach((nb) => saveNotebook(nb).catch(() => {}));
    },
    [setFolders, setNotebooks]
  );

  const handleMoveNotebookToTrash = useCallback(
    (id: string) => {
      const remainingActive = notebooksRef.current.filter(
        (n) => n.id !== id && !isNotebookTrashed(n)
      );
      if (remainingActive.length === 0) return;
      flushPendingSave();
      let updatedTarget: Notebook | null = null;
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.id !== id) return nb;
          updatedTarget = { ...nb, trashedAt: Date.now() };
          return updatedTarget;
        })
      );
      if (updatedTarget) {
        saveNotebook(updatedTarget).catch(() => {});
      }
      const { openTabIds: nextTabs, nextActiveId } = closeTabInList(
        openTabIds,
        id,
        activeNotebookId
      );
      const fallbackActive =
        remainingActive.find((n) => n.id === nextActiveId) ?? remainingActive[0];
      setOpenTabIds(nextTabs.length > 0 ? nextTabs : [fallbackActive.id]);
      if (activeNotebookId === id) {
        setActiveNotebookId(fallbackActive.id);
        setActivePageId(fallbackActive.pages[0]?.id ?? '');
        setSelection(null);
      }
    },
    [
      activeNotebookId,
      flushPendingSave,
      notebooksRef,
      openTabIds,
      setActiveNotebookId,
      setActivePageId,
      setNotebooks,
      setOpenTabIds,
      setSelection,
    ]
  );

  const handleRestoreNotebook = useCallback(
    (id: string) => {
      let restored: Notebook | null = null;
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.id !== id) return nb;
          const { trashedAt: _ignored, ...rest } = nb;
          restored = { ...rest, updatedAt: Date.now() };
          return restored;
        })
      );
      if (restored) {
        saveNotebook(restored).catch(() => {});
      }
    },
    [setNotebooks]
  );

  const handlePermanentDeleteNotebook = useCallback(
    async (id: string) => {
      await deleteNotebookById(id);
      setNotebooks((prev) => prev.filter((n) => n.id !== id));
    },
    [setNotebooks]
  );

  const handleEmptyTrash = useCallback(async () => {
    const trashedIds = notebooksRef.current.filter(isNotebookTrashed).map((n) => n.id);
    if (trashedIds.length === 0) return;
    await Promise.all(trashedIds.map((id) => deleteNotebookById(id).catch(() => {})));
    const trashedSet = new Set(trashedIds);
    setNotebooks((prev) => prev.filter((n) => !trashedSet.has(n.id)));
  }, [notebooksRef, setNotebooks]);

  const handleImportPdf = useCallback(
    async (file: File, target: 'new' | 'append') => {
      setIsImportingPdf(true);
      setImportNotice(null);
      try {
        const { pages } = await importPdfFileToPages(file, 'pure-white');
        if (pages.length === 0) {
          setImportNotice('This PDF has no renderable pages.');
          return;
        }

        const firstPageId = pages[0].id;
        if (target === 'new') {
          flushPendingSave();
          const nb: Notebook = {
            id: `nb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            title: file.name.replace(/\.pdf$/i, ''),
            createdAt: Date.now(),
            updatedAt: Date.now(),
            defaultTemplate: 'blank',
            defaultTheme: 'pure-white',
            pages,
          };
          await saveNotebook(nb);
          setNotebooks((prev) => [nb, ...prev]);
          setOpenTabIds((prev) => openTabInList(prev, nb.id));
          setActiveNotebookId(nb.id);
          setActivePageId(firstPageId);
          clearHistory();
          setSelection(null);
          setSelectedImageId(null);
          setSelectedShapeId(null);
          setActiveTool('fountain');
          scrollPageIntoView(firstPageId, 60);
        } else {
          mutateActiveNotebook((nb) => ({
            ...nb,
            pages: [...nb.pages, ...pages],
          }));
          setActivePageId(firstPageId);
          setSelection(null);
          setSelectedImageId(null);
          setSelectedShapeId(null);
          setActiveTool('fountain');
          scrollPageIntoView(firstPageId, 80);
        }
      } catch (err) {
        setImportNotice(
          err instanceof Error ? err.message : 'Unable to import PDF file.'
        );
      } finally {
        setIsImportingPdf(false);
      }
    },
    [
      clearHistory,
      flushPendingSave,
      mutateActiveNotebook,
      scrollPageIntoView,
      setActiveNotebookId,
      setActivePageId,
      setActiveTool,
      setImportNotice,
      setNotebooks,
      setOpenTabIds,
      setSelectedImageId,
      setSelectedShapeId,
      setSelection,
    ]
  );

  const handleChooseStorageFolder = useCallback(async () => {
    flushPendingSave();
    const res = await chooseStorageFolderAndSync(notebooksRef.current, activeNotebookId);
    setStorageStatus(res.status);
    if (!res.canceled && onStorageLocationChanged) {
      await onStorageLocationChanged();
    }
    if (!res.canceled && res.notebooks.length > 0) {
      setNotebooks(res.notebooks);
      const keep =
        res.notebooks.find((n) => n.id === activeNotebookId) ?? res.notebooks[0];
      setActiveNotebookId(keep.id);
      setActivePageId(keep.pages[0]?.id ?? '');
    }
  }, [
    activeNotebookId,
    flushPendingSave,
    notebooksRef,
    onStorageLocationChanged,
    setActiveNotebookId,
    setActivePageId,
    setNotebooks,
    setStorageStatus,
  ]);

  const handleReconnectStorageFolder = useCallback(async () => {
    flushPendingSave();
    const res = await reconnectBrowserStorageFolder(
      notebooksRef.current,
      activeNotebookId
    );
    setStorageStatus(res.status);
    if (onStorageLocationChanged) {
      await onStorageLocationChanged();
    }
    if (res.notebooks.length > 0) {
      setNotebooks(res.notebooks);
      const keep =
        res.notebooks.find((n) => n.id === activeNotebookId) ?? res.notebooks[0];
      setActiveNotebookId(keep.id);
      setActivePageId(keep.pages[0]?.id ?? '');
    }
  }, [
    activeNotebookId,
    flushPendingSave,
    notebooksRef,
    onStorageLocationChanged,
    setActiveNotebookId,
    setActivePageId,
    setNotebooks,
    setStorageStatus,
  ]);

  const handleResetStorageFolder = useCallback(async () => {
    flushPendingSave();
    const res = await resetStorageFolderAndSync(notebooksRef.current, activeNotebookId);
    setStorageStatus(res.status);
    if (onStorageLocationChanged) {
      await onStorageLocationChanged();
    }
    if (res.notebooks.length > 0) {
      setNotebooks(res.notebooks);
      const keep =
        res.notebooks.find((n) => n.id === activeNotebookId) ?? res.notebooks[0];
      setActiveNotebookId(keep.id);
      setActivePageId(keep.pages[0]?.id ?? '');
    }
  }, [
    activeNotebookId,
    flushPendingSave,
    notebooksRef,
    onStorageLocationChanged,
    setActiveNotebookId,
    setActivePageId,
    setNotebooks,
    setStorageStatus,
  ]);

  const handleExportPdf = useCallback(
    async (pageIds?: string[], notebookId?: string) => {
      const nb = notebookId
        ? notebooks.find((n) => n.id === notebookId)
        : notebooksRef.current.find((n) => n.id === activeNotebookId);
      if (!nb) return;
      flushPendingSave();
      setIsExportingPdf(true);
      setImportNotice(null);
      try {
        const result = await exportWithFolderPreference({
          kind: 'pdf',
          suggestedTitle: nb.title || 'lekhan',
          buildPayload: async () => {
            const { exportNotebookToPdf } = await import('../utils/pdfExport');
            return {
              data: await exportNotebookToPdf(nb, pageIds),
              mimeType: 'application/pdf',
            };
          },
        });
        if (!result.canceled && result.savedLabel) {
          setExportNotice(
            result.method === 'browser-download'
              ? `Exported ${result.savedLabel}`
              : `Saved PDF to ${result.savedLabel}`
          );
        }
      } catch (err) {
        setImportNotice(err instanceof Error ? err.message : 'Unable to export PDF.');
      } finally {
        setIsExportingPdf(false);
      }
    },
    [activeNotebookId, flushPendingSave, notebooks, notebooksRef, setExportNotice, setImportNotice]
  );

  const handleExportCurrentPdf = useCallback(() => {
    void handleExportPdf();
  }, [handleExportPdf]);

  const handleExportNoteBackup = useCallback(
    async (notebookId?: string) => {
      const nb = notebookId
        ? notebooks.find((n) => n.id === notebookId)
        : notebooksRef.current.find((n) => n.id === activeNotebookId);
      if (!nb) return;
      if (nb.isPrivateJournal) {
        setImportNotice('Plaintext .note backup is disabled for encrypted Private Journals.');
        return;
      }
      flushPendingSave();
      setImportNotice(null);
      try {
        const result = await exportWithFolderPreference({
          kind: 'note',
          suggestedTitle: nb.title || 'notebook',
          buildPayload: async () => {
            const payload = await createNotebookBackupPayload(nb);
            return {
              data: JSON.stringify(payload),
              mimeType: 'application/json',
            };
          },
        });
        if (!result.canceled && result.savedLabel) {
          setExportNotice(
            result.method === 'browser-download'
              ? `Exported ${result.savedLabel}`
              : `Saved backup to ${result.savedLabel}`
          );
        }
      } catch (err) {
        setImportNotice(
          err instanceof Error ? err.message : 'Unable to export .note backup.'
        );
      }
    },
    [activeNotebookId, flushPendingSave, notebooks, notebooksRef, setExportNotice, setImportNotice]
  );

  const handleImportNoteBackup = useCallback(
    async (file: File) => {
      flushPendingSave();
      const text = await file.text();
      const parsed = JSON.parse(text) as NotebookBackupPayload;
      const restored = await restoreNotebookBackupPayload(parsed);
      setNotebooks((prev) => [restored, ...prev]);
      setOpenTabIds((prev) => openTabInList(prev, restored.id));
      setActiveNotebookId(restored.id);
      setActivePageId(restored.pages[0]?.id ?? '');
      clearHistory();
    },
    [
      clearHistory,
      flushPendingSave,
      setActiveNotebookId,
      setActivePageId,
      setNotebooks,
      setOpenTabIds,
    ]
  );

  return {
    isExportingPdf,
    isImportingPdf,
    pendingPdfFile,
    setPendingPdfFile,
    handleSwitchToNotebook,
    handleCloseTab,
    handleCreateNotebook,
    handleCreatePresetNotebook,
    handleRenameNotebookById,
    handleToggleStarNotebook,
    handleUpdateNotebookMeta,
    handleCreateFolder,
    handleRenameFolder,
    handleDeleteFolder,
    handleMoveNotebookToTrash,
    handleRestoreNotebook,
    handlePermanentDeleteNotebook,
    handleEmptyTrash,
    handleImportPdf,
    handleChooseStorageFolder,
    handleReconnectStorageFolder,
    handleResetStorageFolder,
    handleExportPdf,
    handleExportCurrentPdf,
    handleExportNoteBackup,
    handleImportNoteBackup,
  };
}
