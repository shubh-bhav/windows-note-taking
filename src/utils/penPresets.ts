import { clamp } from '../engine/inkEngine';
import { PenToolKind, ToolKind } from '../types/notebook';

export type InkToolKind = PenToolKind | 'shape';
export type QuickInkSlotIndex = 0 | 1 | 2;
export type PenQuickInks = [string, string, string];

export interface PenQuickInkState {
  slots: Record<PenToolKind, PenQuickInks>;
  activeSlot: Record<PenToolKind, QuickInkSlotIndex>;
}

export interface ToolInkSettings {
  color: string;
  widthMm: number;
  opacity: number;
}

export type ToolInkMap = Record<InkToolKind, ToolInkSettings>;

export interface PenPreset {
  id: string;
  label: string;
  tool: PenToolKind;
  color: string;
  widthMm: number;
  opacity: number;
}

export const DEFAULT_TOOL_INKS: ToolInkMap = {
  fountain: {
    color: '#22d3ee',
    widthMm: 1.0,
    opacity: 1.0,
  },
  ballpoint: {
    color: '#3b82f6',
    widthMm: 1.2,
    opacity: 1.0,
  },
  highlighter: {
    color: '#fde047',
    widthMm: 5.5,
    opacity: 0.4,
  },
  shape: {
    color: '#22d3ee',
    widthMm: 1.2,
    opacity: 1.0,
  },
};

export const DEFAULT_PEN_QUICK_INKS: Record<PenToolKind, PenQuickInks> = {
  fountain: ['#22d3ee', '#f43f5e', '#f8fafc'],
  ballpoint: ['#3b82f6', '#0f172a', '#4ade80'],
  highlighter: ['#fde047', '#4ade80', '#f43f5e'],
};

const KNOWN_COLOR_NAMES: Record<string, string> = {
  '#f8fafc': 'Pure White',
  '#fef3c7': 'Warm Cream',
  '#fde047': 'Vibrant Yellow',
  '#fb923c': 'Amber Gold',
  '#f43f5e': 'Crimson',
  '#22d3ee': 'Electric Cyan',
  '#3b82f6': 'Azure Blue',
  '#4ade80': 'Neon Green',
  '#a855f7': 'Violet',
  '#0f172a': 'Deep Ink',
};

export function getInkColorName(hex: string): string {
  const normalized = hex.trim().toLowerCase();
  return KNOWN_COLOR_NAMES[normalized] ?? hex.trim().toUpperCase();
}

export const DEFAULT_PEN_PRESETS: PenPreset[] = [
  {
    id: 'preset-1',
    label: 'Fine Note',
    tool: 'fountain',
    color: '#22d3ee',
    widthMm: 0.8,
    opacity: 1,
  },
  {
    id: 'preset-2',
    label: 'Ink Pen',
    tool: 'ballpoint',
    color: '#0f172a',
    widthMm: 1.2,
    opacity: 1,
  },
  {
    id: 'preset-3',
    label: 'Accent',
    tool: 'fountain',
    color: '#f43f5e',
    widthMm: 1.6,
    opacity: 1,
  },
  {
    id: 'preset-4',
    label: 'Highlight',
    tool: 'highlighter',
    color: '#fde047',
    widthMm: 5.5,
    opacity: 0.4,
  },
];

export function isPenTool(tool: unknown): tool is PenToolKind {
  return tool === 'fountain' || tool === 'ballpoint' || tool === 'highlighter';
}

export function isInkToolKind(tool: unknown): tool is InkToolKind {
  return isPenTool(tool) || tool === 'shape';
}

export function clampWidthForTool(tool: InkToolKind, widthMm: number): number {
  if (!Number.isFinite(widthMm)) return DEFAULT_TOOL_INKS[tool].widthMm;
  return tool === 'highlighter'
    ? Number(clamp(widthMm, 2.0, 10.0).toFixed(1))
    : Number(clamp(widthMm, 0.6, 5.0).toFixed(1));
}

export function clampOpacityForTool(opacity: number, tool: InkToolKind): number {
  if (!Number.isFinite(opacity)) return DEFAULT_TOOL_INKS[tool].opacity;
  const maxOp = tool === 'highlighter' ? 0.45 : 1.0;
  return Number(clamp(opacity, 0.15, maxOp).toFixed(2));
}

