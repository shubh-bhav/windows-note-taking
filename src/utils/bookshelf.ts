import { Notebook, NotebookCoverId, NotebookFolder } from '../types/notebook';

export type NotebookCoverCategory = 'leather' | 'linen' | 'botanical' | 'waves';

export type NotebookCoverPattern =
  | 'pebble'
  | 'stitched'
  | 'linen'
  | 'arch-linen'
  | 'botanical-fern'
  | 'botanical-canopy'
  | 'silk-waves'
  | 'sandstone-waves';

export interface NotebookCoverPreset {
  id: NotebookCoverId;
  label: string;
  category: NotebookCoverCategory;
  surface: string;
  surfaceGradient: string;
  accent: string;
  spine: string;
  bandColor: string;
  plateBg: string;
  plateBorder: string;
  pattern: NotebookCoverPattern;
  isLight: boolean;
}

export const NOTEBOOK_COVERS: NotebookCoverPreset[] = [
  {
    id: 'obsidian-linen',
    label: 'Obsidian Pebble',
    category: 'leather',
    surface: '#1b1c20',
    surfaceGradient: 'linear-gradient(145deg, #272930 0%, #191a1f 55%, #111216 100%)',
    accent: '#dfbd69',
    spine: '#0d0e11',
    bandColor: '#2c2e35',
    plateBg: 'rgba(13, 14, 17, 0.72)',
    plateBorder: 'rgba(223, 189, 105, 0.38)',
    pattern: 'pebble',
    isLight: false,
  },
  {
    id: 'amber-folio',
    label: 'Saddle Cognac',
    category: 'leather',
    surface: '#6b3a1f',
    surfaceGradient: 'linear-gradient(145deg, #854929 0%, #68371c 55%, #4d2612 100%)',
    accent: '#f4d3a1',
    spine: '#3c1c0c',
    bandColor: '#36180a',
    plateBg: 'rgba(46, 21, 9, 0.62)',
    plateBorder: 'rgba(244, 211, 161, 0.42)',
    pattern: 'stitched',
    isLight: false,
  },
  {
    id: 'warm-sand',
    label: 'Warm Oat Linen',
    category: 'linen',
    surface: '#ebe0cc',
    surfaceGradient: 'linear-gradient(145deg, #f5ecdc 0%, #e8dbc4 58%, #dac9ad 100%)',
    accent: '#6f4e32',
    spine: '#c6b18f',
    bandColor: '#8d6b4a',
    plateBg: 'rgba(255, 252, 245, 0.82)',
    plateBorder: 'rgba(111, 78, 50, 0.25)',
    pattern: 'linen',
    isLight: true,
  },
  {
    id: 'terracotta-clay',
    label: 'Terracotta Cloth',
    category: 'linen',
    surface: '#8c4230',
    surfaceGradient: 'linear-gradient(145deg, #a4513c 0%, #863e2c 55%, #692e20 100%)',
    accent: '#fde3c7',
    spine: '#542216',
    bandColor: '#481b11',
    plateBg: 'rgba(66, 24, 15, 0.56)',
    plateBorder: 'rgba(253, 227, 199, 0.36)',
    pattern: 'arch-linen',
    isLight: false,
  },
  {
    id: 'sage-cloth',
    label: 'Sage Botanical',
    category: 'botanical',
    surface: '#2a4137',
    surfaceGradient: 'linear-gradient(145deg, #355245 0%, #273e34 55%, #1c2e26 100%)',
    accent: '#dcebd0',
    spine: '#16261f',
    bandColor: '#192b23',
    plateBg: 'rgba(19, 34, 27, 0.68)',
    plateBorder: 'rgba(220, 235, 208, 0.34)',
    pattern: 'botanical-fern',
    isLight: false,
  },
  {
    id: 'cobalt-grid',
    label: 'Teal Canopy',
    category: 'botanical',
    surface: '#193c42',
    surfaceGradient: 'linear-gradient(145deg, #214e56 0%, #173a40 55%, #0f292e 100%)',
    accent: '#e2d29b',
    spine: '#0d2226',
    bandColor: '#10272c',
    plateBg: 'rgba(11, 29, 33, 0.68)',
    plateBorder: 'rgba(226, 210, 155, 0.36)',
    pattern: 'botanical-canopy',
    isLight: false,
  },
  {
    id: 'midnight-indigo',
    label: 'Midnight Wave',
    category: 'waves',
    surface: '#17233b',
    surfaceGradient: 'linear-gradient(145deg, #223456 0%, #162239 55%, #0e1627 100%)',
    accent: '#9cc5ff',
    spine: '#0a101d',
    bandColor: '#0e172a',
    plateBg: 'rgba(10, 16, 29, 0.66)',
    plateBorder: 'rgba(156, 197, 255, 0.34)',
    pattern: 'silk-waves',
    isLight: false,
  },
  {
    id: 'plum-velvet',
    label: 'Dawn Sandstone',
    category: 'waves',
    surface: '#e8d4cb',
    surfaceGradient: 'linear-gradient(145deg, #f3e4dd 0%, #e5cfc5 55%, #d6bab0 100%)',
    accent: '#6c3b4c',
    spine: '#663847',
    bandColor: '#784556',
    plateBg: 'rgba(255, 249, 246, 0.84)',
    plateBorder: 'rgba(108, 59, 76, 0.25)',
    pattern: 'sandstone-waves',
    isLight: true,
  },
];

