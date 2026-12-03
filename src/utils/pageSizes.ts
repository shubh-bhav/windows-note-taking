export type PageSizeId =
  | 'letter'
  | 'a4'
  | 'a5'
  | 'legal'
  | 'a3'
  | 'widescreen'
  | 'square';

export type PageOrientation = 'portrait' | 'landscape';

export interface PageSizePreset {
  id: PageSizeId;
  label: string;
  shortLabel: string;
  /** Real-world or aspect descriptor shown quietly in dropdowns & readouts */
  dimensionHint: string;
  /** Portrait (narrow x tall) dimensions at 96 PPI */
  portraitWidth: number;
  portraitHeight: number;
  defaultOrientation: PageOrientation;
  /** True when width === height (e.g. Square) */
  isSquare?: boolean;
}

export const PAGE_SIZE_PRESETS: PageSizePreset[] = [
  {
    id: 'letter',
    label: 'US Letter',
    shortLabel: 'Letter',
    dimensionHint: '8.5 × 11 in',
    portraitWidth: 816,
    portraitHeight: 1056,
    defaultOrientation: 'portrait',
  },
  {
    id: 'a4',
    label: 'A4 Standard',
    shortLabel: 'A4',
    dimensionHint: '210 × 297 mm',
    portraitWidth: 794,
    portraitHeight: 1123,
    defaultOrientation: 'portrait',
  },
  {
    id: 'a5',
    label: 'A5 Compact',
    shortLabel: 'A5',
    dimensionHint: '148 × 210 mm',
    portraitWidth: 559,
    portraitHeight: 794,
    defaultOrientation: 'portrait',
  },
  {
    id: 'legal',
    label: 'US Legal',
    shortLabel: 'Legal',
    dimensionHint: '8.5 × 14 in',
    portraitWidth: 816,
    portraitHeight: 1344,
    defaultOrientation: 'portrait',
  },
  {
    id: 'a3',
    label: 'A3 Large',
    shortLabel: 'A3',
    dimensionHint: '297 × 420 mm',
    portraitWidth: 1123,
    portraitHeight: 1587,
    defaultOrientation: 'portrait',
  },
  {
    id: 'widescreen',
    label: '16:9 Slide',
    shortLabel: '16:9',
    dimensionHint: '12 × 6.75 in',
    portraitWidth: 648,
    portraitHeight: 1152,
    defaultOrientation: 'landscape',
  },
  {
    id: 'square',
    label: 'Square 1:1',
    shortLabel: 'Square',
    dimensionHint: '9.4 × 9.4 in',
    portraitWidth: 900,
    portraitHeight: 900,
    defaultOrientation: 'portrait',
    isSquare: true,
  },
];

export function getPresetById(presetId: PageSizeId): PageSizePreset {
  return PAGE_SIZE_PRESETS.find((p) => p.id === presetId) ?? PAGE_SIZE_PRESETS[0];
}

export function getDimensionsForPreset(
  presetId: PageSizeId,
  orientation?: PageOrientation
): { width: number; height: number } {
  const preset = getPresetById(presetId);
  const resolvedOrientation = preset.isSquare
    ? 'portrait'
    : orientation ?? preset.defaultOrientation;

  const shortSide = Math.min(preset.portraitWidth, preset.portraitHeight);
  const longSide = Math.max(preset.portraitWidth, preset.portraitHeight);

  if (resolvedOrientation === 'landscape') {
    return { width: longSide, height: shortSide };
  }
  return { width: shortSide, height: longSide };
}

export function detectPageSize(
  width: number,
  height: number
): {
  presetId: PageSizeId | 'custom';
  orientation: PageOrientation;
  preset?: PageSizePreset;
} {
  const orientation: PageOrientation = width > height ? 'landscape' : 'portrait';
  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);

  const matched = PAGE_SIZE_PRESETS.find((preset) => {
    const pShort = Math.min(preset.portraitWidth, preset.portraitHeight);
    const pLong = Math.max(preset.portraitWidth, preset.portraitHeight);
    return Math.abs(shortSide - pShort) <= 2 && Math.abs(longSide - pLong) <= 2;
  });

  if (matched) {
    return {
      presetId: matched.id,
      orientation,
      preset: matched,
    };
  }

  return {
    presetId: 'custom',
    orientation,
  };
}

export function formatPageSizeSummary(width: number, height: number): string {
  const w = Math.round(width);
  const h = Math.round(height);
  const detected = detectPageSize(w, h);
  if (detected.preset) {
    return `${w} × ${h} px · ${detected.preset.dimensionHint}`;
  }
  return `${w} × ${h} px`;
}

export function getCornellLayout(width: number, height: number): {
  headerY: number;
  cueX: number;
  summaryY: number;
  lineStep: number;
} {
  const headerY = Math.min(108, Math.max(64, Math.round(height * 0.14)));
  const cueX = Math.min(210, Math.max(130, Math.round(width * 0.28)));
  const summaryOffset = Math.min(150, Math.max(96, Math.round(height * 0.18)));
  return {
    headerY,
    cueX,
    summaryY: Math.max(headerY + 90, height - summaryOffset),
    lineStep: 30,
  };
}
