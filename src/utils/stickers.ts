import {
  clamp,
  drawStrokeOnCanvas,
  getStrokeBounds,
} from '../engine/inkEngine';
import { NotePage, SelectionState } from '../types/notebook';
import { computeSnapshotOutputSize, drawPlacedImages } from './snapshotCapture';

export type StickerCategory = 'all' | 'custom' | 'study' | 'planner' | 'diagrams';

export interface BuiltInStamp {
  id: string;
  label: string;
  category: 'study' | 'planner' | 'diagrams';
  width: number;
  height: number;
  svg: string;
}

export interface CustomSticker {
  id: string;
  label: string;
  dataUrl: string;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
  createdAt: number;
}

export const MAX_CUSTOM_STICKERS = 48;

export const BUILT_IN_STAMPS: BuiltInStamp[] = [
  // Study Stamps
  {
    id: 'stamp-important',
    label: 'Important',
    category: 'study',
    width: 180,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="64" viewBox="0 0 180 64"><rect x="3" y="3" width="174" height="58" rx="12" fill="#fef2f2" stroke="#dc2626" stroke-width="2.5"/><circle cx="28" cy="32" r="12" fill="#dc2626"/><text x="28" y="37" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="800" fill="#ffffff">!</text><text x="104" y="37" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="800" letter-spacing="1.4" fill="#b91c1c">IMPORTANT</text></svg>`,
  },
  {
    id: 'stamp-exam',
    label: 'Exam Focus',
    category: 'study',
    width: 180,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="64" viewBox="0 0 180 64"><rect x="3" y="3" width="174" height="58" rx="12" fill="#fffbeb" stroke="#d97706" stroke-width="2.5"/><path d="M27 17l3.2 6.5 7.2 1-5.2 5.1 1.2 7.2L27 33.4 20.6 36.8l1.2-7.2-5.2-5.1 7.2-1z" fill="#d97706"/><text x="106" y="37" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="800" letter-spacing="1.2" fill="#b45309">EXAM FOCUS</text></svg>`,
  },
  {
    id: 'stamp-key-concept',
    label: 'Key Concept',
    category: 'study',
    width: 190,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="64" viewBox="0 0 190 64"><rect x="3" y="3" width="184" height="58" rx="12" fill="#eef2ff" stroke="#4f46e5" stroke-width="2.5"/><rect x="14" y="16" width="10" height="32" rx="4" fill="#4f46e5"/><text x="108" y="37" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="800" letter-spacing="1" fill="#3730a3">KEY CONCEPT</text></svg>`,
  },
  {
    id: 'stamp-formula',
    label: 'Formula',
    category: 'study',
    width: 170,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="170" height="64" viewBox="0 0 170 64"><rect x="3" y="3" width="164" height="58" rx="12" fill="#ecfeff" stroke="#0891b2" stroke-width="2.5"/><text x="28" y="39" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-style="italic" font-weight="700" fill="#0e7490">fx</text><line x1="48" y1="16" x2="48" y2="48" stroke="#67e8f9" stroke-width="2"/><text x="108" y="37" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="800" letter-spacing="1.2" fill="#0e7490">FORMULA</text></svg>`,
  },
  {
    id: 'stamp-qa',
    label: 'Q & A Card',
    category: 'study',
    width: 210,
    height: 110,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="110" viewBox="0 0 210 110"><rect x="3" y="3" width="204" height="104" rx="12" fill="#f8fafc" stroke="#334155" stroke-width="2"/><rect x="3" y="3" width="204" height="32" rx="12" fill="#334155"/><rect x="3" y="21" width="204" height="14" fill="#334155"/><text x="16" y="24" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="800" letter-spacing="1" fill="#ffffff">QUESTION</text><line x1="16" y1="58" x2="194" y2="58" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="4 4"/><line x1="16" y1="84" x2="194" y2="84" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="4 4"/></svg>`,
  },
  {
    id: 'stamp-revise',
    label: 'Revise Again',
    category: 'study',
    width: 180,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="64" viewBox="0 0 180 64"><rect x="3" y="3" width="174" height="58" rx="12" fill="#fdf4ff" stroke="#a21caf" stroke-width="2.5"/><path d="M21 32a9 9 0 0 1 15.2-6.5M39 32a9 9 0 0 1-15.2 6.5" fill="none" stroke="#a21caf" stroke-width="2.5" stroke-linecap="round"/><text x="108" y="37" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="800" letter-spacing="1.2" fill="#86198f">REVISE</text></svg>`,
  },

  // Planner Stamps
  {
    id: 'stamp-done',
    label: 'Done Check',
    category: 'planner',
    width: 160,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="64" viewBox="0 0 160 64"><rect x="3" y="3" width="154" height="58" rx="12" fill="#ecfdf5" stroke="#059669" stroke-width="2.5"/><circle cx="28" cy="32" r="12" fill="#059669"/><path d="M22.5 32.5l3.6 3.6 7.4-7.6" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><text x="95" y="37" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="800" letter-spacing="1.5" fill="#047857">DONE</text></svg>`,
  },
  {
    id: 'stamp-priority',
    label: 'Top Priority',
    category: 'planner',
    width: 180,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="64" viewBox="0 0 180 64"><rect x="3" y="3" width="174" height="58" rx="12" fill="#fff7ed" stroke="#ea580c" stroke-width="2.5"/><text x="27" y="38" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="900" fill="#ea580c">#1</text><line x1="44" y1="16" x2="44" y2="48" stroke="#fed7aa" stroke-width="2"/><text x="108" y="37" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="800" letter-spacing="1.1" fill="#c2410c">PRIORITY</text></svg>`,
  },
  {
    id: 'stamp-deadline',
    label: 'Deadline',
    category: 'planner',
    width: 180,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="64" viewBox="0 0 180 64"><rect x="3" y="3" width="174" height="58" rx="12" fill="#fff1f2" stroke="#e11d48" stroke-width="2.5"/><circle cx="28" cy="32" r="11" fill="none" stroke="#e11d48" stroke-width="2.4"/><path d="M28 26v6l4 3" fill="none" stroke="#e11d48" stroke-width="2.4" stroke-linecap="round"/><text x="106" y="37" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="800" letter-spacing="1.2" fill="#be123c">DEADLINE</text></svg>`,
  },
  {
    id: 'stamp-habit-week',
    label: '7-Day Tracker',
    category: 'planner',
    width: 240,
    height: 76,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="76" viewBox="0 0 240 76"><rect x="3" y="3" width="234" height="70" rx="12" fill="#f8fafc" stroke="#475569" stroke-width="2"/><text x="16" y="24" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="800" letter-spacing="1" fill="#334155">WEEKLY HABIT</text><g fill="#ffffff" stroke="#64748b" stroke-width="1.8"><rect x="16" y="34" width="24" height="24" rx="5"/><rect x="47" y="34" width="24" height="24" rx="5"/><rect x="78" y="34" width="24" height="24" rx="5"/><rect x="109" y="34" width="24" height="24" rx="5"/><rect x="140" y="34" width="24" height="24" rx="5"/><rect x="171" y="34" width="24" height="24" rx="5"/><rect x="202" y="34" width="24" height="24" rx="5"/></g></svg>`,
  },
  {
    id: 'stamp-checklist',
    label: 'Mini Checklist',
    category: 'planner',
    width: 210,
    height: 112,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="112" viewBox="0 0 210 112"><rect x="3" y="3" width="204" height="106" rx="12" fill="#fffef7" stroke="#0f766e" stroke-width="2"/><text x="16" y="25" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="800" letter-spacing="1" fill="#0f766e">ACTION ITEMS</text><rect x="16" y="38" width="14" height="14" rx="3" fill="none" stroke="#0f766e" stroke-width="1.8"/><line x1="38" y1="49" x2="190" y2="49" stroke="#cbd5e1" stroke-width="1.5"/><rect x="16" y="62" width="14" height="14" rx="3" fill="none" stroke="#0f766e" stroke-width="1.8"/><line x1="38" y1="73" x2="190" y2="73" stroke="#cbd5e1" stroke-width="1.5"/><rect x="16" y="86" width="14" height="14" rx="3" fill="none" stroke="#0f766e" stroke-width="1.8"/><line x1="38" y1="97" x2="190" y2="97" stroke="#cbd5e1" stroke-width="1.5"/></svg>`,
  },

  // Diagram & Wireframe Stamps
  {
    id: 'stamp-callout',
    label: 'Callout Bubble',
    category: 'diagrams',
    width: 200,
    height: 100,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><path d="M16 6h168a10 10 0 0 1 10 10v52a10 10 0 0 1-10 10H64l-22 16 4-16H16A10 10 0 0 1 6 68V16A10 10 0 0 1 16 6z" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5"/><text x="20" y="32" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="800" letter-spacing="1" fill="#1d4ed8">NOTE / CALLOUT</text><line x1="20" y1="52" x2="176" y2="52" stroke="#bfdbfe" stroke-width="1.8"/></svg>`,
  },
  {
    id: 'stamp-flow-step',
    label: 'Process Flow',
    category: 'diagrams',
    width: 240,
    height: 74,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="74" viewBox="0 0 240 74"><rect x="6" y="14" width="62" height="46" rx="8" fill="#f0fdf4" stroke="#16a34a" stroke-width="2"/><path d="M72 37h14m-4-5l5 5-5 5" fill="none" stroke="#16a34a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><rect x="89" y="14" width="62" height="46" rx="8" fill="#eff6ff" stroke="#2563eb" stroke-width="2"/><path d="M155 37h14m-4-5l5 5-5 5" fill="none" stroke="#2563eb" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><rect x="172" y="14" width="62" height="46" rx="8" fill="#faf5ff" stroke="#9333ea" stroke-width="2"/></svg>`,
  },
  {
    id: 'stamp-vs-table',
    label: 'Compare 2-Col',
    category: 'diagrams',
    width: 220,
    height: 120,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="120" viewBox="0 0 220 120"><rect x="4" y="4" width="212" height="112" rx="10" fill="#ffffff" stroke="#334155" stroke-width="2"/><line x1="110" y1="4" x2="110" y2="116" stroke="#334155" stroke-width="2"/><line x1="4" y1="34" x2="216" y2="34" stroke="#334155" stroke-width="2"/><text x="57" y="23" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="800" fill="#1e293b">PROS / A</text><text x="163" y="23" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="800" fill="#1e293b">CONS / B</text><line x1="16" y1="60" x2="98" y2="60" stroke="#cbd5e1" stroke-width="1.5"/><line x1="122" y1="60" x2="204" y2="60" stroke="#cbd5e1" stroke-width="1.5"/><line x1="16" y1="86" x2="98" y2="86" stroke="#cbd5e1" stroke-width="1.5"/><line x1="122" y1="86" x2="204" y2="86" stroke="#cbd5e1" stroke-width="1.5"/></svg>`,
  },
  {
    id: 'stamp-timeline',
    label: 'Timeline',
    category: 'diagrams',
    width: 240,
    height: 70,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="70" viewBox="0 0 240 70"><line x1="20" y1="35" x2="220" y2="35" stroke="#475569" stroke-width="2.5" stroke-linecap="round"/><circle cx="38" cy="35" r="8" fill="#0284c7" stroke="#ffffff" stroke-width="2"/><circle cx="120" cy="35" r="8" fill="#0284c7" stroke="#ffffff" stroke-width="2"/><circle cx="202" cy="35" r="8" fill="#0284c7" stroke="#ffffff" stroke-width="2"/><text x="38" y="18" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="700" fill="#334155">STEP 1</text><text x="120" y="18" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="700" fill="#334155">STEP 2</text><text x="202" y="18" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="700" fill="#334155">STEP 3</text></svg>`,
  },
];

