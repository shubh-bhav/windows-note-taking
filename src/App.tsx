import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clamp,
  eraseStrokesByStroke,
  eraseStrokesPrecision,
  getPointsBounds,
  getStrokeBounds,
  isImageInLasso,
  isStrokeInLasso,
  transformStroke,
  translateStroke,
  Vec2,
} from './engine/inkEngine';
import { CanvasContextMenu, ContextMenuState, QuickPasteDialog } from './components/CanvasContextMenu';
import { BookshelfLibraryModal } from './components/BookshelfLibraryModal';
import { DockPopoverKind, FloatingToolDock } from './components/FloatingToolDock';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { HandwritingZoomBox } from './components/HandwritingZoomBox';
import {
  InsertTemplatePagePopover,
  TemplatePickerAnchor,
} from './components/InsertTemplatePagePopover';
import { JournalVaultModal } from './components/JournalVaultModal';
import { NotebookTabStrip } from './components/NotebookTabStrip';
import { PageCanvas } from './components/PageCanvas';
import { PageGridOverviewModal } from './components/PageGridOverviewModal';
import { PageSidebar } from './components/PageSidebar';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SplitReferencePane } from './components/SplitReferencePane';
import { StickerTrayPopover } from './components/StickerTrayPopover';
import {
  ClipboardNoticeState,
  FocusRevealControls,
  PdfImportChoiceDialog,
  StudioNotices,
} from './components/StudioNotices';
import { TopHeaderBar } from './components/TopHeaderBar';
import { useAutoSave } from './hooks/useAutoSave';
import { useClipboardAndSelection } from './hooks/useClipboardAndSelection';
import { useNotebookHistory } from './hooks/useNotebookHistory';
import { useNotebookLibraryActions } from './hooks/useNotebookLibraryActions';
import { usePenToolSettings } from './hooks/usePenToolSettings';
import { usePrivateJournalVault } from './hooks/usePrivateJournalVault';
import { useStickersAndSplit } from './hooks/useStickersAndSplit';
import { useViewportWindowing } from './hooks/useViewportWindowing';
import { isPageNearViewport } from './utils/scrollPageTracker';
import {
  DockAnchor,
  Notebook,
  NotebookFolder,
  NotePage,
  PageImage,
  PageTemplate,
  PageText,
  PageTheme,
  RulerState,
  SelectionState,
  STANDARD_PAGE_HEIGHT,
  STANDARD_PAGE_WIDTH,
  StickyNote,
  Stroke,
  StudioThemeId,
  ZoomBoxState,
} from './types/notebook';
import {
  insertPresetSpreadIntoNotebook,
  insertTemplatePageIntoNotebook,
  NotebookPreset,
  PageInsertPlacement,
} from './utils/notebookPresets';
import {
  clampMarginPx,
  clampSpacingPx,
  getTemplateMeta,
  pairPagesIntoSpreads,
} from './utils/pageTemplates';
import { normalizeSelectedPdfText } from './utils/pdfTextSelection';
import {
  StorageLocationStatus,
  deleteNotebookById,
  getMeta,
  getStorageLocationStatus,
  listNotebooks,
  openActiveStorageFolder,
  openDocumentWithFolderPreference,
  saveNotebook,
  setMeta,
} from './utils/storage';
import {
  PenPreset,
  PenQuickInkState,
  QuickInkSlotIndex,
  ToolInkMap,
} from './utils/penPresets';
import { SidebarViewMode, setThumbnailQueuePaused } from './utils/thumbnailCache';
import {
  isNotebookTrashed,
  normalizeFolders,
  purgeExpiredTrashNotebooks,
} from './utils/bookshelf';
import { normalizeOpenTabIds, openTabInList } from './utils/studioLogic';
import { DEFAULT_STUDIO_THEME, normalizeStudioThemeId } from './utils/studioThemes';
import { CustomSticker } from './utils/stickers';
import {
  formatLocalDateKey,
  stripPrivateNotebooksFromPublicList,
} from './utils/journalVault';
import { createBlankNotebook, createWelcomeNotebook } from './utils/welcomeNotebook';

const OPEN_TABS_STORAGE_KEY = 'lekhan-open-tabs-v1';

