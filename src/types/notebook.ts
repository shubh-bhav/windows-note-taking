export type PenToolKind = 'fountain' | 'ballpoint' | 'highlighter';
export type ToolKind = PenToolKind | 'eraser' | 'lasso' | 'pan' | 'shape' | 'textSelect' | 'snapshot';
export type EraserMode = 'stroke' | 'precision';
export type StrokeStyleKind = 'solid' | 'dashed' | 'dotted';
export type PageTemplate =
  | 'blank'
  | 'ruled'
  | 'grid'
  | 'dotted'
  | 'cornell'
  | 'planner'
  | 'weekly'
  | 'journal'
  | 'journal-planner'
  | 'diary'
  | 'mindfulness'
  | 'habit'
  | 'meeting'
  | 'engineering'
  | 'study';
export type PageTheme = 'pitch-black' | 'dark-slate' | 'warm-paper' | 'pure-white' | 'custom';
export type ShapeKind =
  | 'line'
  | 'arrow'
  | 'rectangle'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'star'
  | 'axes';
export type StickyNoteColor = 'amber' | 'coral' | 'sage' | 'sky' | 'lavender';
export type DockAnchor = 'bottom' | 'top' | 'left';
export type StudioThemeId =
  | 'amber-ember'
  | 'terracotta-clay'
  | 'bronze-patina'
  | 'olive-grove'
  | 'copper-forge'
  | 'espresso-roast';
export type NotebookCoverId =
  | 'midnight-indigo'
  | 'obsidian-linen'
  | 'warm-sand'
  | 'sage-cloth'
  | 'terracotta-clay'
  | 'cobalt-grid'
  | 'amber-folio'
  | 'plum-velvet';

export interface NotebookFolder {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  tiltX?: number;
  tiltY?: number;
  t?: number;
}

export interface Stroke {
  id: string;
  tool: PenToolKind;
  color: string;
  /** Stroke base width in millimeters (0.6mm to 10mm) */
  widthMm: number;
  /** Opacity from 0.05 to 1.0 */
  opacity: number;
  points: StrokePoint[];
  isShape?: boolean;
  shapeType?: ShapeKind;
  fillColor?: string;
  fillOpacity?: number;
  strokeStyle?: StrokeStyleKind;
  rotationDeg?: number;
  locked?: boolean;
  createdAt: number;
}

export interface ImageCrop {
  /** Normalized 0..1 coordinates within original image */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PageImage {
  id: string;
  dataUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
  rotation: number;
  aspectLocked: boolean;
  locked?: boolean;
  zIndex: number;
  crop?: ImageCrop;
}

export interface PageText {
  id: string;
  content: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  color: string;
  cardStyle?: 'none' | 'tinted';
  zIndex: number;
}

export interface StickyNote {
  id: string;
  content: string;
  color: StickyNoteColor;
  x: number;
  y: number;
  width: number;
  height: number;
  collapsed?: boolean;
  zIndex: number;
  createdAt: number;
}

export interface RulerState {
  x: number;
  y: number;
  angleDeg: number;
  length: number;
  height: number;
}

export interface ZoomBoxState {
  pageId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
}

export interface PdfPageRef {
  pdfAssetId: string;
  pageIndex: number;
  originalWidth: number;
  originalHeight: number;
}

export interface NotePage {
  id: string;
  width: number;
  height: number;
  template: PageTemplate;
  theme: PageTheme;
  customBgColor?: string;
  lineSpacingPx?: number;
  marginLeftPx?: number;
  strokes: Stroke[];
  images: PageImage[];
  texts?: PageText[];
  stickyNotes?: StickyNote[];
  bookmarked?: boolean;
  pdfRef?: PdfPageRef;
  label?: string;
  /** Local ISO date YYYY-MM-DD when page represents a daily journal entry */
  entryDate?: string;
}

export interface Notebook {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  defaultTemplate: PageTemplate;
  defaultTheme: PageTheme;
  defaultCustomBgColor?: string;
  defaultLineSpacingPx?: number;
  defaultMarginLeftPx?: number;
  defaultPageWidth?: number;
  defaultPageHeight?: number;
  coverId?: NotebookCoverId;
  folderId?: string | null;
  starred?: boolean;
  trashedAt?: number;
  isPrivateJournal?: boolean;
  pages: NotePage[];
}

export interface PdfAssetRecord {
  id: string;
  name: string;
  data: ArrayBuffer;
}

export interface NotebookBackupPayload {
  format: 'vellum-note-backup';
  version: 1;
  exportedAt: number;
  notebook: Notebook;
  pdfAssets: Record<string, { name: string; base64: string }>;
}

export interface SelectionState {
  pageId: string;
  strokeIds: string[];
  imageIds: string[];
  /** Bounding box in page coordinates */
  bounds: { x: number; y: number; width: number; height: number };
}

export const STANDARD_PAGE_WIDTH = 816;
export const STANDARD_PAGE_HEIGHT = 1056;
/** Calibrated px per mm for crisp tablet handwriting starting from a 0.6mm fine nib */
export const PX_PER_MM = 2.8;