export function normalizeCustomStickers(raw: unknown): CustomSticker[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CustomSticker[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<CustomSticker>;
    if (
      typeof rec.id !== 'string' ||
      !rec.id.trim() ||
      typeof rec.dataUrl !== 'string' ||
      !rec.dataUrl.startsWith('data:image/') ||
      seen.has(rec.id)
    ) {
      continue;
    }
    seen.add(rec.id);
    const width =
      typeof rec.width === 'number' && Number.isFinite(rec.width) && rec.width > 4
        ? Math.round(rec.width)
        : 140;
    const height =
      typeof rec.height === 'number' && Number.isFinite(rec.height) && rec.height > 4
        ? Math.round(rec.height)
        : 100;
    const naturalWidth =
      typeof rec.naturalWidth === 'number' &&
      Number.isFinite(rec.naturalWidth) &&
      rec.naturalWidth > 4
        ? Math.round(rec.naturalWidth)
        : width * 2;
    const naturalHeight =
      typeof rec.naturalHeight === 'number' &&
      Number.isFinite(rec.naturalHeight) &&
      rec.naturalHeight > 4
        ? Math.round(rec.naturalHeight)
        : height * 2;
    out.push({
      id: rec.id,
      label:
        typeof rec.label === 'string' && rec.label.trim()
          ? rec.label.trim().slice(0, 40)
          : 'Saved Sticker',
      dataUrl: rec.dataUrl,
      width,
      height,
      naturalWidth,
      naturalHeight,
      createdAt:
        typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt)
          ? rec.createdAt
          : Date.now(),
    });
    if (out.length >= MAX_CUSTOM_STICKERS) break;
  }
  return out;
}

