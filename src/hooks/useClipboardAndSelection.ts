import { useCallback, useEffect, useRef, useState } from 'react';
import { ContextMenuState } from '../components/CanvasContextMenu';
import { ClipboardNoticeState } from '../components/StudioNotices';
import { clamp } from '../engine/inkEngine';
import {
  Notebook,
  PageImage,
  PageText,
  SelectionState,
  ToolKind,
} from '../types/notebook';
import {
  LassoClipboardPayload,
  buildLassoClipboardPayload,
  materializePastedLasso,
} from '../utils/lassoClipboard';
import { isDarkPageTheme } from '../utils/pageColor';
import { renderPdfPageToCanvas } from '../utils/pdfService';
import { normalizeSelectedPdfText } from '../utils/pdfTextSelection';
import {
  SnapshotCropRect,
  captureAnnotatedPageSnapshot,
} from '../utils/snapshotCapture';

export type InternalClipboardEntry =
  | { type: 'text'; text: PageText; blurCountAtCopy: number; adaptThemeColor?: boolean }
  | { type: 'image'; image: PageImage; blurCountAtCopy: number }
  | { type: 'selection'; payload: LassoClipboardPayload; blurCountAtCopy: number };

interface UseClipboardAndSelectionOptions {
  activeNotebook: Notebook | undefined;
  activeNotebookRef: React.MutableRefObject<Notebook | undefined>;
  activePageId: string;
  activePageIdRef: React.MutableRefObject<string>;
  activeTool: ToolKind;
  selection: SelectionState | null;
  lastHoverPointRef: React.MutableRefObject<{ pageId: string; x: number; y: number } | null>;
  mutateActiveNotebook: (updater: (nb: Notebook) => Notebook, pushUndo?: boolean) => void;
  setActiveTool: React.Dispatch<React.SetStateAction<ToolKind>>;
  setSelection: React.Dispatch<React.SetStateAction<SelectionState | null>>;
  setSelectedImageId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedShapeId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedTextId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedStickyNoteId: React.Dispatch<React.SetStateAction<string | null>>;
  setEditingTextId: React.Dispatch<React.SetStateAction<string | null>>;
  setQuickPasteTarget: React.Dispatch<
    React.SetStateAction<{ pageId: string; x: number; y: number } | null>
  >;
  setClipboardNotice: React.Dispatch<React.SetStateAction<ClipboardNoticeState | null>>;
  setImportNotice: React.Dispatch<React.SetStateAction<string | null>>;
}

export function useClipboardAndSelection({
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
}: UseClipboardAndSelectionOptions) {
  const internalClipboardRef = useRef<InternalClipboardEntry | null>(null);
  const [hasSelectionClipboard, setHasSelectionClipboard] = useState(false);
  const [selectedPdfText, setSelectedPdfText] = useState<string>('');
  const selectedPdfTextRef = useRef<string>('');
  const blurCountRef = useRef(0);

  useEffect(() => {
    const onBlur = () => {
      blurCountRef.current += 1;
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  const clearPdfTextSelection = useCallback(() => {
    selectedPdfTextRef.current = '';
    setSelectedPdfText('');
    window.getSelection()?.removeAllRanges();
  }, []);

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
              const x =
                dropX !== undefined
                  ? clamp(dropX - width * 0.5, 16, p.width - width - 16)
                  : (p.width - width) * 0.5;
              const y =
                dropY !== undefined
                  ? clamp(dropY - height * 0.5, 16, p.height - height - 16)
                  : 140;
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
    [mutateActiveNotebook, setActiveTool, setSelectedImageId, setSelectedShapeId, setSelectedTextId]
  );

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
          const defaultWidth = clamp(
            Math.max(240, Math.min(440, content.length * 8.5 + 44)),
            220,
            440
          );
          const width = options?.width ?? defaultWidth;
          const x =
            dropX !== undefined
              ? clamp(
                  dropX - (options?.startEdit ? 16 : Math.min(width * 0.25, 100)),
                  20,
                  p.width - width - 20
                )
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
    [mutateActiveNotebook, setEditingTextId, setSelectedImageId, setSelectedShapeId, setSelectedTextId, setSelection]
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
      setSelectedStickyNoteId(null);
    },
    [
      mutateActiveNotebook,
      setActiveTool,
      setSelectedImageId,
      setSelectedShapeId,
      setSelectedStickyNoteId,
      setSelectedTextId,
    ]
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
      // Internal clipboard still works across Lekhan tabs
    }

    setClipboardNotice({
      message: 'Copied PDF text to clipboard',
      detail: `${normalized.length} chars · Ctrl+V to paste`,
    });
  }, [setClipboardNotice]);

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
            // Internal clipboard still enables Ctrl+V paste
          }
        }

        setClipboardNotice({
          message: cropRect ? 'Snapshot copied to clipboard' : 'Full page snapshot copied',
          detail: `${result.logicalWidth} × ${result.logicalHeight} px · Ctrl+V to paste`,
          previewDataUrl: result.dataUrl,
        });
      } catch (err) {
        setImportNotice(
          err instanceof Error ? err.message : 'Unable to capture snapshot.'
        );
      }
    },
    [activeNotebookRef, setClipboardNotice, setImportNotice]
  );

  const handleCaptureFullPageSnapshot = useCallback(() => {
    const nb = activeNotebookRef.current;
    const pid = activePageIdRef.current || nb?.pages[0]?.id;
    if (pid) {
      void handleCaptureSnapshot(pid);
    }
  }, [activeNotebookRef, activePageIdRef, handleCaptureSnapshot]);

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
  }, [copySelectionToClipboard, selection, mutateActiveNotebook, setSelection]);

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
    [
      activeNotebook,
      mutateActiveNotebook,
      setActiveTool,
      setEditingTextId,
      setSelectedImageId,
      setSelectedShapeId,
      setSelectedTextId,
      setSelection,
    ]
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
      clip: InternalClipboardEntry,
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
        // Fallback below
      }

      if (!handled) {
        try {
          const txt = (await navigator.clipboard?.readText?.())?.trim();
          if (txt) {
            insertTextToPage(pageId, txt, pageX, pageY, { cardStyle: 'tinted' });
            handled = true;
          }
        } catch {
          // Ignore permission error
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
    [insertImageFileToPage, insertTextToPage, pasteInternalClipboardEntry, setQuickPasteTarget]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isEditingText || !activeNotebook) return;

      const targetPageId = activePageId || activeNotebook.pages[0]?.id;
      if (!targetPageId) return;
      const hoverPt =
        lastHoverPointRef.current?.pageId === targetPageId
          ? lastHoverPointRef.current
          : undefined;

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
        insertTextToPage(targetPageId, plainText, hoverPt?.x, hoverPt?.y, {
          cardStyle: 'tinted',
        });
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
    lastHoverPointRef,
    pasteInternalClipboardEntry,
  ]);

  return {
    internalClipboardRef,
    blurCountRef,
    hasSelectionClipboard,
    setHasSelectionClipboard,
    selectedPdfText,
    clearPdfTextSelection,
    insertImageFileToPage,
    insertTextToPage,
    pasteClonedImageToPage,
    copyTextToClipboard,
    copyImageToClipboard,
    handleCopySelectedPdfText,
    handleCaptureSnapshot,
    handleCaptureFullPageSnapshot,
    copySelectionToClipboard,
    cutSelectionToClipboard,
    handlePasteSelectionAtMenu,
    handlePasteFromContextMenu,
  };
}