export function createDefaultToolInks(): ToolInkMap {
  return {
    fountain: { ...DEFAULT_TOOL_INKS.fountain },
    ballpoint: { ...DEFAULT_TOOL_INKS.ballpoint },
    highlighter: { ...DEFAULT_TOOL_INKS.highlighter },
    shape: { ...DEFAULT_TOOL_INKS.shape },
  };
}

export function createDefaultPenQuickInkState(): PenQuickInkState {
  return {
    slots: {
      fountain: [...DEFAULT_PEN_QUICK_INKS.fountain] as PenQuickInks,
      ballpoint: [...DEFAULT_PEN_QUICK_INKS.ballpoint] as PenQuickInks,
      highlighter: [...DEFAULT_PEN_QUICK_INKS.highlighter] as PenQuickInks,
    },
    activeSlot: {
      fountain: 0,
      ballpoint: 0,
      highlighter: 0,
    },
  };
}

export function normalizePenQuickInkState(
  raw: unknown,
  toolInks?: ToolInkMap
): PenQuickInkState {
  const result = createDefaultPenQuickInkState();
  const input = raw && typeof raw === 'object' ? (raw as Partial<PenQuickInkState>) : {};
  const rawSlots = input.slots && typeof input.slots === 'object' ? input.slots : undefined;
  const rawActive =
    input.activeSlot && typeof input.activeSlot === 'object' ? input.activeSlot : undefined;
  const pens: PenToolKind[] = ['fountain', 'ballpoint', 'highlighter'];

  for (const pen of pens) {
    const fallbackTuple = DEFAULT_PEN_QUICK_INKS[pen];
    const candidateTuple = rawSlots?.[pen];
    const tuple: PenQuickInks = [
      typeof candidateTuple?.[0] === 'string' && candidateTuple[0].trim().length > 0
        ? candidateTuple[0].trim()
        : fallbackTuple[0],
      typeof candidateTuple?.[1] === 'string' && candidateTuple[1].trim().length > 0
        ? candidateTuple[1].trim()
        : fallbackTuple[1],
      typeof candidateTuple?.[2] === 'string' && candidateTuple[2].trim().length > 0
        ? candidateTuple[2].trim()
        : fallbackTuple[2],
    ];

    const slotCandidate = rawActive?.[pen];
    let slotIdx: QuickInkSlotIndex =
      slotCandidate === 0 || slotCandidate === 1 || slotCandidate === 2 ? slotCandidate : 0;

    // Align active slot cleanly when hydrated alongside saved toolInks
    const inkColor = toolInks?.[pen]?.color;
    if (typeof inkColor === 'string' && inkColor.trim().length > 0) {
      const normalizedInk = inkColor.trim().toLowerCase();
      const matched = tuple.findIndex((c) => c.trim().toLowerCase() === normalizedInk);
      if (matched === 0 || matched === 1 || matched === 2) {
        slotIdx = matched;
      } else {
        tuple[slotIdx] = inkColor.trim();
      }
    }

    result.slots[pen] = tuple;
    result.activeSlot[pen] = slotIdx;
  }

  return result;
}

export function selectPenQuickInkSlot(
  state: PenQuickInkState,
  pen: PenToolKind,
  slotIndex: QuickInkSlotIndex
): { state: PenQuickInkState; slotIndex: QuickInkSlotIndex; color: string } {
  const penSlots = state.slots[pen] ?? DEFAULT_PEN_QUICK_INKS[pen];
  const color = penSlots[slotIndex] ?? penSlots[0];
  return {
    state: {
      slots: { ...state.slots },
      activeSlot: {
        ...state.activeSlot,
        [pen]: slotIndex,
      },
    },
    slotIndex,
    color,
  };
}

export function cyclePenQuickInk(
  state: PenQuickInkState,
  pen: PenToolKind
): { state: PenQuickInkState; slotIndex: QuickInkSlotIndex; color: string } {
  const currentSlot = state.activeSlot[pen] ?? 0;
  const nextSlot = (((currentSlot + 1) % 3) as QuickInkSlotIndex);
  return selectPenQuickInkSlot(state, pen, nextSlot);
}

export function setPenQuickInkSlotColor(
  state: PenQuickInkState,
  pen: PenToolKind,
  slotIndex: QuickInkSlotIndex,
  color: string
): PenQuickInkState {
  const trimmed = color.trim();
  if (!trimmed) return state;
  const currentTuple = state.slots[pen] ?? DEFAULT_PEN_QUICK_INKS[pen];
  const nextTuple: PenQuickInks = [currentTuple[0], currentTuple[1], currentTuple[2]];
  nextTuple[slotIndex] = trimmed;
  return {
    slots: {
      ...state.slots,
      [pen]: nextTuple,
    },
    activeSlot: {
      ...state.activeSlot,
      [pen]: slotIndex,
    },
  };
}