export function addCustomSticker(
  list: CustomSticker[],
  sticker: CustomSticker
): CustomSticker[] {
  const deduped = list.filter((s) => s.id !== sticker.id);
  return [sticker, ...deduped].slice(0, MAX_CUSTOM_STICKERS);
}

export function deleteCustomSticker(list: CustomSticker[], id: string): CustomSticker[] {
  return list.filter((s) => s.id !== id);
}

export function filterBuiltInStamps(
  stamps: BuiltInStamp[],
  category: StickerCategory,
  query: string
): BuiltInStamp[] {
  if (category === 'custom') return [];
  const q = query.trim().toLowerCase();
  return stamps.filter((stamp) => {
    if (category !== 'all' && stamp.category !== category) return false;
    if (!q) return true;
    return (
      stamp.label.toLowerCase().includes(q) ||
      stamp.category.toLowerCase().includes(q)
    );
  });
}

export function filterCustomStickers(
  stickers: CustomSticker[],
  category: StickerCategory,
  query: string
): CustomSticker[] {
  if (category !== 'all' && category !== 'custom') return [];
  const q = query.trim().toLowerCase();
  if (!q) return stickers;
  return stickers.filter((s) => s.label.toLowerCase().includes(q));
}

export function computeStickerPlacement(
  pageWidth: number,
  pageHeight: number,
  logicalWidth: number,
  logicalHeight: number,
  targetPoint?: { x: number; y: number } | null,
  maxDisplayDim = 210
): { x: number; y: number; width: number; height: number } {
  const safeW = Math.max(24, logicalWidth);
  const safeH = Math.max(24, logicalHeight);
  const maxDim = Math.max(safeW, safeH);
  const scale = maxDim > maxDisplayDim ? maxDisplayDim / maxDim : 1;
  const width = Math.max(28, Math.round(safeW * scale));
  const height = Math.max(28, Math.round(safeH * scale));

  const maxX = Math.max(16, pageWidth - width - 16);
  const maxY = Math.max(16, pageHeight - height - 16);

  const rawX = targetPoint ? targetPoint.x - width * 0.5 : (pageWidth - width) * 0.5;
  const rawY = targetPoint ? targetPoint.y - height * 0.5 : pageHeight * 0.25;

  return {
    x: Math.round(clamp(rawX, 16, maxX)),
    y: Math.round(clamp(rawY, 16, maxY)),
    width,
    height,
  };
}