export default function App() {
  const [publicNotebooks, setPublicNotebooks] = useState<Notebook[]>([]);
  const {
    hasVaultSetup,
    isVaultUnlocked,
    vaultHint,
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
  } = usePrivateJournalVault();

  const notebooks = useMemo(
    () => (isVaultUnlocked ? [...privateNotebooks, ...publicNotebooks] : publicNotebooks),
    [isVaultUnlocked, privateNotebooks, publicNotebooks]
  );
  const notebooksRef = useRef<Notebook[]>(notebooks);
  notebooksRef.current = notebooks;

  const setNotebooks = useCallback<React.Dispatch<React.SetStateAction<Notebook[]>>>(
    (updater) => {
      const prevAll = notebooksRef.current;
      const nextAll = typeof updater === 'function' ? updater(prevAll) : updater;
      setPublicNotebooks(stripPrivateNotebooksFromPublicList(nextAll));
      replacePrivateNotebooks(nextAll.filter((n) => Boolean(n.isPrivateJournal)));
    },
    [replacePrivateNotebooks]
  );

  const [folders, setFolders] = useState<NotebookFolder[]>([]);
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [activeNotebookId, setActiveNotebookId] = useState<string>('');
  const [activePageId, setActivePageId] = useState<string>('');
  const [isLoaded, setIsLoaded] = useState(false);

  const activeNotebooksList = useMemo(
    () => notebooks.filter((n) => !isNotebookTrashed(n)),
    [notebooks]
  );

  const publicActiveNotebooksList = useMemo(
    () => publicNotebooks.filter((n) => !isNotebookTrashed(n)),
    [publicNotebooks]
  );

  const activeNotebook = useMemo(
    () =>
      activeNotebooksList.find((n) => n.id === activeNotebookId) ??
      activeNotebooksList[0] ??
      notebooks[0],
    [activeNotebooksList, notebooks, activeNotebookId]
  );
  const activeNotebookRef = useRef<Notebook | undefined>(activeNotebook);
  activeNotebookRef.current = activeNotebook;

  const publicResumeNotebook = useMemo(
    () =>
      publicActiveNotebooksList.find((n) => n.id === activeNotebookId) ??
      publicActiveNotebooksList[0] ??
      publicNotebooks[0],
    [publicActiveNotebooksList, publicNotebooks, activeNotebookId]
  );

  const openTabNotebooks = useMemo(
    () =>
      openTabIds
        .map((id) => activeNotebooksList.find((n) => n.id === id))
        .filter((n): n is Notebook => Boolean(n)),
    [openTabIds, activeNotebooksList]
  );

  useEffect(() => {
    if (!isLoaded) return;
    // Never leak private journal tab IDs into localStorage
    const publicIdSet = new Set(publicNotebooks.map((n) => n.id));
    const publicOnlyTabs = openTabIds.filter((id) => publicIdSet.has(id));
    try {
      localStorage.setItem(OPEN_TABS_STORAGE_KEY, JSON.stringify(publicOnlyTabs));
    } catch {
      // ignore quota errors
    }
  }, [isLoaded, openTabIds, publicNotebooks]);

  // Persist active notebook ID (skip encrypted private journals)
  useEffect(() => {
    if (activeNotebookId && !activeNotebook?.isPrivateJournal) {
      setMeta('activeNotebookId', activeNotebookId).catch(() => {});
    }
  }, [activeNotebookId, activeNotebook?.isPrivateJournal]);

  // Page-delta & notebook-level Undo / Redo history hook
  const {
    canUndo,
    canRedo,
    pushPageDelta,
    pushNotebookDelta,
    clearHistory,
    undo: runHistoryUndo,
    redo: runHistoryRedo,
  } = useNotebookHistory(notebooksRef, setNotebooks);
  const erasePageSnapshotRef = useRef<NotePage | null>(null);
  const transformPageSnapshotRef = useRef<NotePage | null>(null);

  // Studio Overlays & Tools (Ruler, Zoom Box, Global Search)
  const [activeRuler, setActiveRuler] = useState<RulerState | null>(null);
  const [zoomBox, setZoomBox] = useState<ZoomBoxState | null>(null);
  const [globalSearchOpen, setGlobalSearchOpen] = useState<boolean>(false);

  // UI & Viewport state
  const [uiDark, setUiDark] = useState<boolean>(true);
  const [studioTheme, setStudioTheme] = useState<StudioThemeId>(DEFAULT_STUDIO_THEME);
  const [themePopoverOpen, setThemePopoverOpen] = useState<boolean>(false);
  const [pageStyleOpen, setPageStyleOpen] = useState<boolean>(false);
  const [pomodoroOpen, setPomodoroOpen] = useState<boolean>(false);
  const [spreadView, setSpreadView] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );
  const [applyTemplateGlobally, setApplyTemplateGlobally] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(
    typeof window !== 'undefined' && window.innerWidth < 640 ? 0.44 : 0.95
  );
  const [spacePanning, setSpacePanning] = useState<boolean>(false);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [selectedStickyNoteId, setSelectedStickyNoteId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [quickPasteTarget, setQuickPasteTarget] = useState<{ pageId: string; x: number; y: number } | null>(null);
  const [selection, setSelection] = useState<SelectionState | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<ClipboardNoticeState | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [autoHideChrome, setAutoHideChrome] = useState<boolean>(false);
  const [chromeHidden, setChromeHidden] = useState<boolean>(false);
  const focusIdleTimerRef = useRef<number | null>(null);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const [sidebarViewMode, setSidebarViewMode] = useState<SidebarViewMode>('preview');
  const [dockAnchor, setDockAnchor] = useState<DockAnchor>('bottom');
  const [openDockPopover, setOpenDockPopover] = useState<DockPopoverKind>(null);
  const [gridOverviewOpen, setGridOverviewOpen] = useState<boolean>(false);
  const [templatePickerAnchor, setTemplatePickerAnchor] = useState<TemplatePickerAnchor | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageLocationStatus>({
    backend: 'browser-default',
    canPickFolder: false,
    canOpenFolder: false,
    folderLabel: null,
  });

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const panDragRef = useRef<{ startX: number; startY: number; scrollLeft: number; scrollTop: number } | null>(
    null
  );
  const contextInsertPosRef = useRef<{ pageId: string; x: number; y: number } | null>(null);
  const lastHoverPointRef = useRef<{ pageId: string; x: number; y: number } | null>(null);
  const contextImageInputRef = useRef<HTMLInputElement | null>(null);
  const contextPdfInputRef = useRef<HTMLInputElement | null>(null);
  const activePageIdRef = useRef<string>(activePageId);
  activePageIdRef.current = activePageId;
  const applyTemplateGloballyRef = useRef<boolean>(applyTemplateGlobally);
  applyTemplateGloballyRef.current = applyTemplateGlobally;
  const isUserDrawingRef = useRef<boolean>(false);
  const clearPdfTextSelectionRef = useRef<() => void>(() => {});
  const handleClearPdfTextSelectionProxy = useCallback(() => {
    clearPdfTextSelectionRef.current();
  }, []);

  const {
    activeTool,
    setActiveTool,
    activeShapeKind,
    setActiveShapeKind,
    toolInks,
    penQuickInks,
    penPresets,
    activePresetIndex,
    penColor,
    penWidthMm,
    penOpacity,
    shapeSnapEnabled,
    eraserMode,
    setEraserMode,
    eraserSizePx,
    setEraserSizePx,
    eraserHighlighterOnly,
    inkCycleHud,
    hydratePenSettings,
    handleSelectTool,
    handleChangePenColor,
    handleSelectQuickInkSlot,
    handleCycleActivePenInk,
    handleChangeWidthMm,
    handleChangePenOpacity,
    handleApplyPenPreset,
    handleSavePenPreset,
    handleToggleShapeSnap,
    handleToggleEraserHighlighterOnly,
  } = usePenToolSettings({
    setSelection,
    setSelectedImageId,
    setSelectedShapeId,
    setSelectedTextId,
    setSelectedStickyNoteId,
    setEditingTextId,
    onClearPdfTextSelection: handleClearPdfTextSelectionProxy,
  });

  const {
    fastSaveRequestedRef,
    cancelPendingSaveTimers,
    flushPendingSave,
    scheduleAutoSave,
    dirtyNotebookRef,
  } = useAutoSave({
    activeNotebook,
    isLoaded,
    isUserDrawingRef,
    onSavePrivateNotebook: savePrivateNotebook,
  });

  const thumbnailContextActiveRef = useRef<boolean>(true);

  const {
    nearPageIds,
    settledZoom,
    isZoomSettling,
    zoomSettlingRef,
    scrollPageIntoView,
  } = useViewportWindowing({
    isLoaded,
    viewportRef,
    pageRefs,
    activeNotebook,
    activeNotebookRef,
    activePageIdRef,
    setActivePageId,
    isUserDrawingRef,
    zoom,
    layoutKey: spreadView ? 'spread' : 'single',
  });

  const mutateActivePage = useCallback(
    (pageId: string, updater: (page: NotePage) => NotePage, pushUndo = true) => {
      const nb = activeNotebookRef.current;
      if (!nb) return;
      const beforePage = nb.pages.find((p) => p.id === pageId);
      if (!beforePage) return;
      const afterPage = updater(beforePage);
      if (afterPage === beforePage) return;
      if (pushUndo) {
        pushPageDelta(nb.id, beforePage, afterPage);
      }
      setNotebooks((prev) =>
        prev.map((item) =>
          item.id === nb.id
            ? {
                ...item,
                updatedAt: Date.now(),
                pages: item.pages.map((p) => (p.id === pageId ? afterPage : p)),
              }
            : item
        )
      );
    },
    [pushPageDelta]
  );

  const mutateActiveNotebook = useCallback(
    (updater: (nb: Notebook) => Notebook, pushUndo = true) => {
      const nb = activeNotebookRef.current;
      if (!nb) return;
      const updated = updater(nb);
      if (updated === nb) return;
      const stamped = { ...updated, updatedAt: Date.now() };
      if (pushUndo) {
        pushNotebookDelta(nb.id, nb, stamped);
      }
      setNotebooks((prev) => prev.map((item) => (item.id === nb.id ? stamped : item)));
    },
    [pushNotebookDelta]
  );

  const {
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
  } = useNotebookLibraryActions({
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
    onSavePrivateNotebook: savePrivateNotebook,
    onStorageLocationChanged: async () => {
      await refreshVaultRecord({ lockExistingSession: true });
    },
  });

  const {
    internalClipboardRef,
    blurCountRef,
    hasSelectionClipboard,
    setHasSelectionClipboard,
    selectedPdfText,
    clearPdfTextSelection,
    insertImageFileToPage,
    insertTextToPage,
    copyTextToClipboard,
    copyImageToClipboard,
    handleCopySelectedPdfText,
    handleCaptureSnapshot,
    handleCaptureFullPageSnapshot,
    copySelectionToClipboard,
    cutSelectionToClipboard,
    handlePasteSelectionAtMenu,
    handlePasteFromContextMenu,
  } = useClipboardAndSelection({
    activeNotebook,
    activeNotebookRef,
    activePageId,
    activePageIdRef,
    activeTool,
    selection,
    lastHoverPointRef,
    mutateActiveNotebook,
    setActiveTool,
    setSelection,
    setSelectedImageId,
    setSelectedShapeId,
    setSelectedTextId,
    setSelectedStickyNoteId,
    setEditingTextId,
    setQuickPasteTarget,
    setClipboardNotice,
    setImportNotice,
  });
  clearPdfTextSelectionRef.current = clearPdfTextSelection;

  const {
    customStickers,
    stickerTrayOpen,
    setStickerTrayOpen,
    splitScreenOpen,
    setSplitScreenOpen,
    splitRatio,
    setSplitRefPageId,
    splitContainerRef,
    resolvedSplitTarget,
    hydrateStickersAndSplit,
    handleInsertBuiltInStamp,
    handleInsertCustomSticker,
    handleSaveLassoAsSticker,
    handleDeleteCustomSticker,
    handleToggleSplitScreen,
    handleSelectSplitRefNotebook,
    handleSwapSplitWithActive,
    handleClipReferenceToActiveNotes,
    handleSplitDividerPointerDown,
    handleSplitDividerPointerMove,
    handleSplitDividerPointerUp,
  } = useStickersAndSplit({
    notebooksRef,
    activeNotebooksList,
    activeNotebookId,
    activePageId,
    activePageIdRef,
    openTabIds,
    lastHoverPointRef,
    selection,
    mutateActivePage,
    handleSwitchToNotebook,
    setActiveTool,
    setSelectedImageId,
    setSelectedShapeId,
    setSelectedTextId,
    setSelectedStickyNoteId,
    setSpreadView,
    setClipboardNotice,
    setImportNotice,
  });

  useEffect(() => {
    if (!exportNotice) return;
    const id = window.setTimeout(() => setExportNotice(null), 4200);
    return () => window.clearTimeout(id);
  }, [exportNotice]);

  useEffect(() => {
    if (!clipboardNotice) return;
    const id = window.setTimeout(() => setClipboardNotice(null), 3800);
    return () => window.clearTimeout(id);
  }, [clipboardNotice]);

  // Sync dark mode class and studio color theme attribute on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (uiDark) root.classList.add('dark');
    else root.classList.remove('dark');
    root.dataset.studioTheme = studioTheme;
  }, [uiDark, studioTheme]);

  // Keep fullscreen state synced with browser fullscreen events (e.g. Esc key)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const clearFocusIdleTimer = useCallback(() => {
    if (focusIdleTimerRef.current !== null) {
      window.clearTimeout(focusIdleTimerRef.current);
      focusIdleTimerRef.current = null;
    }
  }, []);

  const hasAnyPopoverOpen =
    themePopoverOpen ||
    pageStyleOpen ||
    pomodoroOpen ||
    Boolean(openDockPopover) ||
    drawerOpen ||
    gridOverviewOpen ||
    Boolean(templatePickerAnchor) ||
    stickerTrayOpen ||
    globalSearchOpen ||
    showShortcuts ||
    vaultModalOpen;

  const scheduleFocusAutoHide = useCallback(() => {
    clearFocusIdleTimer();
    if (!isFullscreen || !autoHideChrome || hasAnyPopoverOpen) return;
    focusIdleTimerRef.current = window.setTimeout(() => {
      focusIdleTimerRef.current = null;
      setChromeHidden(true);
    }, 2600);
  }, [clearFocusIdleTimer, isFullscreen, autoHideChrome, hasAnyPopoverOpen]);

  const revealFocusChrome = useCallback(() => {
    setChromeHidden(false);
    scheduleFocusAutoHide();
  }, [scheduleFocusAutoHide]);

  useEffect(() => {
    if (!isFullscreen || !autoHideChrome) {
      clearFocusIdleTimer();
      setChromeHidden(false);
      return;
    }
    if (hasAnyPopoverOpen) {
      clearFocusIdleTimer();
      setChromeHidden(false);
      return;
    }
    scheduleFocusAutoHide();
    return () => {
      clearFocusIdleTimer();
    };
  }, [isFullscreen, autoHideChrome, hasAnyPopoverOpen, scheduleFocusAutoHide, clearFocusIdleTimer]);

  const handleToggleFullscreen = useCallback(() => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    if (next) {
      setSidebarOpen(false);
      setChromeHidden(false);
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      setChromeHidden(false);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [isFullscreen]);

  // Load notebooks from IndexedDB on boot (purge >30-day expired trash)
  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const rawAll = stripPrivateNotebooksFromPublicList(await listNotebooks());
        const { kept, purgedIds } = purgeExpiredTrashNotebooks(rawAll);
        purgedIds.forEach((id) => {
          deleteNotebookById(id).catch(() => {});
        });

        let all = kept;
        let activeList = all.filter((n) => !isNotebookTrashed(n));
        const seeded = await getMeta<boolean>('welcomeSeeded');
        if (activeList.length === 0 && !seeded) {
          const welcome = createWelcomeNotebook();
          await saveNotebook(welcome);
          await setMeta('welcomeSeeded', true);
          all = [welcome, ...all];
          activeList = [welcome];
        } else if (activeList.length === 0) {
          const blank = createBlankNotebook('My Notes');
          await saveNotebook(blank);
          all = [blank, ...all];
          activeList = [blank];
        }

        const lastActiveId = await getMeta<string>('activeNotebookId');
        const savedViewMode = await getMeta<SidebarViewMode>('sidebarViewMode');
        const savedPenPresets = await getMeta<PenPreset[]>('penPresets');
        const savedToolInks = await getMeta<ToolInkMap>('toolInks');
        const savedQuickInks = await getMeta<PenQuickInkState>('penQuickInks');
        const savedFolders = await getMeta<NotebookFolder[]>('notebookFolders');
        const savedDockAnchor = await getMeta<DockAnchor>('toolDockAnchor');
        const savedStudioTheme = await getMeta<string>('studioTheme');
        const savedUiDark = await getMeta<boolean>('uiDark');
        const savedSpreadView = await getMeta<boolean>('spreadView');
        const savedCustomStickers = await getMeta<CustomSticker[]>('customStickers');
        const savedSplitRatio = await getMeta<number>('splitRatio');
        const initialNb = activeList.find((n) => n.id === lastActiveId) ?? activeList[0];
        const status = await getStorageLocationStatus();

        let savedTabs: string[] = [];
        try {
          const rawTabs = localStorage.getItem(OPEN_TABS_STORAGE_KEY);
          if (rawTabs) {
            const parsed = JSON.parse(rawTabs);
            if (Array.isArray(parsed)) {
              savedTabs = parsed.filter((t): t is string => typeof t === 'string');
            }
          }
        } catch {
          // ignore invalid localStorage tabs
        }
        const initialTabs = openTabInList(
          normalizeOpenTabIds(savedTabs, all),
          initialNb.id
        );

        if (!mounted) return;
        setPublicNotebooks(all);
        setFolders(normalizeFolders(savedFolders));
        setOpenTabIds(initialTabs);
        setActiveNotebookId(initialNb.id);
        setActivePageId(initialNb.pages[0]?.id ?? '');
        if (savedViewMode === 'preview' || savedViewMode === 'compact') {
          setSidebarViewMode(savedViewMode);
        }
        hydratePenSettings({
          penPresets: savedPenPresets,
          toolInks: savedToolInks,
          penQuickInks: savedQuickInks,
        });
        if (
          savedDockAnchor === 'bottom' ||
          savedDockAnchor === 'left' ||
          savedDockAnchor === 'top'
        ) {
          setDockAnchor(savedDockAnchor);
        }
        if (savedStudioTheme !== undefined) {
          setStudioTheme(normalizeStudioThemeId(savedStudioTheme));
        }
        if (typeof savedUiDark === 'boolean') {
          setUiDark(savedUiDark);
        }
        if (typeof savedSpreadView === 'boolean') {
          setSpreadView(savedSpreadView);
        }
        hydrateStickersAndSplit(savedCustomStickers, savedSplitRatio);
        setStorageStatus(status);
        setIsLoaded(true);
      } catch {
        const fallback = createWelcomeNotebook();
        if (!mounted) return;
        setPublicNotebooks([fallback]);
        setOpenTabIds([fallback.id]);
        setActiveNotebookId(fallback.id);
        setActivePageId(fallback.pages[0]?.id ?? '');
        setIsLoaded(true);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [hydratePenSettings, hydrateStickersAndSplit]);

  useEffect(() => {
    const hasVisibleThumbSurface =
      gridOverviewOpen || (sidebarOpen && sidebarViewMode === 'preview');
    thumbnailContextActiveRef.current = hasVisibleThumbSurface;
    setThumbnailQueuePaused(
      isUserDrawingRef.current || !hasVisibleThumbSurface || isZoomSettling
    );
  }, [gridOverviewOpen, sidebarOpen, sidebarViewMode, isZoomSettling]);

  const handleDrawingStateChange = useCallback(
    (drawing: boolean) => {
      isUserDrawingRef.current = drawing;
      setThumbnailQueuePaused(
        drawing || !thumbnailContextActiveRef.current || zoomSettlingRef.current
      );
      if (drawing) {
        cancelPendingSaveTimers();
        if (isFullscreen && autoHideChrome && !hasAnyPopoverOpen) {
          clearFocusIdleTimer();
          setChromeHidden(true);
        }
      } else {
        if (dirtyNotebookRef.current) {
          scheduleAutoSave();
        }
      }
    },
    [
      cancelPendingSaveTimers,
      scheduleAutoSave,
      dirtyNotebookRef,
      zoomSettlingRef,
      isFullscreen,
      autoHideChrome,
      hasAnyPopoverOpen,
      clearFocusIdleTimer,
    ]
  );

  const handleUndo = useCallback(() => {
    runHistoryUndo((targetNbId, targetPageId) => {
      setSelection(null);
      setSelectedShapeId(null);
      setOpenTabIds((prev) => openTabInList(prev, targetNbId));
      setActiveNotebookId(targetNbId);
      if (targetPageId) {
        setActivePageId(targetPageId);
      }
    });
  }, [runHistoryUndo]);

  const handleRedo = useCallback(() => {
    runHistoryRedo((targetNbId, targetPageId) => {
      setSelection(null);
      setSelectedShapeId(null);
      setOpenTabIds((prev) => openTabInList(prev, targetNbId));
      setActiveNotebookId(targetNbId);
      if (targetPageId) {
        setActivePageId(targetPageId);
      }
    });
  }, [runHistoryRedo]);

  const handleFitWidth = useCallback(() => {
    const vp = viewportRef.current;
    const pages = activeNotebook?.pages ?? [];
    const page = pages.find((p) => p.id === activePageId) ?? pages[0];
    if (!vp || !page) return;
    const available = Math.max(320, vp.clientWidth - 64);
    if (spreadView && vp.clientWidth >= 900) {
      const idx = Math.max(0, pages.findIndex((p) => p.id === page.id));
      const spreadStart = idx - (idx % 2);
      const first = pages[spreadStart];
      const second = pages[spreadStart + 1];
      const targetWidth = second ? first.width + second.width + 16 : first.width;
      setZoom(clamp(Number((available / targetWidth).toFixed(2)), 0.25, 4));
      return;
    }
    setZoom(clamp(Number((available / page.width).toFixed(2)), 0.25, 4));
  }, [activeNotebook, activePageId, spreadView]);

  const handleToggleSpreadView = useCallback(() => {
    setSpreadView((prev) => {
      const next = !prev;
      setMeta('spreadView', next).catch(() => {});
      if (next) {
        setSplitScreenOpen(false);
        const vp = viewportRef.current;
        const pages = activeNotebookRef.current?.pages ?? [];
        const page = pages.find((p) => p.id === activePageIdRef.current) ?? pages[0];
        if (vp && page && vp.clientWidth >= 900) {
          const idx = Math.max(0, pages.findIndex((p) => p.id === page.id));
          const spreadStart = idx - (idx % 2);
          const first = pages[spreadStart];
          const second = pages[spreadStart + 1];
          const spreadW = second ? first.width + second.width + 16 : first.width;
          const available = Math.max(320, vp.clientWidth - 64);
          setZoom((currZoom) =>
            spreadW * currZoom > available
              ? clamp(Number((available / spreadW).toFixed(2)), 0.25, 4)
              : currZoom
          );
        }
      }
      return next;
    });
  }, [setSplitScreenOpen]);

  const handleDeleteSelection = useCallback(() => {
    if (selectedStickyNoteId) {
      const targetPage = activeNotebookRef.current?.pages.find((p) =>
        (p.stickyNotes ?? []).some((s) => s.id === selectedStickyNoteId)
      );
      if (targetPage) {
        mutateActivePage(targetPage.id, (p) => ({
          ...p,
          stickyNotes: (p.stickyNotes ?? []).filter((s) => s.id !== selectedStickyNoteId),
        }));
      }
      setSelectedStickyNoteId(null);
      return;
    }
    if (selectedTextId && !editingTextId) {
      const targetPage = activeNotebookRef.current?.pages.find((p) =>
        (p.texts ?? []).some((t) => t.id === selectedTextId)
      );
      if (targetPage) {
        mutateActivePage(targetPage.id, (p) => ({
          ...p,
          texts: (p.texts ?? []).filter((t) => t.id !== selectedTextId),
        }));
      }
      setSelectedTextId(null);
      return;
    }
    if (selectedImageId) {
      const targetPage = activeNotebookRef.current?.pages.find((p) =>
        p.images.some((i) => i.id === selectedImageId)
      );
      const targetImage = targetPage?.images.find((i) => i.id === selectedImageId);
      if (targetImage?.locked) return;
      if (targetPage) {
        mutateActivePage(targetPage.id, (p) => ({
          ...p,
          images: p.images.filter((i) => i.id !== selectedImageId),
        }));
      }
      setSelectedImageId(null);
      return;
    }
    if (selectedShapeId) {
      const targetPage = activeNotebookRef.current?.pages.find((p) =>
        p.strokes.some((s) => s.id === selectedShapeId && s.isShape)
      );
      const targetShape = targetPage?.strokes.find((s) => s.id === selectedShapeId);
      if (targetShape?.locked) return;
      if (targetPage && targetShape) {
        mutateActivePage(targetPage.id, (p) => ({
          ...p,
          strokes: p.strokes.filter((s) => s.id !== selectedShapeId),
        }));
        setSelectedShapeId(null);
      }
      return;
    }
    if (!selection) return;
    const sIds = new Set(selection.strokeIds);
    const iIds = new Set(selection.imageIds);
    mutateActivePage(selection.pageId, (p) => ({
      ...p,
      strokes: p.strokes.filter((s) => !sIds.has(s.id) || Boolean(s.locked)),
      images: p.images.filter((i) => !iIds.has(i.id) || Boolean(i.locked)),
    }));
    setSelection(null);
  }, [
    selectedStickyNoteId,
    selectedTextId,
    editingTextId,
    selectedImageId,
    selectedShapeId,
    selection,
    mutateActivePage,
  ]);

  const handleToggleRuler = useCallback(() => {
    setActiveRuler((prev) => {
      if (prev) return null;
      const nb = activeNotebookRef.current;
      const page =
        nb?.pages.find((p) => p.id === activePageIdRef.current) ?? nb?.pages[0];
      return {
        x: Math.round((page?.width ?? STANDARD_PAGE_WIDTH) * 0.5),
        y: Math.round((page?.height ?? STANDARD_PAGE_HEIGHT) * 0.45),
        angleDeg: 0,
        length: 480,
        height: 64,
      };
    });
  }, []);

  const handleToggleZoomBox = useCallback(() => {
    if (zoomBox) {
      setZoomBox(null);
      return;
    }
    const nb = activeNotebookRef.current;
    const pid = activePageIdRef.current || nb?.pages[0]?.id;
    if (!pid) return;
    setActiveTool((curr) =>
      curr === 'pan' ||
      curr === 'shape' ||
      curr === 'lasso' ||
      curr === 'textSelect' ||
      curr === 'snapshot'
        ? 'fountain'
        : curr
    );
    setZoomBox({
      pageId: pid,
      x: 48,
      y: 140,
      width: 320,
      height: 96,
      zoom: 2.25,
    });
  }, [zoomBox]);

  const handleMoveZoomBox = useCallback((x: number, y: number) => {
    setZoomBox((prev) => (prev ? { ...prev, x, y } : null));
  }, []);

  // Ctrl + Scroll zoom & focus scroll auto-hide
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        setZoom((z) => clamp(Number((z + delta).toFixed(2)), 0.25, 4));
      }
    };
    const onScroll = () => {
      if (isFullscreen && autoHideChrome && !hasAnyPopoverOpen && !chromeHidden) {
        clearFocusIdleTimer();
        setChromeHidden(true);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('scroll', onScroll);
    };
  }, [isLoaded, isFullscreen, autoHideChrome, hasAnyPopoverOpen, chromeHidden, clearFocusIdleTimer]);

  // Stroke handlers (lightweight page-delta undo history)
  const handleCommitStroke = useCallback(
    (pageId: string, stroke: Stroke) => {
      mutateActivePage(pageId, (p) => ({
        ...p,
        strokes: [...p.strokes, stroke],
      }));
    },
    [mutateActivePage]
  );

  const handleEraseAt = useCallback(
    (pageId: string, x: number, y: number, isFirstInBatch: boolean) => {
      const curNb = activeNotebookRef.current;
      const curPage = curNb?.pages.find((p) => p.id === pageId);
      if (!curPage || curPage.strokes.length === 0) return;

      if (isFirstInBatch) {
        erasePageSnapshotRef.current = curPage;
      }
      const radiusPage = eraserSizePx;

      setNotebooks((prev) => {
        let anyChanged = false;
        const nextNotebooks = prev.map((nb) => {
          if (nb.id !== activeNotebookId) return nb;
          let nbChanged = false;
          const nextPages = nb.pages.map((p) => {
            if (p.id !== pageId) return p;
            if (eraserMode === 'stroke') {
              const res = eraseStrokesByStroke(p.strokes, x, y, radiusPage, eraserHighlighterOnly);
              if (!res.changed) return p;
              nbChanged = true;
              return { ...p, strokes: res.strokes };
            } else {
              const res = eraseStrokesPrecision(
                p.strokes,
                x,
                y,
                radiusPage,
                eraserHighlighterOnly,
                () => `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
              );
              if (!res.changed) return p;
              nbChanged = true;
              return { ...p, strokes: res.strokes };
            }
          });
          if (!nbChanged) return nb;
          anyChanged = true;
          return { ...nb, pages: nextPages, updatedAt: Date.now() };
        });
        return anyChanged ? nextNotebooks : prev;
      });
    },
    [activeNotebookId, eraserMode, eraserSizePx, eraserHighlighterOnly]
  );

  const handleEndEraseBatch = useCallback(
    (pageId: string) => {
      const snapPage = erasePageSnapshotRef.current;
      erasePageSnapshotRef.current = null;
      const currentNb = activeNotebookRef.current;
      if (!snapPage || !currentNb) return;
      const afterPage = currentNb.pages.find((p) => p.id === pageId);
      if (afterPage && snapPage.strokes !== afterPage.strokes) {
        pushPageDelta(currentNb.id, snapPage, afterPage);
      }
    },
    [pushPageDelta]
  );

  // Lasso selection
  const computeSelectionBounds = (page: NotePage, strokeIds: string[], imageIds: string[]) => {
    const pts: Vec2[] = [];
    for (const s of page.strokes) {
      if (strokeIds.includes(s.id)) {
        const b = getStrokeBounds(s);
        pts.push({ x: b.x, y: b.y }, { x: b.x + b.width, y: b.y + b.height });
      }
    }
    for (const img of page.images) {
      if (imageIds.includes(img.id)) {
        pts.push({ x: img.x, y: img.y }, { x: img.x + img.width, y: img.y + img.height });
      }
    }
    return getPointsBounds(pts);
  };

  const handleCompleteLasso = useCallback(
    (pageId: string, polygon: Vec2[]) => {
      const page = activeNotebookRef.current?.pages.find((p) => p.id === pageId);
      if (!page) return;
      const polyBounds = getPointsBounds(polygon);
      const strokeIds = page.strokes
        .filter((s) => isStrokeInLasso(s, polygon, polyBounds))
        .map((s) => s.id);
      const imageIds = page.images.filter((i) => isImageInLasso(i, polygon)).map((i) => i.id);
      if (strokeIds.length === 0 && imageIds.length === 0) {
        setSelection(null);
        return;
      }
      setSelection({
        pageId,
        strokeIds,
        imageIds,
        bounds: computeSelectionBounds(page, strokeIds, imageIds),
      });
    },
    []
  );

  const handleMoveSelection = useCallback(
    (dx: number, dy: number, commit: boolean) => {
      const curNb = activeNotebookRef.current;
      if (!selection || !curNb) return;
      if (!transformPageSnapshotRef.current && !commit) {
        transformPageSnapshotRef.current =
          curNb.pages.find((p) => p.id === selection.pageId) ?? null;
      }

      if (dx !== 0 || dy !== 0) {
        const sSet = new Set(selection.strokeIds);
        const iSet = new Set(selection.imageIds);
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== activeNotebookId) return nb;
            return {
              ...nb,
              updatedAt: Date.now(),
              pages: nb.pages.map((p) =>
                p.id === selection.pageId
                  ? {
                      ...p,
                      strokes: p.strokes.map((s) => (sSet.has(s.id) ? translateStroke(s, dx, dy) : s)),
                      images: p.images.map((im) =>
                        iSet.has(im.id) ? { ...im, x: im.x + dx, y: im.y + dy } : im
                      ),
                    }
                  : p
              ),
            };
          })
        );
        setSelection((sel) =>
          sel
            ? {
                ...sel,
                bounds: { ...sel.bounds, x: sel.bounds.x + dx, y: sel.bounds.y + dy },
              }
            : null
        );
      }

      if (commit && transformPageSnapshotRef.current) {
        const beforePage = transformPageSnapshotRef.current;
        transformPageSnapshotRef.current = null;
        const afterPage = notebooksRef.current
          .find((n) => n.id === activeNotebookId)
          ?.pages.find((p) => p.id === selection.pageId);
        if (afterPage) {
          pushPageDelta(activeNotebookId, beforePage, afterPage);
        }
      }
    },
    [selection, activeNotebookId, pushPageDelta]
  );

  const handleScaleSelection = useCallback(
    (ox: number, oy: number, sx: number, sy: number, commit: boolean) => {
      const curNb = activeNotebookRef.current;
      if (!selection || !curNb) return;
      if (!transformPageSnapshotRef.current && !commit) {
        transformPageSnapshotRef.current =
          curNb.pages.find((p) => p.id === selection.pageId) ?? null;
      }

      if (sx !== 1 || sy !== 1) {
        const sSet = new Set(selection.strokeIds);
        const iSet = new Set(selection.imageIds);
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== activeNotebookId) return nb;
            return {
              ...nb,
              updatedAt: Date.now(),
              pages: nb.pages.map((p) => {
                if (p.id !== selection.pageId) return p;
                const nextStrokes = p.strokes.map((s) =>
                  sSet.has(s.id) ? transformStroke(s, { x: ox, y: oy }, sx, sy, 0) : s
                );
                const nextImages = p.images.map((im) =>
                  iSet.has(im.id)
                    ? {
                        ...im,
                        x: ox + (im.x - ox) * sx,
                        y: oy + (im.y - oy) * sy,
                        width: Math.max(24, im.width * sx),
                        height: Math.max(24, im.height * sy),
                      }
                    : im
                );
                const nextPage = { ...p, strokes: nextStrokes, images: nextImages };
                setSelection((sel) =>
                  sel
                    ? {
                        ...sel,
                        bounds: computeSelectionBounds(nextPage, sel.strokeIds, sel.imageIds),
                      }
                    : null
                );
                return nextPage;
              }),
            };
          })
        );
      }

      if (commit && transformPageSnapshotRef.current) {
        const beforePage = transformPageSnapshotRef.current;
        transformPageSnapshotRef.current = null;
        const afterPage = notebooksRef.current
          .find((n) => n.id === activeNotebookId)
          ?.pages.find((p) => p.id === selection.pageId);
        if (afterPage) {
          pushPageDelta(activeNotebookId, beforePage, afterPage);
        }
      }
    },
    [selection, activeNotebookId, pushPageDelta]
  );

  const handleRotateSelection = useCallback(
    (cx: number, cy: number, angleRad: number, commit: boolean) => {
      const curNb = activeNotebookRef.current;
      if (!selection || !curNb) return;
      if (!transformPageSnapshotRef.current && !commit) {
        transformPageSnapshotRef.current =
          curNb.pages.find((p) => p.id === selection.pageId) ?? null;
      }

      if (angleRad !== 0) {
        const sSet = new Set(selection.strokeIds);
        const iSet = new Set(selection.imageIds);
        const deg = (angleRad * 180) / Math.PI;
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== activeNotebookId) return nb;
            return {
              ...nb,
              updatedAt: Date.now(),
              pages: nb.pages.map((p) => {
                if (p.id !== selection.pageId) return p;
                const nextStrokes = p.strokes.map((s) =>
                  sSet.has(s.id) ? transformStroke(s, { x: cx, y: cy }, 1, 1, angleRad) : s
                );
                const nextImages = p.images.map((im) =>
                  iSet.has(im.id) ? { ...im, rotation: im.rotation + deg } : im
                );
                const nextPage = { ...p, strokes: nextStrokes, images: nextImages };
                setSelection((sel) =>
                  sel
                    ? {
                        ...sel,
                        bounds: computeSelectionBounds(nextPage, sel.strokeIds, sel.imageIds),
                      }
                    : null
                );
                return nextPage;
              }),
            };
          })
        );
      }

      if (commit && transformPageSnapshotRef.current) {
        const beforePage = transformPageSnapshotRef.current;
        transformPageSnapshotRef.current = null;
        const afterPage = notebooksRef.current
          .find((n) => n.id === activeNotebookId)
          ?.pages.find((p) => p.id === selection.pageId);
        if (afterPage) {
          pushPageDelta(activeNotebookId, beforePage, afterPage);
        }
      }
    },
    [selection, activeNotebookId, pushPageDelta]
  );

  const handleRecolorSelection = useCallback(
    (color: string) => {
      if (!selection) return;
      const sSet = new Set(selection.strokeIds);
      mutateActivePage(selection.pageId, (p) => ({
        ...p,
        strokes: p.strokes.map((s) => (sSet.has(s.id) ? { ...s, color } : s)),
      }));
    },
    [selection, mutateActivePage]
  );

  const handleDuplicateSelection = useCallback(() => {
    if (!selection || !activeNotebook) return;
    const sSet = new Set(selection.strokeIds);
    const iSet = new Set(selection.imageIds);
    const newStrokeIds: string[] = [];
    const newImageIds: string[] = [];

    mutateActivePage(selection.pageId, (p) => {
      const dupStrokes = p.strokes
        .filter((s) => sSet.has(s.id))
        .map((s) => {
          const id = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
          newStrokeIds.push(id);
          return { ...translateStroke(s, 24, 24), id };
        });
      const dupImages = p.images
        .filter((i) => iSet.has(i.id))
        .map((im) => {
          const id = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
          newImageIds.push(id);
          return { ...im, id, x: im.x + 24, y: im.y + 24, zIndex: p.images.length + 2 };
        });
      return {
        ...p,
        strokes: [...p.strokes, ...dupStrokes],
        images: [...p.images, ...dupImages],
      };
    });

    setSelection((sel) =>
      sel
        ? {
            ...sel,
            strokeIds: newStrokeIds,
            imageIds: newImageIds,
            bounds: { ...sel.bounds, x: sel.bounds.x + 24, y: sel.bounds.y + 24 },
          }
        : null
    );
  }, [selection, activeNotebook, mutateActivePage]);

  // Text box editing (delegated insertion & clipboard helpers live in useClipboardAndSelection)

  const handleUpdateText = useCallback(
    (pageId: string, textId: string, patch: Partial<PageText>, commit = false) => {
      if (!transformPageSnapshotRef.current && !commit && activeNotebookRef.current) {
        transformPageSnapshotRef.current =
          activeNotebookRef.current.pages.find((p) => p.id === pageId) ?? null;
      }
      if (Object.keys(patch).length > 0) {
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== activeNotebookId) return nb;
            return {
              ...nb,
              updatedAt: Date.now(),
              pages: nb.pages.map((p) =>
                p.id === pageId
                  ? {
                      ...p,
                      texts: (p.texts ?? []).map((t) => (t.id === textId ? { ...t, ...patch } : t)),
                    }
                  : p
              ),
            };
          })
        );
      }
      if (commit && transformPageSnapshotRef.current) {
        const beforePage = transformPageSnapshotRef.current;
        transformPageSnapshotRef.current = null;
        const afterPage = notebooksRef.current
          .find((n) => n.id === activeNotebookId)
          ?.pages.find((p) => p.id === pageId);
        if (afterPage) {
          pushPageDelta(activeNotebookId, beforePage, afterPage);
        }
      }
    },
    [activeNotebookId, pushPageDelta]
  );

  const handleDeleteText = useCallback(
    (pageId: string, textId: string) => {
      mutateActivePage(pageId, (p) => ({
        ...p,
        texts: (p.texts ?? []).filter((t) => t.id !== textId),
      }));
      if (selectedTextId === textId) setSelectedTextId(null);
      if (editingTextId === textId) setEditingTextId(null);
    },
    [mutateActivePage, selectedTextId, editingTextId]
  );

  const handleDuplicateText = useCallback(
    (pageId: string, textId: string) => {
      const id = `txt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      mutateActivePage(pageId, (p) => {
        const orig = (p.texts ?? []).find((t) => t.id === textId);
        if (!orig) return p;
        const maxZ = (p.texts ?? []).reduce((m, t) => Math.max(m, t.zIndex), 20);
        return {
          ...p,
          texts: [
            ...(p.texts ?? []),
            { ...orig, id, x: orig.x + 24, y: orig.y + 24, zIndex: maxZ + 1 },
          ],
        };
      });
      setSelectedTextId(id);
      setEditingTextId(null);
    },
    [mutateActivePage]
  );

  // Sticky Notes & Bookmarks
  const handleAddStickyNote = useCallback(
    (pageId?: string, dropX?: number, dropY?: number) => {
      const nb = activeNotebookRef.current;
      const targetPageId = pageId || activePageIdRef.current || nb?.pages[0]?.id;
      if (!nb || !targetPageId) return;
      const stickyId = `sticky-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      mutateActivePage(targetPageId, (p) => {
        const width = 220;
        const height = 180;
        const offset = (p.stickyNotes?.length ?? 0) * 18;
        const x =
          dropX !== undefined
            ? clamp(dropX - width * 0.4, 16, p.width - width - 16)
            : clamp(120 + (offset % 140), 16, p.width - width - 16);
        const y =
          dropY !== undefined
            ? clamp(dropY - 24, 16, p.height - height - 16)
            : clamp(130 + (offset % 160), 16, p.height - height - 16);
        const maxZ = (p.stickyNotes ?? []).reduce((m, s) => Math.max(m, s.zIndex), 30);
        const nextSticky: StickyNote = {
          id: stickyId,
          content: '',
          color: 'amber',
          x,
          y,
          width,
          height,
          zIndex: maxZ + 1,
          createdAt: Date.now(),
        };
        return { ...p, stickyNotes: [...(p.stickyNotes ?? []), nextSticky] };
      });
      setActiveTool('pan');
      setSelectedImageId(null);
      setSelectedShapeId(null);
      setSelectedTextId(null);
      setEditingTextId(null);
      setSelectedStickyNoteId(stickyId);
    },
    [mutateActivePage]
  );

  const handleUpdateStickyNote = useCallback(
    (pageId: string, stickyId: string, patch: Partial<StickyNote>, commit = false) => {
      if (!transformPageSnapshotRef.current && !commit && activeNotebookRef.current) {
        transformPageSnapshotRef.current =
          activeNotebookRef.current.pages.find((p) => p.id === pageId) ?? null;
      }
      if (Object.keys(patch).length > 0) {
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== activeNotebookId) return nb;
            return {
              ...nb,
              updatedAt: Date.now(),
              pages: nb.pages.map((p) =>
                p.id === pageId
                  ? {
                      ...p,
                      stickyNotes: (p.stickyNotes ?? []).map((s) =>
                        s.id === stickyId ? { ...s, ...patch } : s
                      ),
                    }
                  : p
              ),
            };
          })
        );
      }
      if (commit && transformPageSnapshotRef.current) {
        const beforePage = transformPageSnapshotRef.current;
        transformPageSnapshotRef.current = null;
        const afterPage = notebooksRef.current
          .find((n) => n.id === activeNotebookId)
          ?.pages.find((p) => p.id === pageId);
        if (afterPage) {
          pushPageDelta(activeNotebookId, beforePage, afterPage);
        }
      }
    },
    [activeNotebookId, pushPageDelta]
  );

  const handleDeleteStickyNote = useCallback(
    (pageId: string, stickyId: string) => {
      mutateActivePage(pageId, (p) => ({
        ...p,
        stickyNotes: (p.stickyNotes ?? []).filter((s) => s.id !== stickyId),
      }));
      if (selectedStickyNoteId === stickyId) setSelectedStickyNoteId(null);
    },
    [mutateActivePage, selectedStickyNoteId]
  );

  const handleToggleBookmarkPage = useCallback(
    (pageId: string) => {
      fastSaveRequestedRef.current = true;
      mutateActivePage(pageId, (p) => ({
        ...p,
        bookmarked: !p.bookmarked,
      }));
    },
    [mutateActivePage]
  );

  // Clipboard, Snapshot, and Selection effects handled by useClipboardAndSelection

  const handleUpdateImage = useCallback(
    (pageId: string, imageId: string, patch: Partial<PageImage>, commit = false) => {
      if (!transformPageSnapshotRef.current && !commit && activeNotebookRef.current) {
        transformPageSnapshotRef.current =
          activeNotebookRef.current.pages.find((p) => p.id === pageId) ?? null;
      }
      if (Object.keys(patch).length > 0) {
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== activeNotebookId) return nb;
            return {
              ...nb,
              updatedAt: Date.now(),
              pages: nb.pages.map((p) =>
                p.id === pageId
                  ? {
                      ...p,
                      images: p.images.map((im) => (im.id === imageId ? { ...im, ...patch } : im)),
                    }
                  : p
              ),
            };
          })
        );
      }
      if (commit && transformPageSnapshotRef.current) {
        const beforePage = transformPageSnapshotRef.current;
        transformPageSnapshotRef.current = null;
        const afterPage = notebooksRef.current
          .find((n) => n.id === activeNotebookId)
          ?.pages.find((p) => p.id === pageId);
        if (afterPage) {
          pushPageDelta(activeNotebookId, beforePage, afterPage);
        }
      }
    },
    [activeNotebookId, pushPageDelta]
  );

  const handleDeleteImage = useCallback(
    (pageId: string, imageId: string) => {
      const targetPage = activeNotebookRef.current?.pages.find((p) => p.id === pageId);
      const targetImg = targetPage?.images.find((i) => i.id === imageId);
      if (targetImg?.locked) return;
      mutateActivePage(pageId, (p) => ({
        ...p,
        images: p.images.filter((i) => i.id !== imageId),
      }));
      if (selectedImageId === imageId) setSelectedImageId(null);
    },
    [mutateActivePage, selectedImageId]
  );

  const handleUpdateShape = useCallback(
    (pageId: string, strokeId: string, patch: Partial<Stroke>, commit = false) => {
      if (!transformPageSnapshotRef.current && !commit && activeNotebookRef.current) {
        transformPageSnapshotRef.current =
          activeNotebookRef.current.pages.find((p) => p.id === pageId) ?? null;
      }
      const patchKeys = Object.keys(patch);
      if (patchKeys.length > 0) {
        const onlyLockToggle = patchKeys.length === 1 && 'locked' in patch;
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== activeNotebookId) return nb;
            return {
              ...nb,
              updatedAt: Date.now(),
              pages: nb.pages.map((p) =>
                p.id === pageId
                  ? {
                      ...p,
                      strokes: p.strokes.map((s) => {
                        if (s.id !== strokeId) return s;
                        if (s.locked && !onlyLockToggle) return s;
                        return { ...s, ...patch };
                      }),
                    }
                  : p
              ),
            };
          })
        );
      }
      if (commit && transformPageSnapshotRef.current) {
        const beforePage = transformPageSnapshotRef.current;
        transformPageSnapshotRef.current = null;
        const afterPage = notebooksRef.current
          .find((n) => n.id === activeNotebookId)
          ?.pages.find((p) => p.id === pageId);
        if (afterPage) {
          pushPageDelta(activeNotebookId, beforePage, afterPage);
        }
      }
    },
    [activeNotebookId, pushPageDelta]
  );

  const handleDeleteShape = useCallback(
    (pageId: string, strokeId: string) => {
      const targetPage = activeNotebookRef.current?.pages.find((p) => p.id === pageId);
      const targetShape = targetPage?.strokes.find((s) => s.id === strokeId);
      if (targetShape?.locked) return;
      mutateActivePage(pageId, (p) => ({
        ...p,
        strokes: p.strokes.filter((s) => s.id !== strokeId),
      }));
      if (selectedShapeId === strokeId) setSelectedShapeId(null);
    },
    [mutateActivePage, selectedShapeId]
  );

  const handleDuplicateShape = useCallback(
    (pageId: string, strokeId: string) => {
      const id = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      mutateActivePage(pageId, (p) => {
        const orig = p.strokes.find((s) => s.id === strokeId);
        if (!orig) return p;
        const shifted = translateStroke(orig, 24, 24);
        return {
          ...p,
          strokes: [
            ...p.strokes,
            {
              ...shifted,
              id,
              locked: false,
              createdAt: Date.now(),
            },
          ],
        };
      });
      setSelectedShapeId(id);
    },
    [mutateActivePage]
  );

  const handleReorderShape = useCallback(
    (pageId: string, strokeId: string, dir: 'forward' | 'backward') => {
      mutateActivePage(pageId, (p) => {
        const idx = p.strokes.findIndex((s) => s.id === strokeId);
        if (idx === -1 || p.strokes[idx]?.locked) return p;
        const swapIdx = dir === 'forward' ? idx + 1 : idx - 1;
        if (swapIdx < 0 || swapIdx >= p.strokes.length) return p;
        const next = [...p.strokes];
        const tmp = next[idx];
        next[idx] = next[swapIdx];
        next[swapIdx] = tmp;
        return {
          ...p,
          strokes: next,
        };
      });
    },
    [mutateActivePage]
  );

  // Global keyboard shortcuts & normalized PDF text copy hook
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT';
      if (isEditingText) return;

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePanning(true);
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((s) => !s);
        return;
      }
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') {
        const domSel = window.getSelection()?.toString();
        if (domSel && activeTool === 'textSelect') {
          const normalized = normalizeSelectedPdfText(domSel);
          if (normalized) {
            internalClipboardRef.current = {
              type: 'text',
              text: {
                id: 'clip-pdf-text',
                content: normalized,
                x: 84,
                y: 140,
                width: clamp(Math.max(240, Math.min(440, normalized.length * 8.5 + 44)), 220, 440),
                fontSize: 15,
                color: '#0f172a',
                cardStyle: 'tinted',
                zIndex: 25,
              },
              blurCountAtCopy: blurCountRef.current,
              adaptThemeColor: true,
            };
            setHasSelectionClipboard(false);
            setClipboardNotice({
              message: 'Copied PDF text to clipboard',
              detail: `${normalized.length} chars · Ctrl+V to paste`,
            });
          }
          return;
        }
        if (!domSel && activeNotebook) {
          if (selection) {
            e.preventDefault();
            copySelectionToClipboard();
            return;
          }
          if (selectedTextId) {
            const foundText = activeNotebook.pages
              .flatMap((p) => p.texts ?? [])
              .find((t) => t.id === selectedTextId);
            if (foundText) {
              e.preventDefault();
              internalClipboardRef.current = {
                type: 'text',
                text: { ...foundText },
                blurCountAtCopy: blurCountRef.current,
              };
              setHasSelectionClipboard(false);
              navigator.clipboard?.writeText(foundText.content).catch(() => {});
              return;
            }
          } else if (selectedImageId) {
            const foundImage = activeNotebook.pages
              .flatMap((p) => p.images)
              .find((im) => im.id === selectedImageId);
            if (foundImage) {
              e.preventDefault();
              internalClipboardRef.current = {
                type: 'image',
                image: { ...foundImage },
                blurCountAtCopy: blurCountRef.current,
              };
              setHasSelectionClipboard(false);
              return;
            }
          }
        }
      }
      if (mod && e.key.toLowerCase() === 'x') {
        const domSel = window.getSelection()?.toString();
        if (!domSel && activeNotebook) {
          if (selection) {
            e.preventDefault();
            cutSelectionToClipboard();
            return;
          }
          if (selectedTextId && !editingTextId) {
            const pageWithText = activeNotebook.pages.find((p) =>
              (p.texts ?? []).some((t) => t.id === selectedTextId)
            );
            const foundText = pageWithText?.texts?.find((t) => t.id === selectedTextId);
            if (pageWithText && foundText) {
              e.preventDefault();
              internalClipboardRef.current = {
                type: 'text',
                text: { ...foundText },
                blurCountAtCopy: blurCountRef.current,
              };
              setHasSelectionClipboard(false);
              navigator.clipboard?.writeText(foundText.content).catch(() => {});
              handleDeleteText(pageWithText.id, foundText.id);
              return;
            }
          } else if (selectedImageId) {
            const pageWithImage = activeNotebook.pages.find((p) =>
              p.images.some((im) => im.id === selectedImageId)
            );
            const foundImage = pageWithImage?.images.find((im) => im.id === selectedImageId);
            if (pageWithImage && foundImage && !foundImage.locked) {
              e.preventDefault();
              internalClipboardRef.current = {
                type: 'image',
                image: { ...foundImage },
                blurCountAtCopy: blurCountRef.current,
              };
              setHasSelectionClipboard(false);
              handleDeleteImage(pageWithImage.id, foundImage.id);
              return;
            }
          }
        }
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoom((z) => clamp(Number((z + 0.15).toFixed(2)), 0.25, 4));
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        setZoom((z) => clamp(Number((z - 0.15).toFixed(2)), 0.25, 4));
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        handleFitWidth();
        return;
      }

      if (!mod && !e.altKey) {
        if (e.key === 'Escape') {
          if (vaultModalOpen) {
            closeVaultModal();
            return;
          }
          if (globalSearchOpen) {
            setGlobalSearchOpen(false);
            return;
          }
          if (pageStyleOpen) {
            setPageStyleOpen(false);
            return;
          }
          if (pomodoroOpen) {
            setPomodoroOpen(false);
            return;
          }
          if (themePopoverOpen) {
            setThemePopoverOpen(false);
            return;
          }
          if (openDockPopover) {
            setOpenDockPopover(null);
            return;
          }
          if (drawerOpen) {
            setDrawerOpen(false);
            return;
          }
          if (gridOverviewOpen) {
            setGridOverviewOpen(false);
            return;
          }
          if (stickerTrayOpen) {
            setStickerTrayOpen(false);
            return;
          }
          if (showShortcuts) {
            setShowShortcuts(false);
            return;
          }
          if (contextMenu) {
            setContextMenu(null);
            return;
          }
          if (quickPasteTarget) {
            setQuickPasteTarget(null);
            return;
          }
          if (pendingPdfFile) {
            setPendingPdfFile(null);
            return;
          }
        }
        if (e.key === '?') {
          e.preventDefault();
          setShowShortcuts((s) => !s);
          return;
        }
        const k = e.key.toLowerCase();
        if (k === 'p') handleSelectTool('fountain');
        else if (k === 'b') handleSelectTool('ballpoint');
        else if (k === 'h') handleSelectTool('highlighter');
        else if (k === 'x') {
          e.preventDefault();
          handleCycleActivePenInk();
        } else if (k === '1' || k === '2' || k === '3') {
          e.preventDefault();
          handleSelectQuickInkSlot((Number(k) - 1) as QuickInkSlotIndex);
        } else if (k === 's') handleSelectTool('shape');
        else if (k === 'e') handleSelectTool('eraser');
        else if (k === 'l') handleSelectTool('lasso');
        else if (k === 'v') handleSelectTool('pan');
        else if (k === 't') handleSelectTool('textSelect');
        else if (k === 'c') handleSelectTool('snapshot');
        else if (k === 'r') handleToggleRuler();
        else if (k === 'm') handleToggleZoomBox();
        else if (k === 'd') handleToggleSpreadView();
        else if (k === 'f') handleToggleFullscreen();
        else if (k === 'g') setGridOverviewOpen((g) => !g);
        else if (e.key === 'Delete' || e.key === 'Backspace') {
          handleDeleteSelection();
        }
      }
    };

    const onCopy = (e: ClipboardEvent) => {
      if (activeTool !== 'textSelect') return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;
      const anchorEl =
        sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
      if (!anchorEl?.closest('.lekhan-pdf-text-layer')) return;
      const normalized = normalizeSelectedPdfText(sel.toString());
      if (!normalized) return;
      e.preventDefault();
      e.clipboardData?.setData('text/plain', normalized);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePanning(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('copy', onCopy);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('copy', onCopy);
    };
  }, [
    handleUndo,
    handleRedo,
    handleFitWidth,
    handleSelectTool,
    handleCycleActivePenInk,
    handleSelectQuickInkSlot,
    handleToggleRuler,
    handleToggleZoomBox,
    handleToggleSpreadView,
    handleToggleFullscreen,
    handleDeleteSelection,
    globalSearchOpen,
    pendingPdfFile,
    stickerTrayOpen,
    showShortcuts,
    gridOverviewOpen,
    themePopoverOpen,
    pageStyleOpen,
    pomodoroOpen,
    openDockPopover,
    drawerOpen,
    contextMenu,
    quickPasteTarget,
    activeNotebook,
    activeTool,
    selectedTextId,
    selectedImageId,
    selection,
    editingTextId,
    copySelectionToClipboard,
    cutSelectionToClipboard,
    handleDeleteText,
    handleDeleteImage,
  ]);

  const handleDuplicateImage = useCallback(
    (pageId: string, imageId: string) => {
      const id = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      mutateActivePage(pageId, (p) => {
        const orig = p.images.find((i) => i.id === imageId);
        if (!orig) return p;
        const maxZ = p.images.reduce((m, i) => Math.max(m, i.zIndex), 0);
        return {
          ...p,
          images: [...p.images, { ...orig, id, x: orig.x + 24, y: orig.y + 24, zIndex: maxZ + 1 }],
        };
      });
      setSelectedImageId(id);
    },
    [mutateActivePage]
  );

  const handleReorderImage = useCallback(
    (pageId: string, imageId: string, dir: 'forward' | 'backward') => {
      mutateActivePage(pageId, (p) => {
        const sorted = [...p.images].sort((a, b) => a.zIndex - b.zIndex);
        const idx = sorted.findIndex((i) => i.id === imageId);
        if (idx === -1) return p;
        const swapIdx = dir === 'forward' ? idx + 1 : idx - 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return p;
        const next = [...sorted];
        const tmp = next[idx];
        next[idx] = next[swapIdx];
        next[swapIdx] = tmp;
        return {
          ...p,
          images: next.map((im, i) => ({ ...im, zIndex: i + 1 })),
        };
      });
    },
    [mutateActivePage]
  );

  // Page operations (memoized so PageSidebar skips redundant re-renders)
  const handleSelectPageFromSidebar = useCallback(
    (pageId: string) => {
      setActivePageId(pageId);
      scrollPageIntoView(pageId, 0);
    },
    [scrollPageIntoView]
  );

  const handleAddBlankPage = useCallback(() => {
    const nb = activeNotebookRef.current;
    if (!nb) return;
    const curPageId = activePageIdRef.current;
    const refPage = nb.pages.find((p) => p.id === curPageId) ?? nb.pages[0];
    const template = refPage && !refPage.pdfRef ? refPage.template : nb.defaultTemplate;
    let insertedPageId = '';
    mutateActiveNotebook((cur) => {
      const res = insertTemplatePageIntoNotebook(cur, template, {
        placement: 'after-current',
        anchorPageId: curPageId,
      });
      insertedPageId = res.insertedPages[0]?.id ?? '';
      return res.notebook;
    });
    if (insertedPageId) {
      setActivePageId(insertedPageId);
      scrollPageIntoView(insertedPageId, 60);
    }
  }, [mutateActiveNotebook, scrollPageIntoView]);

  const handleOpenTemplatePickerFromSidebar = useCallback((el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setTemplatePickerAnchor({
      rect: {
        top: r.top,
        left: r.left,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      },
      targetPageId: activePageIdRef.current,
      placementBias: 'right-of-sidebar',
    });
  }, []);

  const handleOpenTemplatePickerFromGrid = useCallback((el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setTemplatePickerAnchor({
      rect: {
        top: r.top,
        left: r.left,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      },
      targetPageId: activePageIdRef.current,
      placementBias: 'below-header',
    });
  }, []);

  const handleOpenTemplatePickerFromContext = useCallback(
    (info: { clientX: number; clientY: number; pageId: string }) => {
      setTemplatePickerAnchor({
        rect: {
          top: info.clientY,
          left: info.clientX,
          right: info.clientX,
          bottom: info.clientY,
          width: 0,
          height: 0,
        },
        targetPageId: info.pageId,
        placementBias: 'cursor',
      });
    },
    []
  );

  const handleInsertTemplateFromPicker = useCallback(
    (
      template: PageTemplate,
      placement: PageInsertPlacement,
      themeOverride?: PageTheme
    ) => {
      const nb = activeNotebookRef.current;
      if (!nb) return;
      const anchorId = templatePickerAnchor?.targetPageId ?? activePageIdRef.current;
      const anchorIdx = nb.pages.findIndex((p) => p.id === anchorId);
      const anchorNum = anchorIdx >= 0 ? anchorIdx + 1 : nb.pages.length;

      let insertedPageId = '';
      mutateActiveNotebook((cur) => {
        const res = insertTemplatePageIntoNotebook(cur, template, {
          placement,
          anchorPageId: anchorId,
          themeOverride,
        });
        insertedPageId = res.insertedPages[0]?.id ?? '';
        return res.notebook;
      });
      if (insertedPageId) {
        setActivePageId(insertedPageId);
        scrollPageIntoView(insertedPageId, 60);
      }
      const meta = getTemplateMeta(template);
      setClipboardNotice({
        message: `Inserted ${meta.label}`,
        detail: placement === 'end' ? `Added at end (Page ${nb.pages.length + 1})` : `After Page ${anchorNum}`,
      });
    },
    [mutateActiveNotebook, scrollPageIntoView, templatePickerAnchor]
  );

  const handleInsertPresetSpreadFromPicker = useCallback(
    (
      preset: NotebookPreset,
      placement: PageInsertPlacement,
      themeOverride?: PageTheme,
      pageIndex?: number
    ) => {
      const nb = activeNotebookRef.current;
      if (!nb) return;
      const anchorId = templatePickerAnchor?.targetPageId ?? activePageIdRef.current;
      const anchorIdx = nb.pages.findIndex((p) => p.id === anchorId);
      const anchorNum = anchorIdx >= 0 ? anchorIdx + 1 : nb.pages.length;

      let firstInsertedId = '';
      let insertedCount = 0;
      mutateActiveNotebook((cur) => {
        const res = insertPresetSpreadIntoNotebook(cur, preset, {
          placement,
          anchorPageId: anchorId,
          themeOverride,
          pageIndices: pageIndex !== undefined ? [pageIndex] : undefined,
        });
        firstInsertedId = res.insertedPages[0]?.id ?? '';
        insertedCount = res.insertedPages.length;
        return res.notebook;
      });
      if (firstInsertedId) {
        setActivePageId(firstInsertedId);
        scrollPageIntoView(firstInsertedId, 60);
      }
      const singleLabel =
        pageIndex !== undefined ? preset.pages[pageIndex]?.label ?? preset.title : preset.title;
      setClipboardNotice({
        message:
          pageIndex !== undefined
            ? `Inserted ${singleLabel}`
            : `Inserted ${preset.title} (${insertedCount} pages)`,
        detail: placement === 'end' ? 'Added at end of notebook' : `After Page ${anchorNum}`,
      });
    },
    [mutateActiveNotebook, scrollPageIntoView, templatePickerAnchor]
  );

  const handleDuplicatePage = useCallback(
    (pageId: string) => {
      const newId = `page-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      mutateActiveNotebook((nb) => {
        const idx = nb.pages.findIndex((p) => p.id === pageId);
        if (idx === -1) return nb;
        const orig = nb.pages[idx];
        const copy: NotePage = {
          ...orig,
          id: newId,
          strokes: orig.strokes.map((s) => ({
            ...s,
            id: `${s.id}-c-${Math.random().toString(36).slice(2, 5)}`,
          })),
          images: orig.images.map((im) => ({
            ...im,
            id: `${im.id}-c-${Math.random().toString(36).slice(2, 5)}`,
          })),
          texts: (orig.texts ?? []).map((tx) => ({
            ...tx,
            id: `${tx.id}-c-${Math.random().toString(36).slice(2, 5)}`,
          })),
        };
        const pages = [...nb.pages];
        pages.splice(idx + 1, 0, copy);
        return { ...nb, pages };
      });
      setActivePageId(newId);
    },
    [mutateActiveNotebook]
  );

  const handleDeletePage = useCallback(
    (pageId: string) => {
      const nb = activeNotebookRef.current;
      if (!nb || nb.pages.length <= 1) return;
      const idx = nb.pages.findIndex((p) => p.id === pageId);
      const nextFallback = nb.pages[idx === 0 ? 1 : idx - 1]?.id ?? '';
      mutateActiveNotebook((cur) => ({
        ...cur,
        pages: cur.pages.filter((p) => p.id !== pageId),
      }));
      if (activePageIdRef.current === pageId) setActivePageId(nextFallback);
    },
    [mutateActiveNotebook]
  );

  const handleMovePage = useCallback(
    (pageId: string, dir: 'up' | 'down') => {
      mutateActiveNotebook((nb) => {
        const idx = nb.pages.findIndex((p) => p.id === pageId);
        if (idx === -1) return nb;
        const swap = dir === 'up' ? idx - 1 : idx + 1;
        if (swap < 0 || swap >= nb.pages.length) return nb;
        const pages = [...nb.pages];
        [pages[idx], pages[swap]] = [pages[swap], pages[idx]];
        return { ...nb, pages };
      });
    },
    [mutateActiveNotebook]
  );

  const handleChangeTemplate = useCallback(
    (template: PageTemplate) => {
      const global = applyTemplateGloballyRef.current;
      const curPageId = activePageIdRef.current;
      mutateActiveNotebook((nb) => ({
        ...nb,
        defaultTemplate: global ? template : nb.defaultTemplate,
        pages: nb.pages.map((p) =>
          global || p.id === curPageId ? { ...p, template } : p
        ),
      }));
    },
    [mutateActiveNotebook]
  );

  const handleChangeTheme = useCallback(
    (theme: PageTheme, customColor?: string) => {
      const global = applyTemplateGloballyRef.current;
      const curPageId = activePageIdRef.current;
      mutateActiveNotebook((nb) => ({
        ...nb,
        defaultTheme: global ? theme : nb.defaultTheme,
        defaultCustomBgColor:
          global && theme === 'custom' && customColor ? customColor : nb.defaultCustomBgColor,
        pages: nb.pages.map((p) =>
          global || p.id === curPageId
            ? {
                ...p,
                theme,
                customBgColor:
                  theme === 'custom'
                    ? customColor ?? p.customBgColor ?? '#1b2434'
                    : p.customBgColor,
              }
            : p
        ),
      }));
    },
    [mutateActiveNotebook]
  );

  const handleChangePageSize = useCallback(
    (width: number, height: number) => {
      const global = applyTemplateGloballyRef.current;
      const curPageId = activePageIdRef.current;
      mutateActiveNotebook((nb) => ({
        ...nb,
        defaultPageWidth: global ? width : nb.defaultPageWidth,
        defaultPageHeight: global ? height : nb.defaultPageHeight,
        pages: nb.pages.map((p) => {
          if (p.pdfRef) return p;
          return global || p.id === curPageId ? { ...p, width, height } : p;
        }),
      }));
    },
    [mutateActiveNotebook]
  );

  const handleChangeLineSpacing = useCallback(
    (spacingPx: number | undefined) => {
      const normalized = spacingPx === undefined ? undefined : clampSpacingPx(spacingPx);
      const global = applyTemplateGloballyRef.current;
      const curPageId = activePageIdRef.current;
      mutateActiveNotebook((nb) => ({
        ...nb,
        defaultLineSpacingPx: global ? normalized : nb.defaultLineSpacingPx,
        pages: nb.pages.map((p) =>
          p.pdfRef
            ? p
            : global || p.id === curPageId
              ? { ...p, lineSpacingPx: normalized }
              : p
        ),
      }));
    },
    [mutateActiveNotebook]
  );

  const handleChangeMarginLeft = useCallback(
    (marginPx: number | undefined) => {
      const normalized = marginPx === undefined ? undefined : clampMarginPx(marginPx);
      const global = applyTemplateGloballyRef.current;
      const curPageId = activePageIdRef.current;
      mutateActiveNotebook((nb) => ({
        ...nb,
        defaultMarginLeftPx: global ? normalized : nb.defaultMarginLeftPx,
        pages: nb.pages.map((p) =>
          p.pdfRef
            ? p
            : global || p.id === curPageId
              ? { ...p, marginLeftPx: normalized }
              : p
        ),
      }));
    },
    [mutateActiveNotebook]
  );

  // Notebook switching, library folders, PDF import/export, and backup actions live in useNotebookLibraryActions

  // Viewport drag panning (Spacebar + Drag or Pan Tool)
  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setOpenDockPopover(null);
    setThemePopoverOpen(false);
    setPageStyleOpen(false);
    setPomodoroOpen(false);
    if (!spacePanning && activeTool !== 'pan' && e.button !== 1) return;
    const vp = viewportRef.current;
    if (!vp) return;
    // Allow clicking images, shapes, text boxes, or sticky notes inside pan mode without hijacking
    if (
      (e.target as HTMLElement).closest('[data-testid^="page-image-"]') ||
      (e.target as HTMLElement).closest('[data-testid^="shape-selection-"]') ||
      (e.target as HTMLElement).closest('[data-testid^="page-text-"]') ||
      (e.target as HTMLElement).closest('[data-testid^="sticky-note-"]')
    ) {
      return;
    }
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: vp.scrollLeft,
      scrollTop: vp.scrollTop,
    };
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = panDragRef.current;
    const vp = viewportRef.current;
    if (!drag || !vp) return;
    vp.scrollLeft = Math.max(0, drag.scrollLeft - (e.clientX - drag.startX));
    vp.scrollTop = Math.max(0, drag.scrollTop - (e.clientY - drag.startY));
  };

  const handleViewportPointerUp = () => {
    panDragRef.current = null;
  };

  const handleClearSelection = useCallback(() => setSelection(null), []);

  const handleSelectShapeFromCanvas = useCallback((id: string | null) => {
    setSelectedShapeId(id);
    if (id) {
      setSelectedImageId(null);
      setSelectedTextId(null);
      setSelectedStickyNoteId(null);
      setEditingTextId(null);
    }
  }, []);

  const handleSelectImageFromCanvas = useCallback((id: string | null) => {
    setSelectedImageId(id);
    if (id) {
      setSelectedShapeId(null);
      setSelectedTextId(null);
      setSelectedStickyNoteId(null);
      setEditingTextId(null);
    }
  }, []);

  const handleSelectTextFromCanvas = useCallback((id: string | null) => {
    setSelectedTextId(id);
    if (id) {
      setSelectedImageId(null);
      setSelectedShapeId(null);
      setSelectedStickyNoteId(null);
    }
  }, []);

  const handleSelectStickyNoteFromCanvas = useCallback((id: string | null) => {
    setSelectedStickyNoteId(id);
    if (id) {
      setSelectedImageId(null);
      setSelectedShapeId(null);
      setSelectedTextId(null);
      setEditingTextId(null);
    }
  }, []);

  const handleStartEditTextFromCanvas = useCallback((id: string) => {
    setSelectedTextId(id);
    setEditingTextId(id);
  }, []);

  const handleStopEditTextFromCanvas = useCallback(() => setEditingTextId(null), []);

  const handleOpenContextMenuFromCanvas = useCallback(
    (menu: ContextMenuState) => setContextMenu(menu),
    []
  );

  const handleHoverPagePointFromCanvas = useCallback((pid: string, pt: Vec2) => {
    lastHoverPointRef.current = { pageId: pid, x: pt.x, y: pt.y };
  }, []);

  const handleAppendPdfFileFromSidebar = useCallback(
    (file: File) => {
      handleImportPdf(file, 'append');
    },
    [handleImportPdf]
  );

  const handleDropImageFiles = useCallback(
    (pid: string, files: File[], x: number, y: number) => {
      files.forEach((f) => insertImageFileToPage(pid, f, x, y));
    },
    [insertImageFileToPage]
  );

  const handleDropPdfFiles = useCallback((files: File[]) => {
    if (files[0]) setPendingPdfFile(files[0]);
  }, []);

  const handleRenameNotebook = useCallback(
    (title: string) => mutateActiveNotebook((nb) => ({ ...nb, title }), false),
    [mutateActiveNotebook]
  );
  const handleToggleSidebar = useCallback(() => setSidebarOpen((o) => !o), []);
  const handleToggleGridOverview = useCallback(() => {
    setThemePopoverOpen(false);
    setPageStyleOpen(false);
    setPomodoroOpen(false);
    setGridOverviewOpen((g) => !g);
  }, []);
  const handleCloseGridOverview = useCallback(() => setGridOverviewOpen(false), []);
  const handleChangeSidebarViewMode = useCallback((mode: SidebarViewMode) => {
    setSidebarViewMode(mode);
    setMeta('sidebarViewMode', mode).catch(() => {});
  }, []);
  const handleRenamePage = useCallback(
    (pageId: string, label: string) => {
      const normalized = label.trim() || undefined;
      fastSaveRequestedRef.current = true;
      mutateActiveNotebook((nb) => ({
        ...nb,
        pages: nb.pages.map((p) => (p.id === pageId ? { ...p, label: normalized } : p)),
      }));
    },
    [mutateActiveNotebook]
  );
  const handleOpenDrawer = useCallback(() => {
    setThemePopoverOpen(false);
    setPageStyleOpen(false);
    setPomodoroOpen(false);
    setDrawerOpen(true);
  }, []);

  const handleOpenJournalVaultTrigger = useCallback(() => {
    setThemePopoverOpen(false);
    setPageStyleOpen(false);
    setPomodoroOpen(false);
    openVaultModal('today');
  }, [openVaultModal]);

  const navigateIntoPrivateJournalPage = useCallback(
    (notebookId: string, pageId: string) => {
      flushPendingSave();
      if (unlockedSession?.payload.defaultNotebookId !== notebookId) {
        void updateVaultDefaults({ defaultNotebookId: notebookId });
      }
      setSelection(null);
      setSelectedImageId(null);
      setSelectedShapeId(null);
      setSelectedTextId(null);
      setSelectedStickyNoteId(null);
      setEditingTextId(null);
      setActiveRuler(null);
      setZoomBox(null);
      setDrawerOpen(false);
      closeVaultModal();
      setOpenTabIds((prev) => openTabInList(prev, notebookId));
      setActiveNotebookId(notebookId);
      setActivePageId(pageId);
      scrollPageIntoView(pageId, 80);
    },
    [
      closeVaultModal,
      flushPendingSave,
      scrollPageIntoView,
      unlockedSession?.payload.defaultNotebookId,
      updateVaultDefaults,
    ]
  );

  const handleSetupVaultAndOpenToday = useCallback(
    async (
      password: string,
      options: {
        hint?: string;
        defaultTemplate: 'journal' | 'journal-planner' | 'diary' | 'mindfulness';
        defaultTheme: PageTheme;
      }
    ) => {
      const session = await setupVault(password, {
        ...options,
        initialDateKey: formatLocalDateKey(),
      });
      const starter = session.payload.notebooks[0];
      const starterPage = starter?.pages[0];
      if (starter && starterPage) {
        navigateIntoPrivateJournalPage(starter.id, starterPage.id);
      }
    },
    [navigateIntoPrivateJournalPage, setupVault]
  );

  const handleUnlockVaultSubmit = useCallback(
    async (password: string) => {
      await unlockVault(password);
    },
    [unlockVault]
  );

  const handleOpenDailyJournalEntry = useCallback(
    async (
      dateKey: string,
      templateOverride?: 'journal' | 'journal-planner' | 'diary' | 'mindfulness',
      notebookId?: string
    ) => {
      const res = await openOrCreateDailyEntry(dateKey, {
        templateOverride,
        notebookId,
      });
      if (res) {
        navigateIntoPrivateJournalPage(res.notebookId, res.pageId);
      }
    },
    [navigateIntoPrivateJournalPage, openOrCreateDailyEntry]
  );

  const handleCreatePrivateJournalBook = useCallback(
    async (
      title: string,
      template: 'journal' | 'journal-planner' | 'diary' | 'mindfulness',
      theme: PageTheme
    ) => {
      const created = await createJournalBook(title, template, theme);
      if (created) {
        navigateIntoPrivateJournalPage(created.notebook.id, created.pageId);
      }
    },
    [createJournalBook, navigateIntoPrivateJournalPage]
  );

  const handleLockJournalVaultFlow = useCallback(async () => {
    flushPendingSave();
    await flushPendingVaultSave();
    const privateIds = new Set(
      notebooksRef.current.filter((n) => n.isPrivateJournal).map((n) => n.id)
    );
    const fallbackPublic = publicActiveNotebooksList[0] ?? publicNotebooks[0];
    clearHistory();
    setSelection(null);
    setSelectedImageId(null);
    setSelectedShapeId(null);
    setSelectedTextId(null);
    setSelectedStickyNoteId(null);
    setEditingTextId(null);
    setActiveRuler(null);
    setZoomBox(null);
    setGridOverviewOpen(false);
    setTemplatePickerAnchor(null);
    setSplitScreenOpen(false);

    if (fallbackPublic) {
      setOpenTabIds((prev) => {
        const filtered = prev.filter((id) => !privateIds.has(id));
        return filtered.length > 0 ? filtered : [fallbackPublic.id];
      });
      if (activeNotebookRef.current?.isPrivateJournal || privateIds.has(activeNotebookId)) {
        setActiveNotebookId(fallbackPublic.id);
        setActivePageId(fallbackPublic.pages[0]?.id ?? '');
      }
    }

    await lockVaultSession();
    setClipboardNotice({
      message: 'Private Journal Locked',
      detail: 'All private entries are encrypted and hidden',
    });
  }, [
    activeNotebookId,
    clearHistory,
    flushPendingSave,
    flushPendingVaultSave,
    lockVaultSession,
    publicActiveNotebooksList,
    publicNotebooks,
    setSplitScreenOpen,
  ]);
  const handleToggleUiDark = useCallback(() => {
    setUiDark((d) => {
      const next = !d;
      setMeta('uiDark', next).catch(() => {});
      return next;
    });
  }, []);
  const handleSetUiDark = useCallback((next: boolean) => {
    setUiDark(next);
    setMeta('uiDark', next).catch(() => {});
  }, []);
  const handleChangeStudioTheme = useCallback((nextTheme: StudioThemeId) => {
    setStudioTheme(nextTheme);
    setMeta('studioTheme', nextTheme).catch(() => {});
  }, []);
  const handleToggleThemePopover = useCallback(() => {
    setOpenDockPopover(null);
    setPageStyleOpen(false);
    setPomodoroOpen(false);
    setThemePopoverOpen((o) => !o);
  }, []);
  const handleCloseThemePopover = useCallback(() => setThemePopoverOpen(false), []);
  const handleTogglePageStylePopover = useCallback(() => {
    setOpenDockPopover(null);
    setThemePopoverOpen(false);
    setPomodoroOpen(false);
    setPageStyleOpen((o) => !o);
  }, []);
  const handleClosePageStylePopover = useCallback(() => setPageStyleOpen(false), []);
  const handleTogglePomodoroPopover = useCallback(() => {
    setOpenDockPopover(null);
    setThemePopoverOpen(false);
    setPageStyleOpen(false);
    setPomodoroOpen((o) => !o);
  }, []);
  const handleClosePomodoroPopover = useCallback(() => setPomodoroOpen(false), []);
  const handleToggleAutoHideChrome = useCallback(() => {
    setAutoHideChrome((v) => !v);
    setChromeHidden(false);
  }, []);
  const handleToggleShortcuts = useCallback(() => {
    setThemePopoverOpen(false);
    setPageStyleOpen(false);
    setPomodoroOpen(false);
    setShowShortcuts((s) => !s);
  }, []);
  const handleZoomIn = useCallback(
    () => setZoom((z) => clamp(Number((z + 0.15).toFixed(2)), 0.25, 4)),
    []
  );
  const handleZoomOut = useCallback(
    () => setZoom((z) => clamp(Number((z - 0.15).toFixed(2)), 0.25, 4)),
    []
  );
  const handleResetZoom = useCallback(() => setZoom(1), []);
  const handleInsertImageFromToolbar = useCallback(
    (file: File) => {
      const pid = activePageIdRef.current || activeNotebookRef.current?.pages[0]?.id;
      if (pid) insertImageFileToPage(pid, file);
    },
    [insertImageFileToPage]
  );
  const handleSelectPdfFromToolbar = useCallback((file: File) => setPendingPdfFile(file), []);
  const handleTriggerOpenToolbarImage = useCallback(
    (fallbackClick: () => void) => {
      void openDocumentWithFolderPreference('image', fallbackClick).then((res) => {
        if (res.status === 'picked') handleInsertImageFromToolbar(res.file);
      });
    },
    [handleInsertImageFromToolbar]
  );
  const handleTriggerOpenToolbarPdf = useCallback((fallbackClick: () => void) => {
    void openDocumentWithFolderPreference('pdf', fallbackClick).then((res) => {
      if (res.status === 'picked') setPendingPdfFile(res.file);
    });
  }, []);
  const handleTriggerAddSidebarPdf = useCallback(
    (fallbackClick: () => void) => {
      void openDocumentWithFolderPreference('pdf', fallbackClick).then((res) => {
        if (res.status === 'picked') handleAppendPdfFileFromSidebar(res.file);
      });
    },
    [handleAppendPdfFileFromSidebar]
  );
  const handleFinishImageEditing = useCallback(() => {
    setSelectedImageId(null);
    setActiveTool('fountain');
  }, []);
  const handleChangeDockAnchor = useCallback((nextAnchor: DockAnchor) => {
    setDockAnchor(nextAnchor);
    setMeta('toolDockAnchor', nextAnchor).catch(() => {});
  }, []);
  const handleCloseDockPopover = useCallback(() => {
    setOpenDockPopover(null);
    setThemePopoverOpen(false);
    setPageStyleOpen(false);
    setPomodoroOpen(false);
  }, []);
  const pwaButtonNode = useMemo(() => <PWAInstallButton />, []);

  const handleViewportDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleViewportDrop = (e: React.DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.files?.length || !activeNotebook) return;
    e.preventDefault();
    const allFiles = Array.from(e.dataTransfer.files);
    const pdfFile = allFiles.find(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfFile) {
      setPendingPdfFile(pdfFile);
    }
    const imgFiles = allFiles.filter((f) => f.type.startsWith('image/'));
    if (imgFiles.length > 0) {
      const targetPageId = activePageId || activeNotebook.pages[0]?.id;
      if (targetPageId) {
        imgFiles.forEach((f) => insertImageFileToPage(targetPageId, f));
      }
    }
  };

  if (!isLoaded || !activeNotebook) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[var(--studio-surround)] text-slate-500 dark:text-slate-300 text-sm">
        Loading workspace...
      </div>
    );
  }

  const activePageIdx = Math.max(
    0,
    activeNotebook.pages.findIndex((p) => p.id === activePageId)
  );
  const zoomBoxPage = zoomBox
    ? activeNotebook.pages.find((p) => p.id === zoomBox.pageId) ?? null
    : null;
  const zoomBoxPageNumber = zoomBoxPage
    ? activeNotebook.pages.findIndex((p) => p.id === zoomBoxPage.id) + 1
    : 1;
  const contextPage = contextMenu
    ? activeNotebook.pages.find((p) => p.id === contextMenu.pageId) ?? null
    : null;

  const activePage = activeNotebook.pages[activePageIdx];
  const spreadGroups = spreadView ? pairPagesIntoSpreads(activeNotebook.pages) : null;

  const renderPageNode = (page: NotePage, idx: number, wrapperClass: string) => (
    <div
      key={page.id}
      data-page-wrapper=""
      data-page-id={page.id}
      ref={(el) => {
        pageRefs.current[page.id] = el;
      }}
      className={wrapperClass}
    >
      <PageCanvas
        page={page}
        pageNumber={idx + 1}
        isActivePage={page.id === activePageId}
        isNearViewport={isPageNearViewport({
          pageId: page.id,
          pageIndex: idx,
          activePageIndex: activePageIdx,
          nearPageIds,
          hasIntersectionObserver: typeof IntersectionObserver !== 'undefined',
        })}
        zoom={zoom}
        settledZoom={settledZoom}
        activeTool={activeTool}
        activeShapeKind={activeShapeKind}
        penColor={penColor}
        penWidthMm={penWidthMm}
        penOpacity={penOpacity}
        shapeSnapEnabled={shapeSnapEnabled}
        eraserMode={eraserMode}
        eraserSizePx={eraserSizePx}
        eraserHighlighterOnly={eraserHighlighterOnly}
        spacePanning={spacePanning}
        selectedImageId={selectedImageId}
        selectedShapeId={selectedShapeId}
        selectedTextId={selectedTextId}
        selectedStickyNoteId={selectedStickyNoteId}
        editingTextId={editingTextId}
        selection={selection}
        activeRuler={activeRuler}
        zoomBox={zoomBox}
        onActivatePage={setActivePageId}
        onCanvasPointerDown={handleCloseDockPopover}
        onDrawingStateChange={handleDrawingStateChange}
        onCommitStroke={handleCommitStroke}
        onEraseAt={handleEraseAt}
        onEndEraseBatch={handleEndEraseBatch}
        onCompleteLasso={handleCompleteLasso}
        onClearSelection={handleClearSelection}
        onSelectShape={handleSelectShapeFromCanvas}
        onUpdateShape={handleUpdateShape}
        onDeleteShape={handleDeleteShape}
        onDuplicateShape={handleDuplicateShape}
        onReorderShape={handleReorderShape}
        onSelectImage={handleSelectImageFromCanvas}
        onUpdateImage={handleUpdateImage}
        onDeleteImage={handleDeleteImage}
        onDuplicateImage={handleDuplicateImage}
        onReorderImage={handleReorderImage}
        onSelectText={handleSelectTextFromCanvas}
        onStartEditText={handleStartEditTextFromCanvas}
        onStopEditText={handleStopEditTextFromCanvas}
        onUpdateText={handleUpdateText}
        onDeleteText={handleDeleteText}
        onDuplicateText={handleDuplicateText}
        onSelectStickyNote={handleSelectStickyNoteFromCanvas}
        onUpdateStickyNote={handleUpdateStickyNote}
        onDeleteStickyNote={handleDeleteStickyNote}
        onUpdateRuler={setActiveRuler}
        onCloseRuler={() => setActiveRuler(null)}
        onMoveZoomBox={handleMoveZoomBox}
        onToggleBookmark={handleToggleBookmarkPage}
        onOpenContextMenu={handleOpenContextMenuFromCanvas}
        onHoverPagePoint={handleHoverPagePointFromCanvas}
        onDropImageFiles={handleDropImageFiles}
        onDropPdfFiles={handleDropPdfFiles}
        onMoveSelection={handleMoveSelection}
        onScaleSelection={handleScaleSelection}
        onRotateSelection={handleRotateSelection}
        onCaptureSnapshot={handleCaptureSnapshot}
      />
    </div>
  );

  return (
    <div
      data-testid="vellum-app"
      data-active-tool={activeTool}
      data-active-notebook={activeNotebook.id}
      data-studio-theme={studioTheme}
      className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--studio-surround)] text-zinc-900 dark:text-zinc-100 transition-colors duration-150"
    >
      <TopHeaderBar
        notebookTitle={activeNotebook.title}
        onRenameNotebook={handleRenameNotebook}
        activePage={activePage}
        pageNumber={activePageIdx + 1}
        pageCount={activeNotebook.pages.length}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        gridOverviewOpen={gridOverviewOpen}
        onToggleGridOverview={handleToggleGridOverview}
        spreadView={spreadView}
        onToggleSpreadView={handleToggleSpreadView}
        splitScreenOpen={splitScreenOpen}
        onToggleSplitScreen={handleToggleSplitScreen}
        pageStyleOpen={pageStyleOpen}
        onTogglePageStylePopover={handleTogglePageStylePopover}
        onClosePageStylePopover={handleClosePageStylePopover}
        applyTemplateGlobally={applyTemplateGlobally}
        onToggleApplyGlobally={setApplyTemplateGlobally}
        onChangeTemplate={handleChangeTemplate}
        onChangeTheme={handleChangeTheme}
        onChangeLineSpacing={handleChangeLineSpacing}
        onChangeMarginLeft={handleChangeMarginLeft}
        onChangePageSize={handleChangePageSize}
        pomodoroOpen={pomodoroOpen}
        onTogglePomodoroPopover={handleTogglePomodoroPopover}
        onClosePomodoroPopover={handleClosePomodoroPopover}
        onOpenBookshelf={handleOpenDrawer}
        onOpenJournalVault={handleOpenJournalVaultTrigger}
        isJournalVaultUnlocked={isVaultUnlocked}
        onLockJournalVault={handleLockJournalVaultFlow}
        onOpenSearch={() => setGlobalSearchOpen(true)}
        uiDark={uiDark}
        onToggleUiDark={handleToggleUiDark}
        onSetUiDark={handleSetUiDark}
        studioTheme={studioTheme}
        onChangeStudioTheme={handleChangeStudioTheme}
        themePopoverOpen={themePopoverOpen}
        onToggleThemePopover={handleToggleThemePopover}
        onCloseThemePopover={handleCloseThemePopover}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        autoHideChrome={autoHideChrome}
        onToggleAutoHideChrome={handleToggleAutoHideChrome}
        chromeHidden={chromeHidden}
        showShortcuts={showShortcuts}
        onToggleShortcuts={handleToggleShortcuts}
        zoom={zoom}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        onFitWidth={handleFitWidth}
        onExportPdf={handleExportCurrentPdf}
        isExportingPdf={isExportingPdf}
        pwaButton={pwaButtonNode}
      />

      <FocusRevealControls
        visible={isFullscreen && autoHideChrome && chromeHidden}
        onReveal={revealFocusChrome}
      />

      {!isFullscreen && (
        <NotebookTabStrip
          openNotebooks={openTabNotebooks}
          activeNotebookId={activeNotebook.id}
          onSelectTab={(id) => handleSwitchToNotebook(id)}
          onCloseTab={handleCloseTab}
          onOpenBookshelf={handleOpenDrawer}
          isJournalVaultUnlocked={isVaultUnlocked}
          onLockJournalVault={handleLockJournalVaultFlow}
        />
      )}

      {/* Main Workspace Area: Collapsible Left Sidebar + Optional Split Reference Pane + Multi-Page Canvas Stage */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <PageSidebar
          isOpen={sidebarOpen}
          pages={activeNotebook.pages}
          activePageId={activePageId}
          isImportingPdf={isImportingPdf}
          viewMode={sidebarViewMode}
          onChangeViewMode={handleChangeSidebarViewMode}
          onOpenGridOverview={handleToggleGridOverview}
          onRenamePage={handleRenamePage}
          onToggleBookmark={handleToggleBookmarkPage}
          onSelectPage={handleSelectPageFromSidebar}
          onAddBlankPage={handleAddBlankPage}
          onOpenTemplatePicker={handleOpenTemplatePickerFromSidebar}
          onAppendPdfFile={handleAppendPdfFileFromSidebar}
          onTriggerAddPdf={handleTriggerAddSidebarPdf}
          onDuplicatePage={handleDuplicatePage}
          onDeletePage={handleDeletePage}
          onMovePage={handleMovePage}
        />

        <div
          ref={splitContainerRef}
          className="flex-1 flex flex-col md:flex-row min-w-0 min-h-0 overflow-hidden relative"
        >
          {splitScreenOpen && resolvedSplitTarget?.notebook && resolvedSplitTarget.page && (
            <>
              <SplitReferencePane
                notebooks={activeNotebooksList}
                refNotebook={resolvedSplitTarget.notebook}
                refPage={resolvedSplitTarget.page}
                refPageIndex={resolvedSplitTarget.pageIndex}
                widthPercent={Math.round(splitRatio * 1000) / 10}
                onSelectRefNotebook={handleSelectSplitRefNotebook}
                onSelectRefPage={setSplitRefPageId}
                onSwapWithActive={handleSwapSplitWithActive}
                onClose={() => setSplitScreenOpen(false)}
                onClipRegionToNotes={handleClipReferenceToActiveNotes}
                onInsertQuotedTextToNotes={(quoted) => {
                  const targetPid = activePageId || activeNotebook.pages[0]?.id;
                  if (!targetPid) return;
                  insertTextToPage(targetPid, quoted, undefined, undefined, { cardStyle: 'tinted' });
                  setClipboardNotice({
                    message: 'Inserted quote into notes',
                    detail: `${quoted.length} chars`,
                  });
                }}
                onCopyQuotedText={(quoted) => {
                  navigator.clipboard?.writeText(quoted).catch(() => {});
                  setClipboardNotice({
                    message: 'Copied PDF text to clipboard',
                    detail: `${quoted.length} chars · Ctrl+V to paste`,
                  });
                }}
              />
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize split screen panes"
                data-testid="split-resizer"
                onPointerDown={handleSplitDividerPointerDown}
                onPointerMove={handleSplitDividerPointerMove}
                onPointerUp={handleSplitDividerPointerUp}
                onPointerCancel={handleSplitDividerPointerUp}
                className="hidden md:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-[var(--studio-border)] hover:bg-[var(--studio-accent)]/60 active:bg-[var(--studio-accent)] transition-colors select-none touch-none"
              >
                <div className="w-0.5 h-8 rounded-full bg-zinc-400/70 dark:bg-zinc-500/70" />
              </div>
            </>
          )}

          <div className="relative flex-1 flex flex-col min-w-0 min-h-0">
          <main
            ref={viewportRef}
            data-spread-view={spreadView ? 'true' : 'false'}
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={handleViewportPointerUp}
            onPointerCancel={handleViewportPointerUp}
            onDragOver={handleViewportDragOver}
            onDrop={handleViewportDrop}
            className={`flex-1 overflow-auto overscroll-none [overflow-anchor:none] vellum-scroll ${
              dockAnchor === 'top' && !(isFullscreen && autoHideChrome && chromeHidden)
                ? 'pt-0'
                : isFullscreen && !chromeHidden
                  ? 'pt-[52px]'
                  : 'pt-1'
            } ${
              dockAnchor === 'bottom'
                ? 'pb-[62px] px-2.5 sm:px-5'
                : dockAnchor === 'top'
                  ? 'pb-3 px-2.5 sm:px-5'
                  : 'pb-4 pl-[60px] pr-2.5 sm:pr-5'
            } ${spacePanning ? 'cursor-grab active:cursor-grabbing' : ''}`}
          >
            {spreadGroups
              ? spreadGroups.map((group) => (
                  <div
                    key={`spread-${group.spreadIndex}`}
                    data-testid={`spread-row-${group.spreadIndex + 1}`}
                    className="mx-auto w-fit flex flex-col lg:flex-row items-start justify-center gap-4 mb-5 last:mb-0"
                  >
                    {group.pages.map(({ page, pageIndex }) =>
                      renderPageNode(page, pageIndex, 'w-fit scroll-mt-1')
                    )}
                  </div>
                ))
              : activeNotebook.pages.map((page, idx) =>
                  renderPageNode(page, idx, 'mx-auto w-fit mb-4 last:mb-0 scroll-mt-1')
                )}
          </main>

          {zoomBox && zoomBoxPage && !drawerOpen && !isFullscreen && (
            <HandwritingZoomBox
              page={zoomBoxPage}
              pageNumber={zoomBoxPageNumber}
              zoomBox={zoomBox}
              activeTool={activeTool}
              penColor={penColor}
              penWidthMm={penWidthMm}
              penOpacity={penOpacity}
              onMoveZoomBox={handleMoveZoomBox}
              onCommitStroke={handleCommitStroke}
              onEraseAt={handleEraseAt}
              onEndEraseBatch={handleEndEraseBatch}
              onClose={() => setZoomBox(null)}
            />
          )}

          <FloatingToolDock
            anchor={dockAnchor}
            onChangeAnchor={handleChangeDockAnchor}
            openPopover={openDockPopover}
            onChangeOpenPopover={setOpenDockPopover}
            activeTool={activeTool}
            onSelectTool={handleSelectTool}
            activeShapeKind={activeShapeKind}
            onChangeShapeKind={setActiveShapeKind}
            penColor={penColor}
            onChangeColor={handleChangePenColor}
            penWidthMm={penWidthMm}
            onChangeWidthMm={handleChangeWidthMm}
            penOpacity={penOpacity}
            onChangeOpacity={handleChangePenOpacity}
            toolInks={toolInks}
            penQuickInks={penQuickInks}
            onSelectQuickInkSlot={handleSelectQuickInkSlot}
            onCycleQuickInk={handleCycleActivePenInk}
            shapeSnapEnabled={shapeSnapEnabled}
            onToggleShapeSnap={handleToggleShapeSnap}
            eraserMode={eraserMode}
            onChangeEraserMode={setEraserMode}
            eraserSizePx={eraserSizePx}
            onChangeEraserSizePx={setEraserSizePx}
            eraserHighlighterOnly={eraserHighlighterOnly}
            onToggleEraserHighlighterOnly={handleToggleEraserHighlighterOnly}
            rulerActive={Boolean(activeRuler)}
            onToggleRuler={handleToggleRuler}
            zoomBoxActive={Boolean(zoomBox)}
            onToggleZoomBox={handleToggleZoomBox}
            onAddStickyNote={() => handleAddStickyNote()}
            stickerTrayOpen={stickerTrayOpen}
            onToggleStickerTray={() => {
              setOpenDockPopover(null);
              setStickerTrayOpen((o) => !o);
            }}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onInsertImageFile={handleInsertImageFromToolbar}
            onSelectPdfFile={handleSelectPdfFromToolbar}
            onTriggerOpenImage={handleTriggerOpenToolbarImage}
            onTriggerOpenPdf={handleTriggerOpenToolbarPdf}
            isImportingPdf={isImportingPdf}
            selectedImageId={selectedImageId}
            selectedImageLocked={Boolean(
              selectedImageId &&
                activeNotebook.pages.some((p) =>
                  p.images.some((im) => im.id === selectedImageId && im.locked)
                )
            )}
            onFinishImageEditing={handleFinishImageEditing}
            onDeleteSelectedImage={handleDeleteSelection}
            selection={selection}
            onRecolorSelection={handleRecolorSelection}
            onDuplicateSelection={handleDuplicateSelection}
            onSaveSelectionAsSticker={() => {
              void handleSaveLassoAsSticker();
            }}
            onDeleteSelection={handleDeleteSelection}
            penPresets={penPresets}
            activePresetIndex={activePresetIndex}
            onApplyPenPreset={handleApplyPenPreset}
            onSavePenPreset={handleSavePenPreset}
            selectedPdfText={selectedPdfText}
            activePageHasPdf={Boolean(activePage?.pdfRef)}
            onCopySelectedPdfText={handleCopySelectedPdfText}
            onCaptureFullPageSnapshot={handleCaptureFullPageSnapshot}
            hiddenForFocus={isFullscreen && autoHideChrome && chromeHidden && !openDockPopover}
            fullscreenHeaderOffset={isFullscreen && !chromeHidden}
          />
          </div>
        </div>
      </div>

      <PdfImportChoiceDialog
        file={pendingPdfFile}
        onCancel={() => setPendingPdfFile(null)}
        onAppendToCurrent={(file) => {
          setPendingPdfFile(null);
          void handleImportPdf(file, 'append');
        }}
        onImportAsNew={(file) => {
          setPendingPdfFile(null);
          void handleImportPdf(file, 'new');
        }}
      />

      <StudioNotices
        dockAnchor={dockAnchor}
        drawerOpen={drawerOpen}
        isFullscreen={isFullscreen}
        isImportingPdf={isImportingPdf}
        importNotice={importNotice}
        exportNotice={exportNotice}
        clipboardNotice={clipboardNotice}
        inkCycleHud={inkCycleHud}
        onDismissImportNotice={() => setImportNotice(null)}
        onDismissExportNotice={() => setExportNotice(null)}
        onDismissClipboardNotice={() => setClipboardNotice(null)}
      />

      <BookshelfLibraryModal
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        notebooks={publicNotebooks}
        activeNotebookId={publicResumeNotebook?.id ?? activeNotebook.id}
        activeNotebook={publicResumeNotebook ?? activeNotebook}
        folders={folders}
        onSelectNotebook={(id) => handleSwitchToNotebook(id)}
        onSelectNotebookPage={(nbId, pId) => handleSwitchToNotebook(nbId, pId)}
        onCreateNotebook={handleCreateNotebook}
        onCreatePresetNotebook={handleCreatePresetNotebook}
        onRenameNotebookById={handleRenameNotebookById}
        onToggleStarNotebook={handleToggleStarNotebook}
        onUpdateNotebookMeta={handleUpdateNotebookMeta}
        onDeleteNotebook={handleMoveNotebookToTrash}
        onRestoreNotebook={handleRestoreNotebook}
        onPermanentDeleteNotebook={handlePermanentDeleteNotebook}
        onEmptyTrash={handleEmptyTrash}
        onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
        onCreateFolder={handleCreateFolder}
        onRenameFolder={handleRenameFolder}
        onDeleteFolder={handleDeleteFolder}
        onImportPdf={handleImportPdf}
        onExportNoteBackup={handleExportNoteBackup}
        onImportNoteBackup={handleImportNoteBackup}
        onExportSelectedPdf={handleExportPdf}
        storageStatus={storageStatus}
        onChooseStorageFolder={handleChooseStorageFolder}
        onReconnectStorageFolder={handleReconnectStorageFolder}
        onResetStorageFolder={handleResetStorageFolder}
        onOpenStorageFolder={openActiveStorageFolder}
        uiDark={uiDark}
        onToggleUiDark={handleToggleUiDark}
        onSetUiDark={handleSetUiDark}
        studioTheme={studioTheme}
        onChangeStudioTheme={handleChangeStudioTheme}
        onOpenJournalVault={handleOpenJournalVaultTrigger}
        isJournalVaultUnlocked={isVaultUnlocked}
      />

      <input
        ref={contextImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          const pos = contextInsertPosRef.current;
          if (f && activeNotebook) {
            const targetPid = pos?.pageId || activePageId || activeNotebook.pages[0]?.id;
            if (targetPid) insertImageFileToPage(targetPid, f, pos?.x, pos?.y);
          }
          contextInsertPosRef.current = null;
          e.target.value = '';
        }}
      />

      <input
        ref={contextPdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setPendingPdfFile(f);
          e.target.value = '';
        }}
      />

      <CanvasContextMenu
        menu={contextMenu}
        hitText={
          contextMenu?.hitTextId
            ? activeNotebook.pages
                .find((p) => p.id === contextMenu.pageId)
                ?.texts?.find((t) => t.id === contextMenu.hitTextId) ?? null
            : null
        }
        hitImage={
          contextMenu?.hitImageId
            ? activeNotebook.pages
                .find((p) => p.id === contextMenu.pageId)
                ?.images.find((i) => i.id === contextMenu.hitImageId) ?? null
            : null
        }
        hasSelection={Boolean(selection)}
        hasSelectionClipboard={hasSelectionClipboard}
        onClose={() => setContextMenu(null)}
        onPasteAtCursor={() => {
          if (contextMenu) void handlePasteFromContextMenu(contextMenu);
        }}
        onPasteSelectionAtCursor={() => {
          if (contextMenu) handlePasteSelectionAtMenu(contextMenu);
        }}
        onOpenQuickPaste={() => {
          if (contextMenu) {
            setQuickPasteTarget({ pageId: contextMenu.pageId, x: contextMenu.pageX, y: contextMenu.pageY });
          }
        }}
        onAddTextBox={() => {
          if (contextMenu) {
            insertTextToPage(contextMenu.pageId, '', contextMenu.pageX, contextMenu.pageY, {
              cardStyle: 'none',
              startEdit: true,
              width: 260,
            });
          }
        }}
        onAddStickyNote={() => {
          if (contextMenu) {
            handleAddStickyNote(contextMenu.pageId, contextMenu.pageX, contextMenu.pageY);
          }
        }}
        onToggleBookmark={() => {
          if (contextMenu) {
            handleToggleBookmarkPage(contextMenu.pageId);
          }
        }}
        isPageBookmarked={Boolean(contextPage?.bookmarked)}
        onTriggerInsertImage={() => {
          const targetPos = contextMenu
            ? {
                pageId: contextMenu.pageId,
                x: contextMenu.pageX,
                y: contextMenu.pageY,
              }
            : null;
          contextInsertPosRef.current = targetPos;
          void openDocumentWithFolderPreference('image', () => {
            contextImageInputRef.current?.click();
          }).then((res) => {
            if (res.status === 'picked' && activeNotebook) {
              const targetPid = targetPos?.pageId || activePageId || activeNotebook.pages[0]?.id;
              if (targetPid) insertImageFileToPage(targetPid, res.file, targetPos?.x, targetPos?.y);
              contextInsertPosRef.current = null;
            }
          });
        }}
        onTriggerImportPdf={() => {
          void openDocumentWithFolderPreference('pdf', () => {
            contextPdfInputRef.current?.click();
          }).then((res) => {
            if (res.status === 'picked') setPendingPdfFile(res.file);
          });
        }}
        onEditText={(textId) => {
          setSelectedTextId(textId);
          setEditingTextId(textId);
        }}
        onCopyText={copyTextToClipboard}
        onDuplicateText={(textId) => {
          if (contextMenu) handleDuplicateText(contextMenu.pageId, textId);
        }}
        onDeleteText={(textId) => {
          if (contextMenu) handleDeleteText(contextMenu.pageId, textId);
        }}
        onSelectImage={(imageId) => {
          setActiveTool('pan');
          setSelectedImageId(imageId);
          setSelectedTextId(null);
        }}
        onCopyImage={copyImageToClipboard}
        onDuplicateImage={(imageId) => {
          if (contextMenu) handleDuplicateImage(contextMenu.pageId, imageId);
        }}
        onDeleteImage={(imageId) => {
          if (contextMenu) handleDeleteImage(contextMenu.pageId, imageId);
        }}
        onCutSelection={cutSelectionToClipboard}
        onCopySelection={() => {
          copySelectionToClipboard();
        }}
        onDuplicateSelection={handleDuplicateSelection}
        onDeleteSelection={handleDeleteSelection}
        onAddBlankPage={handleAddBlankPage}
        onOpenTemplatePicker={handleOpenTemplatePickerFromContext}
        onFitWidth={handleFitWidth}
      />

      <QuickPasteDialog
        isOpen={Boolean(quickPasteTarget)}
        onClose={() => setQuickPasteTarget(null)}
        onSubmitText={(txt, asCard) => {
          if (!quickPasteTarget) return;
          insertTextToPage(quickPasteTarget.pageId, txt, quickPasteTarget.x, quickPasteTarget.y, {
            cardStyle: asCard ? 'tinted' : 'none',
          });
        }}
        onPasteImageFile={(file) => {
          if (!quickPasteTarget) return;
          insertImageFileToPage(quickPasteTarget.pageId, file, quickPasteTarget.x, quickPasteTarget.y);
        }}
      />

      <PageGridOverviewModal
        isOpen={gridOverviewOpen}
        notebookTitle={activeNotebook.title}
        pages={activeNotebook.pages}
        activePageId={activePageId}
        onClose={handleCloseGridOverview}
        onSelectPage={handleSelectPageFromSidebar}
        onRenamePage={handleRenamePage}
        onToggleBookmark={handleToggleBookmarkPage}
        onAddBlankPage={handleAddBlankPage}
        onOpenTemplatePicker={handleOpenTemplatePickerFromGrid}
        onDuplicatePage={handleDuplicatePage}
        onDeletePage={handleDeletePage}
        onMovePage={handleMovePage}
      />

      <InsertTemplatePagePopover
        isOpen={Boolean(templatePickerAnchor)}
        anchor={templatePickerAnchor}
        onClose={() => setTemplatePickerAnchor(null)}
        targetPageNumber={(() => {
          const targetId = templatePickerAnchor?.targetPageId ?? activePageId;
          const idx = activeNotebook.pages.findIndex((p) => p.id === targetId);
          return idx >= 0 ? idx + 1 : activePageIdx + 1;
        })()}
        totalPages={activeNotebook.pages.length}
        inheritedTheme={(() => {
          const targetId = templatePickerAnchor?.targetPageId ?? activePageId;
          const tp = activeNotebook.pages.find((p) => p.id === targetId) ?? activePage;
          return tp?.theme ?? activeNotebook.defaultTheme;
        })()}
        inheritedCustomColor={(() => {
          const targetId = templatePickerAnchor?.targetPageId ?? activePageId;
          const tp = activeNotebook.pages.find((p) => p.id === targetId) ?? activePage;
          return tp?.customBgColor ?? activeNotebook.defaultCustomBgColor;
        })()}
        defaultWidth={(() => {
          const targetId = templatePickerAnchor?.targetPageId ?? activePageId;
          const tp = activeNotebook.pages.find((p) => p.id === targetId) ?? activePage;
          return tp && !tp.pdfRef ? tp.width : activeNotebook.defaultPageWidth ?? STANDARD_PAGE_WIDTH;
        })()}
        defaultHeight={(() => {
          const targetId = templatePickerAnchor?.targetPageId ?? activePageId;
          const tp = activeNotebook.pages.find((p) => p.id === targetId) ?? activePage;
          return tp && !tp.pdfRef ? tp.height : activeNotebook.defaultPageHeight ?? STANDARD_PAGE_HEIGHT;
        })()}
        onInsertTemplate={handleInsertTemplateFromPicker}
        onInsertPresetSpread={handleInsertPresetSpreadFromPicker}
      />

      <GlobalSearchModal
        isOpen={globalSearchOpen}
        notebooks={notebooks}
        onClose={() => setGlobalSearchOpen(false)}
        onSelectResult={(nbId, pId) => {
          setDrawerOpen(false);
          handleSwitchToNotebook(nbId, pId);
        }}
      />

      <StickerTrayPopover
        isOpen={stickerTrayOpen}
        onClose={() => setStickerTrayOpen(false)}
        customStickers={customStickers}
        onInsertStamp={(stamp) => {
          void handleInsertBuiltInStamp(stamp);
        }}
        onInsertCustomSticker={handleInsertCustomSticker}
        onDeleteCustomSticker={handleDeleteCustomSticker}
        hasLassoSelection={Boolean(selection)}
        onSaveSelectionAsSticker={() => {
          void handleSaveLassoAsSticker();
        }}
      />

      <ShortcutsModal isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />

      <JournalVaultModal
        isOpen={vaultModalOpen}
        hasVaultSetup={hasVaultSetup}
        isVaultUnlocked={isVaultUnlocked}
        vaultHint={vaultHint}
        unlockedSession={unlockedSession}
        activeTab={vaultModalTab}
        busy={vaultBusy}
        error={vaultError}
        onChangeTab={setVaultModalTab}
        onClearError={() => setVaultError(null)}
        onClose={closeVaultModal}
        onSetupVault={handleSetupVaultAndOpenToday}
        onUnlockVault={handleUnlockVaultSubmit}
        onLockVault={handleLockJournalVaultFlow}
        onOpenDailyEntry={handleOpenDailyJournalEntry}
        onCreateJournalBook={handleCreatePrivateJournalBook}
        onOpenSpecificNotebookPage={navigateIntoPrivateJournalPage}
        onUpdateDefaults={updateVaultDefaults}
        onChangePassword={changePassword}
      />

      <OfflineIndicator />
    </div>
  );
}