export function normalizeToolInks(raw: unknown): ToolInkMap {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result = createDefaultToolInks();
  const tools: InkToolKind[] = ['fountain', 'ballpoint', 'highlighter', 'shape'];
  for (const tool of tools) {
    const entry = input[tool];
    if (!entry || typeof entry !== 'object') continue;
    const candidate = entry as Partial<ToolInkSettings>;
    const fallback = DEFAULT_TOOL_INKS[tool];
    const color =
      typeof candidate.color === 'string' && candidate.color.trim().length > 0
        ? candidate.color.trim()
        : fallback.color;
    result[tool] = {
      color,
      widthMm: clampWidthForTool(tool, candidate.widthMm ?? fallback.widthMm),
      opacity: clampOpacityForTool(candidate.opacity ?? fallback.opacity, tool),
    };
  }
  return result;
}

export function updateToolInk(
  map: ToolInkMap,
  tool: InkToolKind,
  patch: Partial<ToolInkSettings>
): ToolInkMap {
  const current = map[tool] ?? DEFAULT_TOOL_INKS[tool];
  const color =
    typeof patch.color === 'string' && patch.color.trim().length > 0
      ? patch.color.trim()
      : current.color;
  const widthMm =
    patch.widthMm !== undefined ? clampWidthForTool(tool, patch.widthMm) : current.widthMm;
  const opacity =
    patch.opacity !== undefined ? clampOpacityForTool(patch.opacity, tool) : current.opacity;
  return {
    ...map,
    [tool]: { color, widthMm, opacity },
  };
}

export function normalizePenPresets(raw: unknown): PenPreset[] {
  const input = Array.isArray(raw) ? raw : [];
  return DEFAULT_PEN_PRESETS.map((fallback, idx) => {
    const item = input[idx];
    if (!item || typeof item !== 'object') {
      return { ...fallback };
    }
    const candidate = item as Partial<PenPreset>;
    const tool = isPenTool(candidate.tool) ? candidate.tool : fallback.tool;
    const color =
      typeof candidate.color === 'string' && candidate.color.trim().length > 0
        ? candidate.color.trim()
        : fallback.color;
    const label =
      typeof candidate.label === 'string' && candidate.label.trim().length > 0
        ? candidate.label.trim().slice(0, 24)
        : fallback.label;
    return {
      id: fallback.id,
      label,
      tool,
      color,
      widthMm: clampWidthForTool(tool, candidate.widthMm ?? fallback.widthMm),
      opacity: clampOpacityForTool(candidate.opacity ?? fallback.opacity, tool),
    };
  });
}

export function findMatchingPresetIndex(
  presets: PenPreset[],
  activeTool: ToolKind,
  color: string,
  widthMm: number,
  opacity: number
): number {
  if (!isPenTool(activeTool)) return -1;
  const targetColor = color.trim().toLowerCase();
  const effectiveOpacity = clampOpacityForTool(opacity, activeTool);

  return presets.findIndex((p) => {
    if (p.tool !== activeTool) return false;
    if (p.color.trim().toLowerCase() !== targetColor) return false;
    if (Math.abs(p.widthMm - widthMm) >= 0.08) return false;
    if (Math.abs(clampOpacityForTool(p.opacity, p.tool) - effectiveOpacity) >= 0.06) return false;
    return true;
  });
}

export function updatePenPresetSlot(
  presets: PenPreset[],
  slotIndex: number,
  current: { tool: PenToolKind; color: string; widthMm: number; opacity: number }
): PenPreset[] {
  if (slotIndex < 0 || slotIndex >= presets.length) return presets;
  const toolLabel =
    current.tool === 'highlighter'
      ? 'Highlight'
      : current.tool === 'ballpoint'
        ? 'Ballpoint'
        : 'Fountain';
  return presets.map((preset, idx) => {
    if (idx !== slotIndex) return preset;
    const widthMm = clampWidthForTool(current.tool, current.widthMm);
    return {
      ...preset,
      label: `${toolLabel} ${widthMm.toFixed(1)}mm`,
      tool: current.tool,
      color: current.color,
      widthMm,
      opacity: clampOpacityForTool(current.opacity, current.tool),
    };
  });
}