export const FOLDER_COLOR_SWATCHES = [
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#a78bfa',
  '#94a3b8',
];

export type BookshelfFilter =
  | 'all'
  | 'starred'
  | 'bookmarks'
  | 'pdf'
  | 'trash'
  | { folderId: string };
export type BookshelfSort = 'updated' | 'title' | 'pages';

export const TRASH_RETENTION_DAYS = 30;
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function isNotebookTrashed(notebook: Pick<Notebook, 'trashedAt'>): boolean {
  return typeof notebook.trashedAt === 'number' && Number.isFinite(notebook.trashedAt);
}

export function getTrashDaysRemaining(trashedAt: number, now = Date.now()): number {
  const remainingMs = trashedAt + TRASH_RETENTION_MS - now;
  if (remainingMs <= 0) return 0;
  return Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

export function purgeExpiredTrashNotebooks(
  notebooks: Notebook[],
  now = Date.now()
): { kept: Notebook[]; purgedIds: string[] } {
  const kept: Notebook[] = [];
  const purgedIds: string[] = [];
  for (const nb of notebooks) {
    if (isNotebookTrashed(nb) && now - (nb.trashedAt as number) >= TRASH_RETENTION_MS) {
      purgedIds.push(nb.id);
    } else {
      kept.push(nb);
    }
  }
  return { kept, purgedIds };
}

export function getCoverPresetById(id?: NotebookCoverId): NotebookCoverPreset | undefined {
  if (!id) return undefined;
  return NOTEBOOK_COVERS.find((c) => c.id === id);
}

export function resolveNotebookCover(notebook: Pick<Notebook, 'id' | 'coverId' | 'defaultTheme'>): NotebookCoverPreset {
  const explicit = getCoverPresetById(notebook.coverId);
  if (explicit) return explicit;
  if (notebook.defaultTheme === 'warm-paper') {
    return getCoverPresetById('warm-sand') ?? NOTEBOOK_COVERS[0];
  }
  if (notebook.defaultTheme === 'pure-white') {
    return getCoverPresetById('cobalt-grid') ?? NOTEBOOK_COVERS[0];
  }
  let hash = 0;
  for (let i = 0; i < notebook.id.length; i++) {
    hash = (hash * 31 + notebook.id.charCodeAt(i)) >>> 0;
  }
  return NOTEBOOK_COVERS[hash % NOTEBOOK_COVERS.length];
}

export function normalizeFolders(raw: unknown): NotebookFolder[] {
  if (!Array.isArray(raw)) return [];
  const valid: NotebookFolder[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<NotebookFolder>;
    if (typeof obj.id !== 'string' || !obj.id.trim() || seen.has(obj.id)) continue;
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!name) continue;
    const color =
      typeof obj.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.color)
        ? obj.color
        : FOLDER_COLOR_SWATCHES[0];
    seen.add(obj.id);
    valid.push({
      id: obj.id,
      name: name.slice(0, 48),
      color,
      createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : Date.now(),
    });
  }
  return valid;
}

