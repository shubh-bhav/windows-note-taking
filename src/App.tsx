import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, FilePlus2, FileUp, FolderCheck, FolderPlus, X } from 'lucide-react';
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
import { NotebookTabStrip } from './components/NotebookTabStrip';
import { PageCanvas } from './components/PageCanvas';
import { PageGridOverviewModal } from './components/PageGridOverviewModal';
import { PageSidebar } from './components/PageSidebar';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TopHeaderBar } from './components/TopHeaderBar';
import { useNotebookHistory } from './hooks/useNotebookHistory';
import { useViewportWindowing } from './hooks/useViewportWindowing';
import { isPageNearViewport } from './utils/scrollPageTracker';
import {
  DockAnchor,
  EraserMode,
  Notebook,
  NotebookBackupPayload,
  NotebookCoverId,
  NotebookFolder,
  NotePage,
  PageImage,
  PageTemplate,
  PageText,
  PageTheme,
  PenToolKind,
  RulerState,
  SelectionState,
  ShapeKind,
  STANDARD_PAGE_HEIGHT,
  STANDARD_PAGE_WIDTH,
  StickyNote,
  Stroke,
  StudioThemeId,
  ToolKind,
  ZoomBoxState,
} from './types/notebook';
import { isDarkPageTheme } from './utils/pageColor';
import { PageOrientation, PageSizeId } from './utils/pageSizes';
import {
  insertPresetSpreadIntoNotebook,
  insertTemplatePageIntoNotebook,
  instantiatePresetNotebook,
  NotebookPreset,
  PageInsertPlacement,
} from './utils/notebookPresets';
import {
  clampMarginPx,
  clampSpacingPx,
  getTemplateMeta,
  pairPagesIntoSpreads,
} from './utils/pageTemplates';
import {
  LassoClipboardPayload,
  buildLassoClipboardPayload,
  materializePastedLasso,
} from './utils/lassoClipboard';
import { importPdfFileToPages, renderPdfPageToCanvas } from './utils/pdfService';
import { normalizeSelectedPdfText } from './utils/pdfTextSelection';
import { captureAnnotatedPageSnapshot, SnapshotCropRect } from './utils/snapshotCapture';
import {
  StorageLocationStatus,
  chooseStorageFolderAndSync,
  createNotebookBackupPayload,
  deleteNotebookById,
  exportWithFolderPreference,
  getMeta,
  getStorageLocationStatus,
  listNotebooks,
  openActiveStorageFolder,
  openDocumentWithFolderPreference,
  reconnectBrowserStorageFolder,
  resetStorageFolderAndSync,
  restoreNotebookBackupPayload,
  saveNotebook,
  setMeta,
} from './utils/storage';
import {
  DEFAULT_PEN_PRESETS,
  InkToolKind,
  PenPreset,
  PenQuickInkState,
  PenQuickInks,
  QuickInkSlotIndex,
  ToolInkMap,
  createDefaultPenQuickInkState,
  createDefaultToolInks,
  cyclePenQuickInk,
  findMatchingPresetIndex,
  getInkColorName,
  isInkToolKind,
  isPenTool,
  normalizePenPresets,
  normalizePenQuickInkState,
  normalizeToolInks,
  selectPenQuickInkSlot,
  setPenQuickInkSlotColor,
  updatePenPresetSlot,
  updateToolInk,
} from './utils/penPresets';
import {
  SidebarViewMode,
  setThumbnailQueuePaused,
} from './utils/thumbnailCache';
import {
  createNotebookFolder,
  isNotebookTrashed,
  normalizeFolders,
  purgeExpiredTrashNotebooks,
} from './utils/bookshelf';
import { closeTabInList, normalizeOpenTabIds, openTabInList } from './utils/studioLogic';
import { DEFAULT_STUDIO_THEME, normalizeStudioThemeId } from './utils/studioThemes';
import { createBlankNotebook, createWelcomeNotebook } from './utils/welcomeNotebook';

const OPEN_TABS_STORAGE_KEY = 'lekhan-open-tabs-v1';