export function computeLassoStickerBounds(
  page: NotePage,
  selection: SelectionState,
  paddingPx = 10
): { x: number; y: number; width: number; height: number } | null {
  const strokeIds = new Set(selection.strokeIds);
  const imageIds = new Set(selection.imageIds);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of page.strokes) {
    if (!strokeIds.has(s.id)) continue;
    const b = getStrokeBounds(s);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  for (const im of page.images) {
    if (!imageIds.has(im.id)) continue;
    minX = Math.min(minX, im.x);
    minY = Math.min(minY, im.y);
    maxX = Math.max(maxX, im.x + im.width);
    maxY = Math.max(maxY, im.y + im.height);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    if (selection.bounds.width > 4 && selection.bounds.height > 4) {
      return {
        x: selection.bounds.x,
        y: selection.bounds.y,
        width: selection.bounds.width,
        height: selection.bounds.height,
      };
    }
    return null;
  }

  return {
    x: minX - paddingPx,
    y: minY - paddingPx,
    width: Math.max(24, maxX - minX + paddingPx * 2),
    height: Math.max(24, maxY - minY + paddingPx * 2),
  };
}

export function buildSvgPreviewDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const stampPngCache = new Map<
  string,
  Promise<{ dataUrl: string; naturalWidth: number; naturalHeight: number }>
