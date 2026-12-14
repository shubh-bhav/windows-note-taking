import { useCallback, useRef, useState } from 'react';
import { ClipboardNoticeState } from '../components/StudioNotices';
import {
  NotePage,
  Notebook,
  PageImage,
  SelectionState,
  ToolKind,
} from '../types/notebook';
import { isNotebookTrashed } from '../utils/bookshelf';
import { renderPdfPageToCanvas } from '../utils/pdfService';
import { SnapshotCropRect, captureAnnotatedPageSnapshot } from '../utils/snapshotCapture';
import {
  DEFAULT_SPLIT_RATIO,
  clampSplitRatio,
  computeSplitClipInsertBounds,
  resolveDefaultReferenceTarget,
  resolveSplitTargetNotebookAndPage,
} from '../utils/splitWorkspace';
import {
  BuiltInStamp,
  CustomSticker,
  addCustomSticker,
  captureLassoStickerPng,
  computeStickerPlacement,
  deleteCustomSticker,
  normalizeCustomStickers,
  renderBuiltInStampToPng,
} from '../utils/stickers';
import { setMeta } from '../utils/storage';

interface UseStickersAndSplitOptions {
  notebooksRef: React.MutableRefObject<Notebook[]>;
  activeNotebooksList: Notebook[];
  activeNotebookId: string;
  activePageId: string;
  activePageIdRef: React.MutableRefObject<string>;
  openTabIds: string[];
  lastHoverPointRef: React.MutableRefObject<{ pageId: string; x: number; y: number } | null>;
  selection: SelectionState | null;
  mutateActivePage: (pageId: string, updater: (page: NotePage) => NotePage, pushUndo?: boolean) => void;
  handleSwitchToNotebook: (id: string, targetPageId?: string) => void;
  setActiveTool: React.Dispatch<React.SetStateAction<ToolKind>>;
  setSelectedImageId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedShapeId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedTextId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedStickyNoteId: React.Dispatch<React.SetStateAction<string | null>>;
  setSpreadView: React.Dispatch<React.SetStateAction<boolean>>;
  setClipboardNotice: React.Dispatch<React.SetStateAction<ClipboardNoticeState | null>>;
  setImportNotice: React.Dispatch<React.SetStateAction<string | null>>;
}

