import { clamp } from '../engine/inkEngine';
import { PenToolKind, ToolKind } from '../types/notebook';

export interface PenPreset {
  id: string;
  label: string;
  tool: PenToolKind;
  color: string;
  widthMm: number;
  opacity: number;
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

function isPenTool(tool: unknown): tool is PenToolKind {
  return tool === 'fountain' || tool === 'ballpoint' || tool === 'highlighter';
}

function clampWidthForTool(tool: PenToolKind, widthMm: number): number {
  if (!Number.isFinite(widthMm)) return tool === 'highlighter' ? 5.5 : 1.0;
  return tool === 'highlighter'
    ? Number(clamp(widthMm, 2.0, 10.0).toFixed(1))
    : Number(clamp(widthMm, 0.6, 5.0).toFixed(1));
}

function clampOpacity(opacity: number, tool: PenToolKind): number {
  if (!Number.isFinite(opacity)) return tool === 'highlighter' ? 0.4 : 1.0;
  const maxOp = tool === 'highlighter' ? 0.45 : 1.0;
  return Number(clamp(opacity, 0.15, maxOp).toFixed(2));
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
      opacity: clampOpacity(candidate.opacity ?? fallback.opacity, tool),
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
  const effectiveOpacity = clampOpacity(opacity, activeTool);

  return presets.findIndex((p) => {
    if (p.tool !== activeTool) return false;
    if (p.color.trim().toLowerCase() !== targetColor) return false;
    if (Math.abs(p.widthMm - widthMm) >= 0.08) return false;
    if (Math.abs(clampOpacity(p.opacity, p.tool) - effectiveOpacity) >= 0.06) return false;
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
      opacity: clampOpacity(current.opacity, current.tool),
    };
  });
}