>();

/**
 * Rasterizes a built-in vector stamp SVG to a transparent 2x PNG data URL so
 * placed stamps work uniformly with both Canvas2D snapshots and vector PDF export.
 */
export function renderBuiltInStampToPng(
  stamp: BuiltInStamp
): Promise<{ dataUrl: string; naturalWidth: number; naturalHeight: number }> {
  const existing = stampPngCache.get(stamp.id);
  if (existing) return existing;

  const task = new Promise<{
    dataUrl: string;
    naturalWidth: number;
    naturalHeight: number;
  }>((resolve, reject) => {
    const scale = 2;
    const targetW = Math.max(32, Math.round(stamp.width * scale));
    const targetH = Math.max(32, Math.round(stamp.height * scale));
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to create offscreen canvas for stamp.'));
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          naturalWidth: targetW,
          naturalHeight: targetH,
        });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error(`Failed to load stamp "${stamp.label}".`));
    img.src = buildSvgPreviewDataUrl(stamp.svg);
  });

  stampPngCache.set(stamp.id, task);
  return task;
}

/**
 * Captures ONLY the Lasso-selected strokes and images onto a transparent 2x PNG
 * (no paper template background) so saved stickers float seamlessly on any theme.
 */
export async function captureLassoStickerPng(
  page: NotePage,
  selection: SelectionState,
  label = 'Custom Sticker'
): Promise<CustomSticker> {
  const bounds = computeLassoStickerBounds(page, selection, 10);
  if (!bounds) {
    throw new Error('Select handwriting or sketches before saving a sticker.');
  }

  const { width: outW, height: outH, scale } = computeSnapshotOutputSize(
    bounds,
    2,
    1200
  );
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to create sticker canvas.');
  }
  ctx.clearRect(0, 0, outW, outH);

  const strokeSet = new Set(selection.strokeIds);
  const imageSet = new Set(selection.imageIds);
  const selectedImages = page.images.filter((im) => imageSet.has(im.id));
  const selectedStrokes = page.strokes.filter((s) => strokeSet.has(s.id));

  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, -bounds.x * scale, -bounds.y * scale);
  if (selectedImages.length > 0) {
    await drawPlacedImages(ctx, selectedImages);
  }
  const highlighters = selectedStrokes.filter((s) => s.tool === 'highlighter');
  const inkStrokes = selectedStrokes.filter((s) => s.tool !== 'highlighter');
  for (const s of highlighters) {
    drawStrokeOnCanvas(ctx, s, false);
  }
  for (const s of inkStrokes) {
    drawStrokeOnCanvas(ctx, s, false);
  }
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/png');
  return {
    id: `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    dataUrl,
    width: Math.max(24, Math.round(bounds.width)),
    height: Math.max(24, Math.round(bounds.height)),
    naturalWidth: outW,
    naturalHeight: outH,
    createdAt: Date.now(),
  };
}