export function useStickersAndSplit({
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
}: UseStickersAndSplitOptions) {
  const [customStickers, setCustomStickers] = useState<CustomSticker[]>([]);
  const [stickerTrayOpen, setStickerTrayOpen] = useState<boolean>(false);
  const [splitScreenOpen, setSplitScreenOpen] = useState<boolean>(false);
  const [splitRatio, setSplitRatio] = useState<number>(DEFAULT_SPLIT_RATIO);
  const [splitRefNotebookId, setSplitRefNotebookId] = useState<string>('');
  const [splitRefPageId, setSplitRefPageId] = useState<string>('');

  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const splitDraggingRef = useRef<boolean>(false);
  const splitRatioRef = useRef<number>(splitRatio);
  splitRatioRef.current = splitRatio;

  const hydrateStickersAndSplit = useCallback(
    (savedStickers?: CustomSticker[], savedRatio?: number) => {
      if (savedStickers) {
        setCustomStickers(normalizeCustomStickers(savedStickers));
      }
      if (typeof savedRatio === 'number') {
        setSplitRatio(clampSplitRatio(savedRatio));
      }
    },
    []
  );

  const placePngGraphicOnActivePage = useCallback(
    (
      dataUrl: string,
      logicalWidth: number,
      logicalHeight: number,
      naturalWidth: number,
      naturalHeight: number,
      idPrefix: string,
      maxDisplayDim = 210
    ) => {
      const nb = notebooksRef.current.find((n) => n.id === activeNotebookId);
      const targetPageId = activePageIdRef.current || nb?.pages[0]?.id;
      if (!nb || !targetPageId) return;
      const page = nb.pages.find((p) => p.id === targetPageId);
      if (!page) return;

      const hoverPt =
        lastHoverPointRef.current?.pageId === targetPageId ? lastHoverPointRef.current : null;
      const bounds =
        maxDisplayDim >= 360
          ? computeSplitClipInsertBounds(
              logicalWidth,
              logicalHeight,
              page.width,
              page.height,
              hoverPt,
              maxDisplayDim
            )
          : computeStickerPlacement(
              page.width,
              page.height,
              logicalWidth,
              logicalHeight,
              hoverPt,
              maxDisplayDim
            );

      const imgId = `${idPrefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      mutateActivePage(targetPageId, (p) => {
        const maxZ = p.images.reduce((m, i) => Math.max(m, i.zIndex), 0);
        const nextImg: PageImage = {
          id: imgId,
          dataUrl,
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
          naturalWidth,
          naturalHeight,
          rotation: 0,
          aspectLocked: true,
          zIndex: maxZ + 1,
        };
        return { ...p, images: [...p.images, nextImg] };
      });
      setActiveTool('pan');
      setSelectedImageId(imgId);
      setSelectedShapeId(null);
      setSelectedTextId(null);
      setSelectedStickyNoteId(null);
    },
    [
      activeNotebookId,
      activePageIdRef,
      lastHoverPointRef,
      mutateActivePage,
      notebooksRef,
      setActiveTool,
      setSelectedImageId,
      setSelectedShapeId,
      setSelectedStickyNoteId,
      setSelectedTextId,
    ]
  );

  const handleInsertBuiltInStamp = useCallback(
    async (stamp: BuiltInStamp) => {
      try {
        const rendered = await renderBuiltInStampToPng(stamp);
        placePngGraphicOnActivePage(
          rendered.dataUrl,
          stamp.width,
          stamp.height,
          rendered.naturalWidth,
          rendered.naturalHeight,
          'stamp',
          210
        );
      } catch (err) {
        setImportNotice(err instanceof Error ? err.message : 'Unable to place stamp.');
      }
    },
    [placePngGraphicOnActivePage, setImportNotice]
  );

  const handleInsertCustomSticker = useCallback(
    (sticker: CustomSticker) => {
      placePngGraphicOnActivePage(
        sticker.dataUrl,
        sticker.width,
        sticker.height,
        sticker.naturalWidth,
        sticker.naturalHeight,
        'sticker',
        220
      );
    },
    [placePngGraphicOnActivePage]
  );

  const handleSaveLassoAsSticker = useCallback(async () => {
    const nb = notebooksRef.current.find((n) => n.id === activeNotebookId);
    if (!selection || !nb) return;
    const page = nb.pages.find((p) => p.id === selection.pageId);
    if (!page) return;
    try {
      const nextIndex = customStickers.length + 1;
      const sticker = await captureLassoStickerPng(page, selection, `Sticker ${nextIndex}`);
      setCustomStickers((prev) => {
        const updated = addCustomSticker(prev, sticker);
        setMeta('customStickers', updated).catch(() => {});
        return updated;
      });
      setClipboardNotice({
        message: 'Saved to My Stickers',
        detail: `${sticker.width} × ${sticker.height} px · Transparent PNG`,
        previewDataUrl: sticker.dataUrl,
      });
    } catch (err) {
      setImportNotice(err instanceof Error ? err.message : 'Unable to save Lasso sticker.');
    }
  }, [activeNotebookId, customStickers.length, notebooksRef, selection, setClipboardNotice, setImportNotice]);

  const handleDeleteCustomSticker = useCallback((id: string) => {
    setCustomStickers((prev) => {
      const updated = deleteCustomSticker(prev, id);
      setMeta('customStickers', updated).catch(() => {});
      return updated;
    });
  }, []);

  const handleToggleSplitScreen = useCallback(() => {
    setSplitScreenOpen((prev) => {
      const next = !prev;
      if (next) {
        setSpreadView(false);
        setMeta('spreadView', false).catch(() => {});
        const target = resolveDefaultReferenceTarget(
          notebooksRef.current,
          openTabIds,
          activeNotebookId,
          activePageIdRef.current
        );
        setSplitRefNotebookId(target.notebookId);
        setSplitRefPageId(target.pageId);
      }
      return next;
    });
  }, [activeNotebookId, activePageIdRef, notebooksRef, openTabIds, setSpreadView]);

  const handleSelectSplitRefNotebook = useCallback(
    (notebookId: string) => {
      const nb = notebooksRef.current.find(
        (n) => n.id === notebookId && !isNotebookTrashed(n)
      );
      if (!nb) return;
      setSplitRefNotebookId(nb.id);
      setSplitRefPageId(nb.pages[0]?.id ?? '');
    },
    [notebooksRef]
  );

  const handleClipReferenceToActiveNotes = useCallback(
    async (refPage: NotePage, cropRect: SnapshotCropRect) => {
      try {
        const result = await captureAnnotatedPageSnapshot({
          page: refPage,
          cropRect,
          desiredDensity: 2,
          renderPdfBackground: renderPdfPageToCanvas,
        });
        placePngGraphicOnActivePage(
          result.dataUrl,
          result.logicalWidth,
          result.logicalHeight,
          result.width,
          result.height,
          'ref-clip',
          420
        );
        if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
          navigator.clipboard
            .write([new ClipboardItem({ 'image/png': result.blob })])
            .catch(() => {});
        }
        setClipboardNotice({
          message: 'Clipped region added to notes',
          detail: `${result.logicalWidth} × ${result.logicalHeight} px`,
          previewDataUrl: result.dataUrl,
        });
      } catch (err) {
        setImportNotice(err instanceof Error ? err.message : 'Unable to clip region.');
      }
    },
    [placePngGraphicOnActivePage, setClipboardNotice, setImportNotice]
  );

  const handleSplitDividerPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    splitDraggingRef.current = true;
  }, []);

  const handleSplitDividerPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitDraggingRef.current) return;
    const container = splitContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;
    const nextRatio = clampSplitRatio((e.clientX - rect.left) / rect.width);
    setSplitRatio(nextRatio);
  }, []);

  const handleSplitDividerPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitDraggingRef.current) return;
    splitDraggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setMeta('splitRatio', splitRatioRef.current).catch(() => {});
  }, []);

  const resolvedSplitTarget = splitScreenOpen
    ? resolveSplitTargetNotebookAndPage(
        activeNotebooksList,
        splitRefNotebookId,
        splitRefPageId,
        activeNotebookId,
        activePageId
      )
    : null;

  const handleSwapSplitWithActive = useCallback(() => {
    if (!resolvedSplitTarget?.notebook) return;
    const prevActiveNbId = activeNotebookId;
    const prevActivePageId = activePageId;
    const nextActiveNbId = resolvedSplitTarget.notebook.id;
    const nextActivePageId = resolvedSplitTarget.page?.id;
    setSplitRefNotebookId(prevActiveNbId);
    setSplitRefPageId(prevActivePageId);
    handleSwitchToNotebook(nextActiveNbId, nextActivePageId);
  }, [activeNotebookId, activePageId, handleSwitchToNotebook, resolvedSplitTarget]);

  return {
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
  };
}
