import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InkCycleHudState } from '../components/StudioNotices';
import {
  EraserMode,
  PenToolKind,
  SelectionState,
  ShapeKind,
  ToolKind,
} from '../types/notebook';
import {
  DEFAULT_PEN_PRESETS,
  InkToolKind,
  PenPreset,
  PenQuickInks,
  PenQuickInkState,
  QuickInkSlotIndex,
  ToolInkMap,
  createDefaultPenQuickInkState,
  createDefaultToolInks,
  cyclePenQuickInk,
  findMatchingPresetIndex,
  isInkToolKind,
  isPenTool,
  normalizePenPresets,
  normalizePenQuickInkState,
  normalizeToolInks,
  selectPenQuickInkSlot,
  setPenQuickInkSlotColor,
  updatePenPresetSlot,
  updateToolInk,
} from '../utils/penPresets';
import { setMeta } from '../utils/storage';

interface UsePenToolSettingsOptions {
  setSelection: React.Dispatch<React.SetStateAction<SelectionState | null>>;
  setSelectedImageId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedShapeId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedTextId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedStickyNoteId: React.Dispatch<React.SetStateAction<string | null>>;
  setEditingTextId: React.Dispatch<React.SetStateAction<string | null>>;
  onClearPdfTextSelection?: () => void;
}

export function usePenToolSettings({
  setSelection,
  setSelectedImageId,
  setSelectedShapeId,
  setSelectedTextId,
  setSelectedStickyNoteId,
  setEditingTextId,
  onClearPdfTextSelection,
}: UsePenToolSettingsOptions) {
  const [activeTool, setActiveTool] = useState<ToolKind>('fountain');
  const [activeShapeKind, setActiveShapeKind] = useState<ShapeKind>('rectangle');
  const [toolInks, setToolInks] = useState<ToolInkMap>(() => createDefaultToolInks());
  const [penQuickInks, setPenQuickInks] = useState<PenQuickInkState>(() =>
    createDefaultPenQuickInkState()
  );
  const penQuickInksRef = useRef<PenQuickInkState>(penQuickInks);
  penQuickInksRef.current = penQuickInks;

  const [penPresets, setPenPresets] = useState<PenPreset[]>(() => DEFAULT_PEN_PRESETS);
  const [shapeSnapEnabled, setShapeSnapEnabled] = useState<boolean>(true);
  const [eraserMode, setEraserMode] = useState<EraserMode>('stroke');
  const [eraserSizePx, setEraserSizePx] = useState<number>(16);
  const [eraserHighlighterOnly, setEraserHighlighterOnly] = useState<boolean>(false);

  const [inkCycleHud, setInkCycleHud] = useState<InkCycleHudState | null>(null);
  const inkHudTimerRef = useRef<number | null>(null);

  const lastInkToolRef = useRef<InkToolKind>('fountain');
  const lastPenToolRef = useRef<PenToolKind>('fountain');

  useEffect(() => {
    if (isInkToolKind(activeTool)) {
      lastInkToolRef.current = activeTool;
    }
    if (isPenTool(activeTool)) {
      lastPenToolRef.current = activeTool;
    }
  }, [activeTool]);

  useEffect(() => {
    return () => {
      if (inkHudTimerRef.current !== null) {
        window.clearTimeout(inkHudTimerRef.current);
      }
    };
  }, []);

  const activeInkTool: InkToolKind = isInkToolKind(activeTool)
    ? activeTool
    : lastInkToolRef.current;
  const activeInk = toolInks[activeInkTool];
  const penColor = activeInk.color;
  const penWidthMm = activeInk.widthMm;
  const penOpacity = activeInk.opacity;

  const hydratePenSettings = useCallback(
    (saved: {
      penPresets?: PenPreset[];
      toolInks?: ToolInkMap;
      penQuickInks?: PenQuickInkState;
    }) => {
      if (saved.penPresets) {
        setPenPresets(normalizePenPresets(saved.penPresets));
      }
      const hydratedToolInks = saved.toolInks
        ? normalizeToolInks(saved.toolInks)
        : createDefaultToolInks();
      if (saved.toolInks) {
        setToolInks(hydratedToolInks);
      }
      if (saved.penQuickInks || saved.toolInks) {
        const normalizedQuick = normalizePenQuickInkState(
          saved.penQuickInks,
          hydratedToolInks
        );
        penQuickInksRef.current = normalizedQuick;
        setPenQuickInks(normalizedQuick);
      }
    },
    []
  );

  const showInkCycleHud = useCallback(
    (
      pen: PenToolKind,
      slotIndex: QuickInkSlotIndex,
      color: string,
      slots: PenQuickInks
    ) => {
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

  const handleSelectTool = useCallback(
    (tool: ToolKind) => {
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
        onClearPdfTextSelection?.();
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
    },
    [
      onClearPdfTextSelection,
      setEditingTextId,
      setSelectedImageId,
      setSelectedShapeId,
      setSelectedStickyNoteId,
      setSelectedTextId,
      setSelection,
    ]
  );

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
        const nextQuick = setPenQuickInkSlotColor(
          currentQuick,
          targetTool,
          activeSlot,
          color
        );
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
      const res = selectPenQuickInkSlot(
        penQuickInksRef.current,
        targetPen,
        slotIndex
      );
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
        const synced = selectPenQuickInkSlot(
          currentQuick,
          preset.tool,
          matchedSlot
        ).state;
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
    [
      penPresets,
      setEditingTextId,
      setSelectedImageId,
      setSelectedShapeId,
      setSelectedTextId,
      setSelection,
    ]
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

  const handleToggleShapeSnap = useCallback(
    () => setShapeSnapEnabled((s) => !s),
    []
  );
  const handleToggleEraserHighlighterOnly = useCallback(
    () => setEraserHighlighterOnly((h) => !h),
    []
  );

  return {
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
  };
}