export default function App() {
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const notebooksRef = useRef<Notebook[]>(notebooks);
  notebooksRef.current = notebooks;
  const [folders, setFolders] = useState<NotebookFolder[]>([]);
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [activeNotebookId, setActiveNotebookId] = useState<string>('');
  const [activePageId, setActivePageId] = useState<string>('');
  const [isLoaded, setIsLoaded] = useState(false);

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

  // Tool state (each pen & shape retains its own independent ink color, width & opacity)
  const [activeTool, setActiveTool] = useState<ToolKind>('fountain');
  const [activeShapeKind, setActiveShapeKind] = useState<ShapeKind>('rectangle');
  const [toolInks, setToolInks] = useState<ToolInkMap>(() => createDefaultToolInks());
  const [penQuickInks, setPenQuickInks] = useState<PenQuickInkState>(() =>
    createDefaultPenQuickInkState()
  );
  const penQuickInksRef = useRef<PenQuickInkState>(penQuickInks);
  penQuickInksRef.current = penQuickInks;
  const lastInkToolRef = useRef<InkToolKind>('fountain');
  const lastPenToolRef = useRef<PenToolKind>('fountain');
  const activeInkTool: InkToolKind = isInkToolKind(activeTool)
    ? activeTool
    : lastInkToolRef.current;
  const activeInk = toolInks[activeInkTool];
  const penColor = activeInk.color;
  const penWidthMm = activeInk.widthMm;
  const penOpacity = activeInk.opacity;
  const [shapeSnapEnabled, setShapeSnapEnabled] = useState<boolean>(true);
  const [eraserMode, setEraserMode] = useState<EraserMode>('stroke');
  const [eraserSizePx, setEraserSizePx] = useState<number>(16);
  const [eraserHighlighterOnly, setEraserHighlighterOnly] = useState<boolean>(false);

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
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [isImportingPdf, setIsImportingPdf] = useState<boolean>(false);
  const [pendingPdfFile, setPendingPdfFile] = useState<File | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<{
    message: string;
    detail?: string;
    previewDataUrl?: string;
  } | null>(null);
  const [inkCycleHud, setInkCycleHud] = useState<{
    pen: PenToolKind;
    slotIndex: QuickInkSlotIndex;
    color: string;
    slots: PenQuickInks;
  } | null>(null);
  const inkHudTimerRef = useRef<number | null>(null);
  const [selectedPdfText, setSelectedPdfText] = useState<string>('');
  const selectedPdfTextRef = useRef<string>('');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [autoHideChrome, setAutoHideChrome] = useState<boolean>(false);
  const [chromeHidden, setChromeHidden] = useState<boolean>(false);
  const focusIdleTimerRef = useRef<number | null>(null);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const [sidebarViewMode, setSidebarViewMode] = useState<SidebarViewMode>('preview');
  const [penPresets, setPenPresets] = useState<PenPreset[]>(() => DEFAULT_PEN_PRESETS);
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
  const internalClipboardRef = useRef<
    | { type: 'text'; text: PageText; blurCountAtCopy: number; adaptThemeColor?: boolean }
    | { type: 'image'; image: PageImage; blurCountAtCopy: number }
    | { type: 'selection'; payload: LassoClipboardPayload; blurCountAtCopy: number }
    | null
  >(null);
  const [hasSelectionClipboard, setHasSelectionClipboard] = useState(false);
  const blurCountRef = useRef(0);
  const contextImageInputRef = useRef<HTMLInputElement | null>(null);
  const contextPdfInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onBlur = () => {
      blurCountRef.current += 1;
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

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
    globalSearchOpen ||
    showShortcuts;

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
        const rawAll = await listNotebooks();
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
        setNotebooks(all);
        setFolders(normalizeFolders(savedFolders));
        setOpenTabIds(initialTabs);
        setActiveNotebookId(initialNb.id);
        setActivePageId(initialNb.pages[0]?.id ?? '');
        if (savedViewMode === 'preview' || savedViewMode === 'compact') {
          setSidebarViewMode(savedViewMode);
        }
        if (savedPenPresets) {
          setPenPresets(normalizePenPresets(savedPenPresets));
        }
        const hydratedToolInks = savedToolInks
          ? normalizeToolInks(savedToolInks)
          : createDefaultToolInks();
        if (savedToolInks) {
          setToolInks(hydratedToolInks);
        }
        if (savedQuickInks || savedToolInks) {
          const normalizedQuick = normalizePenQuickInkState(savedQuickInks, hydratedToolInks);
          penQuickInksRef.current = normalizedQuick;
          setPenQuickInks(normalizedQuick);
        }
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
        setStorageStatus(status);
        setIsLoaded(true);
      } catch {
        const fallback = createWelcomeNotebook();
        if (!mounted) return;
        setNotebooks([fallback]);
        setOpenTabIds([fallback.id]);
        setActiveNotebookId(fallback.id);
        setActivePageId(fallback.pages[0]?.id ?? '');
        setIsLoaded(true);
      }
    }
    init();
    return () => {
      mounted = false;
      if (inkHudTimerRef.current !== null) {
        window.clearTimeout(inkHudTimerRef.current);
      }
    };
  }, []);

  const activeNotebooksList = useMemo(
    () => notebooks.filter((n) => !isNotebookTrashed(n)),
    [notebooks]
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

  const openTabNotebooks = useMemo(
    () =>
      openTabIds
        .map((id) => activeNotebooksList.find((n) => n.id === id))
        .filter((n): n is Notebook => Boolean(n)),
    [openTabIds, activeNotebooksList]
  );

  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(OPEN_TABS_STORAGE_KEY, JSON.stringify(openTabIds));
    } catch {
      // ignore quota errors
    }
  }, [isLoaded, openTabIds]);

  const activePageIdRef = useRef<string>(activePageId);
  activePageIdRef.current = activePageId;
  const applyTemplateGloballyRef = useRef<boolean>(applyTemplateGlobally);
  applyTemplateGloballyRef.current = applyTemplateGlobally;

  const dirtyNotebookRef = useRef<Notebook | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const idleSaveHandleRef = useRef<number | null>(null);
  const isUserDrawingRef = useRef<boolean>(false);
  const fastSaveRequestedRef = useRef<boolean>(false);
  const lastSavedStampRef = useRef<string>('');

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
      saveNotebook(pending).catch(() => {});
    }
  }, [cancelPendingSaveTimers]);

  const scheduleAutoSave = useCallback(() => {
    cancelPendingSaveTimers();
    if (!dirtyNotebookRef.current || isUserDrawingRef.current) return;
    const delayMs = fastSaveRequestedRef.current ? 120 : 2500;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      if (isUserDrawingRef.current) return;
      const runPersist = () => {
        idleSaveHandleRef.current = null;
        if (isUserDrawingRef.current) return;
        const toSave = dirtyNotebookRef.current;
        if (toSave) {
          dirtyNotebookRef.current = null;
          fastSaveRequestedRef.current = false;
          lastSavedStampRef.current = `${toSave.id}:${toSave.updatedAt}`;
          saveNotebook(toSave).catch(() => {});
        }
      };
      if (delayMs <= 200 || typeof window.requestIdleCallback !== 'function') {
        runPersist();
      } else {
        idleSaveHandleRef.current = window.requestIdleCallback(runPersist, { timeout: 1500 });
      }
    }, delayMs);
  }, [cancelPendingSaveTimers]);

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
      isFullscreen,
      autoHideChrome,
      hasAnyPopoverOpen,
      clearFocusIdleTimer,
    ]
  );

  // Persist active notebook ID
  useEffect(() => {
    if (activeNotebookId) {
      setMeta('activeNotebookId', activeNotebookId).catch(() => {});
    }
  }, [activeNotebookId]);

  // Auto-save active notebook changes after 2.5s idle & outside active strokes so multi-page serialization never stalls pen capture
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



  // Flush any pending notebook edits immediately when hiding window or closing app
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
  }, []);

  useEffect(() => {
    if (isInkToolKind(activeTool)) {
      lastInkToolRef.current = activeTool;
    }
    if (isPenTool(activeTool)) {
      lastPenToolRef.current = activeTool;
    }
  }, [activeTool]);

  const showInkCycleHud = useCallback(
    (pen: PenToolKind, slotIndex: QuickInkSlotIndex, color: string, slots: PenQuickInks) => {
      setInkCycleHud({ pen, slotIndex, color, slots });
      if (inkHudTimerRef.current !== null) {
        window.clearTimeout(inkHudTimerRef.current);
      }
      inkHudTimerRef.current = window.setTimeout(() => {
        setInkCycleHud(null);
        inkHudTimerRef.current = null;
      }, 1100);
    },
    []
  );

  const handleSelectTool = useCallback((tool: ToolKind) => {
    if (isInkToolKind(tool)) {
      lastInkToolRef.current = tool;
    }
    if (isPenTool(tool)) {
      lastPenToolRef.current = tool;
    }
    setActiveTool(tool);
    if (tool !== 'lasso') {
      setSelection(null);
    }
    if (tool !== 'textSelect') {
      selectedPdfTextRef.current = '';
      setSelectedPdfText('');
      window.getSelection()?.removeAllRanges();
    }
    if (tool !== 'pan') {
      setSelectedShapeId(null);
    }
    if (tool !== 'lasso' && tool !== 'pan') {
      setSelectedImageId(null);
      setSelectedTextId(null);
      setSelectedStickyNoteId(null);
      setEditingTextId(null);
    }
  }, []);

  const handleChangePenColor = useCallback(
    (color: string) => {
      const targetTool: InkToolKind = isInkToolKind(activeTool)
        ? activeTool
        : lastInkToolRef.current;
      setToolInks((prev) => {
        const next = updateToolInk(prev, targetTool, { color });
        setMeta('toolInks', next).catch(() => {});
        return next;
      });
      if (isPenTool(targetTool)) {
        const currentQuick = penQuickInksRef.current;
        const activeSlot = currentQuick.activeSlot[targetTool] ?? 0;
        const nextQuick = setPenQuickInkSlotColor(currentQuick, targetTool, activeSlot, color);
        penQuickInksRef.current = nextQuick;
        setPenQuickInks(nextQuick);
        setMeta('penQuickInks', nextQuick).catch(() => {});
      }
    },
    [activeTool]
  );

  const handleSelectQuickInkSlot = useCallback(
    (slotIndex: QuickInkSlotIndex) => {
      const targetPen: PenToolKind = isPenTool(activeTool)
        ? activeTool
        : lastPenToolRef.current;
      if (!isPenTool(activeTool)) {
        lastInkToolRef.current = targetPen;
        lastPenToolRef.current = targetPen;
        setActiveTool(targetPen);
      }
      const res = selectPenQuickInkSlot(penQuickInksRef.current, targetPen, slotIndex);
      penQuickInksRef.current = res.state;
      setPenQuickInks(res.state);
      setMeta('penQuickInks', res.state).catch(() => {});
      setToolInks((prev) => {
        const next = updateToolInk(prev, targetPen, { color: res.color });
        setMeta('toolInks', next).catch(() => {});
        return next;
      });
      showInkCycleHud(targetPen, res.slotIndex, res.color, res.state.slots[targetPen]);
    },
    [activeTool, showInkCycleHud]
  );

  const handleCycleActivePenInk = useCallback(() => {
    const targetPen: PenToolKind = isPenTool(activeTool)
      ? activeTool
      : lastPenToolRef.current;
    if (!isPenTool(activeTool)) {
      lastInkToolRef.current = targetPen;
      lastPenToolRef.current = targetPen;
      setActiveTool(targetPen);
    }
    const res = cyclePenQuickInk(penQuickInksRef.current, targetPen);
    penQuickInksRef.current = res.state;
    setPenQuickInks(res.state);
    setMeta('penQuickInks', res.state).catch(() => {});
    setToolInks((prev) => {
      const next = updateToolInk(prev, targetPen, { color: res.color });
      setMeta('toolInks', next).catch(() => {});
      return next;
    });
    showInkCycleHud(targetPen, res.slotIndex, res.color, res.state.slots[targetPen]);
  }, [activeTool, showInkCycleHud]);

  const handleChangeWidthMm = useCallback(
    (mm: number) => {
      const targetTool: InkToolKind = isInkToolKind(activeTool)
        ? activeTool
        : lastInkToolRef.current;
      setToolInks((prev) => {
        const next = updateToolInk(prev, targetTool, { widthMm: mm });
        setMeta('toolInks', next).catch(() => {});
        return next;
      });
    },
    [activeTool]
  );

  const handleChangePenOpacity = useCallback(
    (opacity: number) => {
      const targetTool: InkToolKind = isInkToolKind(activeTool)
        ? activeTool
        : lastInkToolRef.current;
      setToolInks((prev) => {
        const next = updateToolInk(prev, targetTool, { opacity });
        setMeta('toolInks', next).catch(() => {});
        return next;
      });
    },
    [activeTool]
  );

  const activePresetIndex = useMemo(
    () =>
      findMatchingPresetIndex(penPresets, activeTool, penColor, penWidthMm, penOpacity),
    [penPresets, activeTool, penColor, penWidthMm, penOpacity]
  );

  const handleApplyPenPreset = useCallback(
    (slotIndex: number) => {
      const preset = penPresets[slotIndex];
      if (!preset) return;
      lastInkToolRef.current = preset.tool;
      lastPenToolRef.current = preset.tool;
      setActiveTool(preset.tool);
      setToolInks((prev) => {
        const next = updateToolInk(prev, preset.tool, {
          color: preset.color,
          widthMm: preset.widthMm,
          opacity: preset.opacity,
        });
        setMeta('toolInks', next).catch(() => {});
        return next;
      });
      const currentQuick = penQuickInksRef.current;
      const matchedSlot = currentQuick.slots[preset.tool].findIndex(
        (c) => c.trim().toLowerCase() === preset.color.trim().toLowerCase()
      );
      if (matchedSlot === 0 || matchedSlot === 1 || matchedSlot === 2) {
        const synced = selectPenQuickInkSlot(currentQuick, preset.tool, matchedSlot).state;
        penQuickInksRef.current = synced;
        setPenQuickInks(synced);
        setMeta('penQuickInks', synced).catch(() => {});
      }
      setSelection(null);
      setSelectedImageId(null);
      setSelectedShapeId(null);
      setSelectedTextId(null);
      setEditingTextId(null);
    },
    [penPresets]
  );

  const handleSavePenPreset = useCallback(
    (slotIndex: number) => {
      if (
        activeTool !== 'fountain' &&
        activeTool !== 'ballpoint' &&
        activeTool !== 'highlighter'
      ) {
        return;
      }
      setPenPresets((prev) => {
        const next = updatePenPresetSlot(prev, slotIndex, {
          tool: activeTool,
          color: penColor,
          widthMm: penWidthMm,
          opacity: penOpacity,
        });
        setMeta('penPresets', next).catch(() => {});
        return next;
      });
    },
    [activeTool, penColor, penWidthMm, penOpacity]
  );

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

  // Image insertion & manipulation
  const insertImageFileToPage = useCallback(
    (pageId: string, file: File, dropX?: number, dropY?: number) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const el = new Image();
        el.onload = () => {
          const maxW = 360;
          const scale = el.naturalWidth > maxW ? maxW / el.naturalWidth : 1;
          const width = Math.round(el.naturalWidth * scale);
          const height = Math.round(el.naturalHeight * scale);
          const imgId = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

          mutateActiveNotebook((nb) => ({
            ...nb,
            pages: nb.pages.map((p) => {
              if (p.id !== pageId) return p;
              const x = dropX !== undefined ? clamp(dropX - width * 0.5, 16, p.width - width - 16) : (p.width - width) * 0.5;
              const y = dropY !== undefined ? clamp(dropY - height * 0.5, 16, p.height - height - 16) : 140;
              const maxZ = p.images.reduce((m, i) => Math.max(m, i.zIndex), 0);
              const nextImg: PageImage = {
                id: imgId,
                dataUrl,
                x,
                y,
                width,
                height,
                naturalWidth: el.naturalWidth,
                naturalHeight: el.naturalHeight,
                rotation: 0,
                aspectLocked: true,
                zIndex: maxZ + 1,
              };
              return { ...p, images: [...p.images, nextImg] };
            }),
          }));
          setActiveTool('pan');
          setSelectedImageId(imgId);
          setSelectedShapeId(null);
          setSelectedTextId(null);
        };
        el.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [mutateActiveNotebook]
  );

  // Text insertion & manipulation (pasted snippets & editable text boxes)
  const insertTextToPage = useCallback(
    (
      pageId: string,
      content: string,
      dropX?: number,
      dropY?: number,
      options?: {
        cardStyle?: 'none' | 'tinted';
        startEdit?: boolean;
        width?: number;
        fontSize?: number;
        color?: string;
      }
    ) => {
      const txtId = `txt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      mutateActiveNotebook((nb) => ({
        ...nb,
        pages: nb.pages.map((p) => {
          if (p.id !== pageId) return p;
          const isDarkPaper = isDarkPageTheme(p.theme, p.customBgColor);
          const defaultWidth = clamp(Math.max(240, Math.min(440, content.length * 8.5 + 44)), 220, 440);
          const width = options?.width ?? defaultWidth;
          const x =
            dropX !== undefined
              ? clamp(dropX - (options?.startEdit ? 16 : Math.min(width * 0.25, 100)), 20, p.width - width - 20)
              : 84;
          const y = dropY !== undefined ? clamp(dropY - 14, 20, p.height - 80) : 140;
          const maxZ = (p.texts ?? []).reduce((m, t) => Math.max(m, t.zIndex), 20);
          const nextText: PageText = {
            id: txtId,
            content,
            x,
            y,
            width,
            fontSize: options?.fontSize ?? 15,
            color: options?.color ?? (isDarkPaper ? '#f8fafc' : '#0f172a'),
            cardStyle: options?.cardStyle ?? 'none',
            zIndex: maxZ + 1,
          };
          return { ...p, texts: [...(p.texts ?? []), nextText] };
        }),
      }));
      setSelectedImageId(null);
      setSelectedShapeId(null);
      setSelection(null);
      setSelectedTextId(txtId);
      setEditingTextId(options?.startEdit ? txtId : null);
    },
    [mutateActiveNotebook]
  );

  const pasteClonedImageToPage = useCallback(
    (pageId: string, img: PageImage, dropX?: number, dropY?: number) => {
      const imgId = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      mutateActiveNotebook((nb) => ({
        ...nb,
        pages: nb.pages.map((p) => {
          if (p.id !== pageId) return p;
          const maxZ = p.images.reduce((m, i) => Math.max(m, i.zIndex), 0);
          const x =
            dropX !== undefined
              ? clamp(dropX - img.width * 0.5, 16, p.width - img.width - 16)
              : clamp(img.x + 28, 16, p.width - img.width - 16);
          const y =
            dropY !== undefined
              ? clamp(dropY - img.height * 0.5, 16, p.height - img.height - 16)
              : clamp(img.y + 28, 16, p.height - img.height - 16);
          return {
            ...p,
            images: [...p.images, { ...img, id: imgId, x, y, locked: false, zIndex: maxZ + 1 }],
          };
        }),
      }));
      setActiveTool('pan');
      setSelectedImageId(imgId);
      setSelectedShapeId(null);
      setSelectedTextId(null);
    },
    [mutateActiveNotebook]
  );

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

  const copyTextToClipboard = useCallback((txt: PageText) => {
    internalClipboardRef.current = {
      type: 'text',
      text: { ...txt },
      blurCountAtCopy: blurCountRef.current,
    };
    setHasSelectionClipboard(false);
    navigator.clipboard?.writeText(txt.content).catch(() => {});
  }, []);

  const copyImageToClipboard = useCallback((img: PageImage) => {
    internalClipboardRef.current = {
      type: 'image',
      image: { ...img },
      blurCountAtCopy: blurCountRef.current,
    };
    setHasSelectionClipboard(false);
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      fetch(img.dataUrl)
        .then((r) => r.blob())
        .then((blob) => {
          const mime = blob.type.startsWith('image/png') ? 'image/png' : blob.type;
          if (mime) {
            return navigator.clipboard.write([new ClipboardItem({ [mime]: blob })]);
          }
          return undefined;
        })
        .catch(() => {});
    }
  }, []);

  // Track active PDF text selection when Text Select mode is active
  useEffect(() => {
    if (activeTool !== 'textSelect') return;
    const syncSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        selectedPdfTextRef.current = '';
        setSelectedPdfText('');
        return;
      }
      const anchorEl =
        sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
      if (!anchorEl?.closest('.lekhan-pdf-text-layer')) {
        return;
      }
      const normalized = normalizeSelectedPdfText(sel.toString());
      selectedPdfTextRef.current = normalized;
      setSelectedPdfText(normalized);
    };
    document.addEventListener('selectionchange', syncSelection);
    return () => document.removeEventListener('selectionchange', syncSelection);
  }, [activeTool]);

  const handleCopySelectedPdfText = useCallback(async () => {
    const liveSel = window.getSelection()?.toString() ?? '';
    const normalized = normalizeSelectedPdfText(liveSel) || selectedPdfTextRef.current;
    if (!normalized) return;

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

    try {
      await navigator.clipboard?.writeText(normalized);
    } catch {
      // Internal clipboard still works seamlessly across Lekhan tabs
    }

    setClipboardNotice({
      message: 'Copied PDF text to clipboard',
      detail: `${normalized.length} chars · Ctrl+V to paste`,
    });
  }, []);

  const handleCaptureSnapshot = useCallback(
    async (pageId: string, cropRect?: SnapshotCropRect) => {
      const nb = activeNotebookRef.current;
      const page = nb?.pages.find((p) => p.id === pageId);
      if (!page) return;

      try {
        const result = await captureAnnotatedPageSnapshot({
          page,
          cropRect,
          desiredDensity: 2,
          renderPdfBackground: renderPdfPageToCanvas,
        });

        const maxDisplayW = 460;
        const scaleDown =
          result.logicalWidth > maxDisplayW ? maxDisplayW / result.logicalWidth : 1;
        const displayW = Math.max(48, Math.round(result.logicalWidth * scaleDown));
        const displayH = Math.max(48, Math.round(result.logicalHeight * scaleDown));

        const snapshotImg: PageImage = {
          id: `clip-snap-${Date.now().toString(36)}`,
          dataUrl: result.dataUrl,
          x: 80,
          y: 120,
          width: displayW,
          height: displayH,
          naturalWidth: result.width,
          naturalHeight: result.height,
          rotation: 0,
          aspectLocked: true,
          zIndex: 1,
        };

        internalClipboardRef.current = {
          type: 'image',
          image: snapshotImg,
          blurCountAtCopy: blurCountRef.current,
        };
        setHasSelectionClipboard(false);

        if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
          try {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': result.blob }),
            ]);
          } catch {
            // Internal clipboard still enables Ctrl+V paste into any Lekhan tab
          }
        }

        setClipboardNotice({
          message: cropRect ? 'Snapshot copied to clipboard' : 'Full page snapshot copied',
          detail: `${result.logicalWidth} × ${result.logicalHeight} px · Ctrl+V to paste`,
          previewDataUrl: result.dataUrl,
        });
      } catch (err) {
        setImportNotice(err instanceof Error ? err.message : 'Unable to capture snapshot.');
      }
    },
    []
  );

  const handleCaptureFullPageSnapshot = useCallback(() => {
    const nb = activeNotebookRef.current;
    const pid = activePageIdRef.current || nb?.pages[0]?.id;
    if (pid) {
      void handleCaptureSnapshot(pid);
    }
  }, [handleCaptureSnapshot]);

  const copySelectionToClipboard = useCallback(() => {
    if (!selection || !activeNotebook) return false;
    const page = activeNotebook.pages.find((p) => p.id === selection.pageId);
    if (!page) return false;
    const payload = buildLassoClipboardPayload(page, selection);
    if (!payload) return false;
    internalClipboardRef.current = {
      type: 'selection',
      payload,
      blurCountAtCopy: blurCountRef.current,
    };
    setHasSelectionClipboard(true);
    return true;
  }, [selection, activeNotebook]);

  const cutSelectionToClipboard = useCallback(() => {
    if (!copySelectionToClipboard() || !selection) return;
    const sIds = new Set(selection.strokeIds);
    const iIds = new Set(selection.imageIds);
    mutateActiveNotebook((nb) => ({
      ...nb,
      pages: nb.pages.map((p) =>
        p.id === selection.pageId
          ? {
              ...p,
              strokes: p.strokes.filter((s) => !sIds.has(s.id)),
              images: p.images.filter((i) => !iIds.has(i.id)),
            }
          : p
      ),
    }));
    setSelection(null);
  }, [copySelectionToClipboard, selection, mutateActiveNotebook]);

  const pasteLassoPayloadToPage = useCallback(
    (pageId: string, payload: LassoClipboardPayload, dropX?: number, dropY?: number) => {
      if (!activeNotebook) return;
      const targetPage = activeNotebook.pages.find((p) => p.id === pageId);
      if (!targetPage) return;

      const targetPoint =
        dropX !== undefined && dropY !== undefined ? { x: dropX, y: dropY } : undefined;
      const { strokes, images, nextSelection } = materializePastedLasso(
        payload,
        targetPage,
        targetPoint
      );

      mutateActiveNotebook((nb) => ({
        ...nb,
        pages: nb.pages.map((p) =>
          p.id === pageId
            ? {
                ...p,
                strokes: [...p.strokes, ...strokes],
                images: [...p.images, ...images],
              }
            : p
        ),
      }));

      setSelectedImageId(null);
      setSelectedShapeId(null);
      setSelectedTextId(null);
      setEditingTextId(null);
      setActiveTool('lasso');
      setSelection(nextSelection);
    },
    [activeNotebook, mutateActiveNotebook]
  );

  const handlePasteSelectionAtMenu = useCallback(
    (menu: ContextMenuState) => {
      const clip = internalClipboardRef.current;
      if (clip?.type === 'selection') {
        pasteLassoPayloadToPage(menu.pageId, clip.payload, menu.pageX, menu.pageY);
      }
    },
    [pasteLassoPayloadToPage]
  );

  const pasteInternalClipboardEntry = useCallback(
    (
      clip: NonNullable<typeof internalClipboardRef.current>,
      pageId: string,
      dropX?: number,
      dropY?: number
    ) => {
      if (clip.type === 'text') {
        insertTextToPage(pageId, clip.text.content, dropX, dropY, {
          cardStyle: clip.text.cardStyle,
          width: clip.text.width,
          fontSize: clip.text.fontSize,
          color: clip.adaptThemeColor ? undefined : clip.text.color,
        });
      } else if (clip.type === 'image') {
        pasteClonedImageToPage(pageId, clip.image, dropX, dropY);
      } else if (clip.type === 'selection') {
        pasteLassoPayloadToPage(pageId, clip.payload, dropX, dropY);
      }
    },
    [insertTextToPage, pasteClonedImageToPage, pasteLassoPayloadToPage]
  );

  const handlePasteFromContextMenu = useCallback(
    async (menu: ContextMenuState) => {
      const { pageId, pageX, pageY } = menu;
      const clip = internalClipboardRef.current;
      if (clip && clip.blurCountAtCopy === blurCountRef.current) {
        pasteInternalClipboardEntry(clip, pageId, pageX, pageY);
        return;
      }

      let handled = false;

      try {
        if (navigator.clipboard && 'read' in navigator.clipboard) {
          const clipItems = await navigator.clipboard.read();
          for (const item of clipItems) {
            const imgType = item.types.find((t) => t.startsWith('image/'));
            if (imgType) {
              const blob = await item.getType(imgType);
              const file = new File([blob], 'pasted-image.png', { type: imgType });
              insertImageFileToPage(pageId, file, pageX, pageY);
              handled = true;
              break;
            }
            if (item.types.includes('text/plain')) {
              const blob = await item.getType('text/plain');
              const txt = (await blob.text()).trim();
              if (txt) {
                insertTextToPage(pageId, txt, pageX, pageY, { cardStyle: 'tinted' });
                handled = true;
                break;
              }
            }
          }
        }
      } catch {
        // Fallback to readText or quick-paste dialog when browser denies clipboard.read()
      }

      if (!handled) {
        try {
          const txt = (await navigator.clipboard?.readText?.())?.trim();
          if (txt) {
            insertTextToPage(pageId, txt, pageX, pageY, { cardStyle: 'tinted' });
            handled = true;
          }
        } catch {
          // Ignore permission error and continue to internal clipboard / fallback modal
        }
      }

      if (!handled && internalClipboardRef.current) {
        pasteInternalClipboardEntry(internalClipboardRef.current, pageId, pageX, pageY);
        handled = true;
      }

      if (!handled) {
        setQuickPasteTarget({ pageId, x: pageX, y: pageY });
      }
    },
    [insertImageFileToPage, insertTextToPage, pasteInternalClipboardEntry]
  );

  // Global Ctrl+V / Cmd+V paste for both images and copied PDF/web text into active page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT';
      if (isEditingText || !activeNotebook) return;

      const targetPageId = activePageId || activeNotebook.pages[0]?.id;
      if (!targetPageId) return;
      const hoverPt =
        lastHoverPointRef.current?.pageId === targetPageId ? lastHoverPointRef.current : undefined;

      const clip = internalClipboardRef.current;
      if (clip && clip.blurCountAtCopy === blurCountRef.current) {
        e.preventDefault();
        pasteInternalClipboardEntry(clip, targetPageId, hoverPt?.x, hoverPt?.y);
        return;
      }

      const items = e.clipboardData?.items;
      if (items) {
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              insertImageFileToPage(targetPageId, file, hoverPt?.x, hoverPt?.y);
              return;
            }
          }
        }
      }

      const plainText = e.clipboardData?.getData('text/plain')?.trim();
      if (plainText) {
        e.preventDefault();
        insertTextToPage(targetPageId, plainText, hoverPt?.x, hoverPt?.y, { cardStyle: 'tinted' });
        return;
      }

      if (internalClipboardRef.current) {
        e.preventDefault();
        pasteInternalClipboardEntry(
          internalClipboardRef.current,
          targetPageId,
          hoverPt?.x,
          hoverPt?.y
        );
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [
    activeNotebook,
    activePageId,
    insertImageFileToPage,
    insertTextToPage,
    pasteInternalClipboardEntry,
  ]);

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

  // Tab Switching & Notebook Library, PDF import/export, .note backup, Trash
  const handleSwitchToNotebook = useCallback(
    (id: string, targetPageId?: string) => {
      flushPendingSave();
      const found = notebooksRef.current.find((n) => n.id === id && !isNotebookTrashed(n));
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
    [flushPendingSave, scrollPageIntoView]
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
    [openTabIds, activeNotebookId, handleSwitchToNotebook]
  );

  const handleCreateNotebook = async (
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
  };

  const handleCreatePresetNotebook = async (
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
  };

  const handleRenameNotebookById = useCallback((id: string, title: string) => {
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
      saveNotebook(updatedTarget).catch(() => {});
    }
  }, []);

  const handleToggleStarNotebook = useCallback((id: string) => {
    let updatedTarget: Notebook | null = null;
    setNotebooks((prev) =>
      prev.map((nb) => {
        if (nb.id !== id) return nb;
        updatedTarget = { ...nb, starred: !nb.starred, updatedAt: Date.now() };
        return updatedTarget;
      })
    );
    if (updatedTarget) {
      saveNotebook(updatedTarget).catch(() => {});
    }
  }, []);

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
        saveNotebook(updatedTarget).catch(() => {});
      }
    },
    []
  );

  const handleCreateFolder = useCallback((name: string, color: string) => {
    const folder = createNotebookFolder(name, color);
    setFolders((prev) => {
      const next = [...prev, folder];
      setMeta('notebookFolders', next).catch(() => {});
      return next;
    });
    return folder;
  }, []);

  const handleRenameFolder = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setFolders((prev) => {
      const next = prev.map((f) => (f.id === id ? { ...f, name: trimmed } : f));
      setMeta('notebookFolders', next).catch(() => {});
      return next;
    });
  }, []);

  const handleDeleteFolder = useCallback((id: string) => {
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
  }, []);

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
      const fallbackActive = remainingActive.find((n) => n.id === nextActiveId) ?? remainingActive[0];
      setOpenTabIds(nextTabs.length > 0 ? nextTabs : [fallbackActive.id]);
      if (activeNotebookId === id) {
        setActiveNotebookId(fallbackActive.id);
        setActivePageId(fallbackActive.pages[0]?.id ?? '');
        setSelection(null);
      }
    },
    [activeNotebookId, flushPendingSave, openTabIds]
  );

  const handleRestoreNotebook = useCallback((id: string) => {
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
  }, []);

  const handlePermanentDeleteNotebook = useCallback(async (id: string) => {
    await deleteNotebookById(id);
    setNotebooks((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const handleEmptyTrash = useCallback(async () => {
    const trashedIds = notebooksRef.current.filter(isNotebookTrashed).map((n) => n.id);
    if (trashedIds.length === 0) return;
    await Promise.all(trashedIds.map((id) => deleteNotebookById(id).catch(() => {})));
    const trashedSet = new Set(trashedIds);
    setNotebooks((prev) => prev.filter((n) => !trashedSet.has(n.id)));
  }, []);

  const handleImportPdf = async (file: File, target: 'new' | 'append') => {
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
      setImportNotice(err instanceof Error ? err.message : 'Unable to import PDF file.');
    } finally {
      setIsImportingPdf(false);
    }
  };

  const handleChooseStorageFolder = async () => {
    flushPendingSave();
    const res = await chooseStorageFolderAndSync(notebooks, activeNotebookId);
    setStorageStatus(res.status);
    if (!res.canceled && res.notebooks.length > 0) {
      setNotebooks(res.notebooks);
      const keep = res.notebooks.find((n) => n.id === activeNotebookId) ?? res.notebooks[0];
      setActiveNotebookId(keep.id);
      setActivePageId(keep.pages[0]?.id ?? '');
    }
  };

  const handleReconnectStorageFolder = async () => {
    flushPendingSave();
    const res = await reconnectBrowserStorageFolder(notebooks, activeNotebookId);
    setStorageStatus(res.status);
    if (res.notebooks.length > 0) {
      setNotebooks(res.notebooks);
      const keep = res.notebooks.find((n) => n.id === activeNotebookId) ?? res.notebooks[0];
      setActiveNotebookId(keep.id);
      setActivePageId(keep.pages[0]?.id ?? '');
    }
  };

  const handleResetStorageFolder = async () => {
    flushPendingSave();
    const res = await resetStorageFolderAndSync(notebooks, activeNotebookId);
    setStorageStatus(res.status);
    if (res.notebooks.length > 0) {
      setNotebooks(res.notebooks);
      const keep = res.notebooks.find((n) => n.id === activeNotebookId) ?? res.notebooks[0];
      setActiveNotebookId(keep.id);
      setActivePageId(keep.pages[0]?.id ?? '');
    }
  };

  const handleExportPdf = useCallback(
    async (pageIds?: string[], notebookId?: string) => {
      const nb = notebookId
        ? notebooks.find((n) => n.id === notebookId)
        : activeNotebookRef.current;
      if (!nb) return;
      flushPendingSave();
      setIsExportingPdf(true);
      setImportNotice(null);
      try {
        const result = await exportWithFolderPreference({
          kind: 'pdf',
          suggestedTitle: nb.title || 'lekhan',
          buildPayload: async () => {
            const { exportNotebookToPdf } = await import('./utils/pdfExport');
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
    [flushPendingSave, notebooks]
  );

  const handleExportCurrentPdf = useCallback(() => {
    void handleExportPdf();
  }, [handleExportPdf]);

  const handleExportNoteBackup = useCallback(
    async (notebookId?: string) => {
      const nb = notebookId
        ? notebooks.find((n) => n.id === notebookId)
        : activeNotebookRef.current;
      if (!nb) return;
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
        setImportNotice(err instanceof Error ? err.message : 'Unable to export .note backup.');
      }
    },
    [flushPendingSave, notebooks]
  );

  const handleImportNoteBackup = async (file: File) => {
    flushPendingSave();
    const text = await file.text();
    const parsed = JSON.parse(text) as NotebookBackupPayload;
    const restored = await restoreNotebookBackupPayload(parsed);
    setNotebooks((prev) => [restored, ...prev]);
    setOpenTabIds((prev) => openTabInList(prev, restored.id));
    setActiveNotebookId(restored.id);
    setActivePageId(restored.pages[0]?.id ?? '');
    clearHistory();
  };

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
  const handleToggleShapeSnap = useCallback(() => setShapeSnapEnabled((s) => !s), []);
  const handleToggleEraserHighlighterOnly = useCallback(
    () => setEraserHighlighterOnly((h) => !h),
    []
  );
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

      {isFullscreen && autoHideChrome && chromeHidden && (
        <>
          <div
            aria-hidden="true"
            onPointerMove={(e) => {
              if (e.pointerType !== 'touch') revealFocusChrome();
            }}
            className="fixed top-0 inset-x-0 h-2.5 z-40"
          />
          <div
            aria-hidden="true"
            onPointerMove={(e) => {
              if (e.pointerType !== 'touch') revealFocusChrome();
            }}
            className="fixed bottom-0 inset-x-0 h-2.5 z-40"
          />
          <button
            type="button"
            data-testid="focus-reveal-controls"
            aria-label="Show studio controls"
            onClick={revealFocusChrome}
            className="studio-sheet-enter fixed top-2.5 right-3 z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--studio-popover-bg)] backdrop-blur-md border border-[var(--studio-border)] text-xs font-medium text-zinc-700 dark:text-zinc-200 shadow-lg hover:opacity-95 transition-opacity"
          >
            <Eye className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
            <span>Controls</span>
          </button>
        </>
      )}

      {!isFullscreen && (
        <NotebookTabStrip
          openNotebooks={openTabNotebooks}
          activeNotebookId={activeNotebook.id}
          onSelectTab={(id) => handleSwitchToNotebook(id)}
          onCloseTab={handleCloseTab}
          onOpenBookshelf={handleOpenDrawer}
        />
      )}

      {/* Main Workspace Area: Collapsible Left Sidebar + Multi-Page Canvas Stage with Floating Studio Dock */}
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

      {/* PDF Import Target Choice Dialog (triggered by Toolbar PDF button or Canvas Drag-and-Drop) */}
      {pendingPdfFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-import-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
        >
          <div className="w-full max-w-md rounded-2xl bg-[var(--studio-popover-bg)] border border-[var(--studio-border)] shadow-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="pdf-import-dialog-title"
                  className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Import PDF Document
                </h2>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-[320px] tabular-nums">
                  {pendingPdfFile.name} · {Math.max(1, Math.round(pendingPdfFile.size / 1024))} KB
                </p>
              </div>
              <button
                type="button"
                aria-label="Cancel PDF import"
                onClick={() => setPendingPdfFile(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="pdf-choice-append"
                onClick={() => {
                  const file = pendingPdfFile;
                  setPendingPdfFile(null);
                  handleImportPdf(file, 'append');
                }}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Append to Current</span>
              </button>

              <button
                type="button"
                data-testid="pdf-choice-new"
                onClick={() => {
                  const file = pendingPdfFile;
                  setPendingPdfFile(null);
                  handleImportPdf(file, 'new');
                }}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--studio-elevated)] hover:opacity-90 border border-[var(--studio-border)] text-zinc-800 dark:text-zinc-100 text-xs font-medium transition-colors"
              >
                <FolderPlus className="w-4 h-4 text-[var(--studio-accent-text)]" />
                <span>New Notebook</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-intrusive Import Error Banner */}
      {importNotice && (
        <div
          role="alert"
          className={`fixed ${
            dockAnchor === 'bottom' && !drawerOpen ? 'bottom-[68px]' : 'bottom-4'
          } left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 px-4 py-2.5 rounded-xl bg-rose-950/95 text-rose-100 border border-rose-500/40 shadow-xl text-xs`}
        >
          <span>{importNotice}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setImportNotice(null)}
            className="p-0.5 rounded hover:bg-rose-800/60"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Non-intrusive Export Saved Confirmation */}
      {exportNotice && !importNotice && !isImportingPdf && (
        <div
          role="status"
          data-testid="export-saved-notice"
          className={`fixed ${
            dockAnchor === 'bottom' && !drawerOpen ? 'bottom-[68px]' : 'bottom-4'
          } left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900/95 text-emerald-300 border border-emerald-500/40 shadow-xl text-xs font-medium max-w-[90vw]`}
        >
          <FolderCheck className="w-4 h-4 shrink-0 text-emerald-400" />
          <span className="truncate">{exportNotice}</span>
          <button
            type="button"
            aria-label="Dismiss save notice"
            onClick={() => setExportNotice(null)}
            className="p-0.5 rounded hover:bg-white/10 text-emerald-200 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Non-intrusive Importing Pill */}
      {isImportingPdf && (
        <div
          className={`fixed ${
            dockAnchor === 'bottom' && !drawerOpen ? 'bottom-[68px]' : 'bottom-4'
          } left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900/95 text-sky-300 border border-sky-500/40 shadow-xl text-xs font-medium`}
        >
          <FileUp className="w-3.5 h-3.5 animate-pulse" />
          <span>Importing PDF pages...</span>
        </div>
      )}

      {/* Non-intrusive Clipboard Copy Confirmation Toast (Text & Annotated Snapshot) */}
      {clipboardNotice && !importNotice && !isImportingPdf && (
        <div
          role="status"
          data-testid="clipboard-toast"
          className={`studio-sheet-enter fixed ${
            dockAnchor === 'bottom' && !drawerOpen ? 'bottom-[68px]' : 'bottom-4'
          } right-4 z-[60] flex items-center gap-3 px-3 py-2 rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-2xl max-w-[340px]`}
        >
          {clipboardNotice.previewDataUrl ? (
            <img
              src={clipboardNotice.previewDataUrl}
              alt="Copied snapshot preview"
              className="w-11 h-11 rounded-lg object-cover border border-[var(--studio-border)] bg-white shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-xl bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] flex items-center justify-center shrink-0">
              <Check className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {clipboardNotice.message}
            </div>
            {clipboardNotice.detail && (
              <div className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 truncate">
                {clipboardNotice.detail}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss clipboard notification"
            onClick={() => setClipboardNotice(null)}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Brief 1-Second Ink Switch HUD for Screenless Tablets (XP-Pen X Button) */}
      {inkCycleHud && (
        <div
          role="status"
          aria-live="polite"
          data-testid="ink-cycle-hud"
          className={`pointer-events-none fixed ${
            isFullscreen ? 'top-4' : 'top-[76px]'
          } left-1/2 -translate-x-1/2 z-[65] flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-xl text-xs`}
        >
          <span className="font-display font-semibold text-zinc-900 dark:text-zinc-100">
            {inkCycleHud.pen === 'fountain'
              ? 'Fountain'
              : inkCycleHud.pen === 'ballpoint'
                ? 'Ballpoint'
                : 'Highlighter'}
          </span>
          <span aria-hidden="true" className="text-zinc-400">
            ·
          </span>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {inkCycleHud.slots.map((slotColor, idx) => (
              <span
                key={`hud-slot-${idx}`}
                style={{ backgroundColor: slotColor }}
                className={`rounded-full border transition-transform ${
                  idx === inkCycleHud.slotIndex
                    ? 'w-3.5 h-3.5 ring-2 ring-[var(--studio-accent)] ring-offset-1 ring-offset-white dark:ring-offset-[#151b26] border-zinc-400 scale-110'
                    : 'w-2.5 h-2.5 border-black/20 dark:border-white/25 opacity-60'
                }`}
              />
            ))}
          </div>
          <span className="font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-300">
            Ink {inkCycleHud.slotIndex + 1}/3 · {getInkColorName(inkCycleHud.color)}
          </span>
        </div>
      )}

      <BookshelfLibraryModal
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        notebooks={notebooks}
        activeNotebookId={activeNotebook.id}
        activeNotebook={activeNotebook}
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

      <ShortcutsModal isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />

      <OfflineIndicator />
    </div>
  );
}