export function createNotebookFolder(name: string, color = FOLDER_COLOR_SWATCHES[0]): NotebookFolder {
  const cleanName = name.trim().slice(0, 48) || 'New Folder';
  return {
    id: `fld-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    color,
    createdAt: Date.now(),
  };
}

export function notebookHasPdfPages(notebook: Pick<Notebook, 'pages'>): boolean {
  return notebook.pages.some((p) => Boolean(p.pdfRef));
}

export function notebookBookmarkCount(notebook: Pick<Notebook, 'pages'>): number {
  let total = 0;
  for (const p of notebook.pages) {
    if (p.bookmarked) total += 1;
  }
  return total;
}

export function computeFolderCounts(
  notebooks: Notebook[],
  folders: NotebookFolder[]
): {
  all: number;
  starred: number;
  bookmarks: number;
  pdf: number;
  trash: number;
  byFolder: Record<string, number>;
} {
  const byFolder: Record<string, number> = {};
  for (const f of folders) {
    byFolder[f.id] = 0;
  }
  let all = 0;
  let starred = 0;
  let bookmarks = 0;
  let pdf = 0;
  let trash = 0;
  for (const nb of notebooks) {
    if (isNotebookTrashed(nb)) {
      trash += 1;
      continue;
    }
    all += 1;
    if (nb.starred) starred += 1;
    bookmarks += notebookBookmarkCount(nb);
    if (notebookHasPdfPages(nb)) pdf += 1;
    if (nb.folderId && Object.prototype.hasOwnProperty.call(byFolder, nb.folderId)) {
      byFolder[nb.folderId] += 1;
    }
  }
  return {
    all,
    starred,
    bookmarks,
    pdf,
    trash,
    byFolder,
  };
}

export function filterAndSortNotebooks(
  notebooks: Notebook[],
  options: {
    filter: BookshelfFilter;
    searchQuery?: string;
    sortBy?: BookshelfSort;
  }
): Notebook[] {
  const query = (options.searchQuery ?? '').trim().toLowerCase();
  const sortBy = options.sortBy ?? 'updated';

  const filtered = notebooks.filter((nb) => {
    const trashed = isNotebookTrashed(nb);
    if (options.filter === 'trash') {
      if (!trashed) return false;
    } else {
      if (trashed) return false;
      if (options.filter === 'starred' && !nb.starred) return false;
      if (options.filter === 'bookmarks' && notebookBookmarkCount(nb) === 0) return false;
      if (options.filter === 'pdf' && !notebookHasPdfPages(nb)) return false;
      if (typeof options.filter === 'object' && nb.folderId !== options.filter.folderId) {
        return false;
      }
    }

    if (!query) return true;
    if (nb.title.toLowerCase().includes(query)) return true;
    return nb.pages.some(
      (p) =>
        Boolean(p.label && p.label.toLowerCase().includes(query)) ||
        Boolean(p.texts?.some((t) => t.content.toLowerCase().includes(query))) ||
        Boolean(p.stickyNotes?.some((s) => s.content.toLowerCase().includes(query)))
    );
  });

  return [...filtered].sort((a, b) => {
    if (options.filter === 'trash') {
      return (b.trashedAt ?? 0) - (a.trashedAt ?? 0);
    }
    if (sortBy === 'title') {
      return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
    }
    if (sortBy === 'pages') {
      if (b.pages.length !== a.pages.length) return b.pages.length - a.pages.length;
      return b.updatedAt - a.updatedAt;
    }
    return b.updatedAt - a.updatedAt;
  });
}

export function getShelfColumnsForWidth(stageWidthPx: number): number {
  if (!Number.isFinite(stageWidthPx) || stageWidthPx <= 0) return 4;
  if (stageWidthPx >= 1020) return 5;
  if (stageWidthPx >= 760) return 4;
  if (stageWidthPx >= 500) return 3;
  return 2;
}

export function chunkNotebooksIntoShelves<T>(items: T[], columns: number): T[][] {
  const safeCols = Math.max(1, Math.floor(columns));
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += safeCols) {
    rows.push(items.slice(i, i + safeCols));
  }
  return rows;
}
