import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Notebook } from '../types/notebook';
import {
  NOTEBOOK_COVERS,
  TRASH_RETENTION_MS,
  chunkNotebooksIntoShelves,
  computeFolderCounts,
  createNotebookFolder,
  filterAndSortNotebooks,
  getShelfColumnsForWidth,
  getTrashDaysRemaining,
  normalizeFolders,
  purgeExpiredTrashNotebooks,
  resolveNotebookCover,
} from './bookshelf';

function makeNb(overrides: Partial<Notebook> & { id: string; title: string }): Notebook {
  return {
    createdAt: 1000,
    updatedAt: 1000,
    defaultTemplate: 'dotted',
    defaultTheme: 'pitch-black',
    pages: [
      {
        id: `${overrides.id}-p1`,
        width: 816,
        height: 1056,
        template: 'dotted',
        theme: 'pitch-black',
        strokes: [],
        images: [],
      },
    ],
    ...overrides,
  };
}

describe('bookshelf utilities', () => {
  it('defines 8 curated luxury covers across leather, linen, botanical, and waves and resolves fallbacks cleanly', () => {
    assert.equal(NOTEBOOK_COVERS.length, 8);
    assert.equal(new Set(NOTEBOOK_COVERS.map((c) => c.id)).size, 8);
    assert.equal(new Set(NOTEBOOK_COVERS.map((c) => c.label)).size, 8);
    assert.deepEqual(
      new Set(NOTEBOOK_COVERS.map((c) => c.category)),
      new Set(['leather', 'linen', 'botanical', 'waves'])
    );
    for (const cov of NOTEBOOK_COVERS) {
      assert.ok(cov.surfaceGradient.includes('gradient'));
      assert.ok(cov.bandColor.startsWith('#'));
      assert.ok(cov.spine.startsWith('#'));
    }

    const explicit = resolveNotebookCover(
      makeNb({ id: 'nb-1', title: 'Bio', coverId: 'terracotta-clay' })
    );
    assert.equal(explicit.id, 'terracotta-clay');
    assert.equal(explicit.label, 'Terracotta Cloth');

    const warmFallback = resolveNotebookCover(
      makeNb({ id: 'nb-2', title: 'Warm', defaultTheme: 'warm-paper' })
    );
    assert.equal(warmFallback.id, 'warm-sand');

    const whiteFallback = resolveNotebookCover(
      makeNb({ id: 'nb-2b', title: 'Clean', defaultTheme: 'pure-white' })
    );
    assert.equal(whiteFallback.id, 'cobalt-grid');

    const hashed = resolveNotebookCover(makeNb({ id: 'nb-3', title: 'Any' }));
    assert.ok(NOTEBOOK_COVERS.some((c) => c.id === hashed.id));
  });

  it('normalizes persisted folders and creates valid folders', () => {
    const valid = createNotebookFolder('  Physics Lectures  ', '#38bdf8');
    assert.equal(valid.name, 'Physics Lectures');
    assert.equal(valid.color, '#38bdf8');

    const normalized = normalizeFolders([
      valid,
      { id: valid.id, name: 'Duplicate ID' },
      { id: 'f2', name: '   ', color: '#38bdf8' },
      { id: 'f3', name: 'Chemistry', color: 'bad-color' },
    ]);
    assert.equal(normalized.length, 2);
    assert.equal(normalized[0].name, 'Physics Lectures');
    assert.equal(normalized[1].name, 'Chemistry');
    assert.equal(normalized[1].color, '#38bdf8');
  });

  it('computes counts and filters/sorts notebooks by folder, starred, bookmarks, PDF, and trash', () => {
    const folders = [
      { id: 'f-sci', name: 'Science', color: '#38bdf8', createdAt: 100 },
      { id: 'f-art', name: 'Design', color: '#fb7185', createdAt: 200 },
    ];
    const notebooks: Notebook[] = [
      makeNb({
        id: 'n1',
        title: 'Quantum Mechanics',
        folderId: 'f-sci',
        starred: true,
        updatedAt: 3000,
        pages: [
          {
            id: 'p1',
            width: 816,
            height: 1056,
            template: 'dotted',
            theme: 'pitch-black',
            strokes: [],
            images: [],
            bookmarked: true,
            label: 'Wavefunctions',
          },
        ],
      }),
      makeNb({
        id: 'n2',
        title: 'Calculus Slides',
        folderId: 'f-sci',
        updatedAt: 5000,
        pages: [
          {
            id: 'p2a',
            width: 816,
            height: 1056,
            template: 'blank',
            theme: 'pure-white',
            strokes: [],
            images: [],
            pdfRef: { pdfAssetId: 'pdf-1', pageIndex: 0, originalWidth: 816, originalHeight: 1056 },
          },
          {
            id: 'p2b',
            width: 816,
            height: 1056,
            template: 'blank',
            theme: 'pure-white',
            strokes: [],
            images: [],
            pdfRef: { pdfAssetId: 'pdf-1', pageIndex: 1, originalWidth: 816, originalHeight: 1056 },
          },
        ],
      }),
      makeNb({
        id: 'n3',
        title: 'Typography Sketchbook',
        folderId: 'f-art',
        starred: true,
        updatedAt: 1000,
      }),
      makeNb({
        id: 'n-trashed',
        title: 'Old Lab Notes',
        folderId: 'f-sci',
        starred: true,
        trashedAt: 9000,
        updatedAt: 9000,
      }),
    ];

    const counts = computeFolderCounts(notebooks, folders);
    assert.equal(counts.all, 3);
    assert.equal(counts.starred, 2);
    assert.equal(counts.bookmarks, 1);
    assert.equal(counts.pdf, 1);
    assert.equal(counts.trash, 1);
    assert.equal(counts.byFolder['f-sci'], 2);
    assert.equal(counts.byFolder['f-art'], 1);

    assert.deepEqual(
      filterAndSortNotebooks(notebooks, { filter: 'starred', sortBy: 'title' }).map((n) => n.id),
      ['n1', 'n3']
    );
    assert.deepEqual(
      filterAndSortNotebooks(notebooks, { filter: 'bookmarks' }).map((n) => n.id),
      ['n1']
    );
    assert.deepEqual(
      filterAndSortNotebooks(notebooks, { filter: 'pdf' }).map((n) => n.id),
      ['n2']
    );
    assert.deepEqual(
      filterAndSortNotebooks(notebooks, { filter: 'trash' }).map((n) => n.id),
      ['n-trashed']
    );
    assert.deepEqual(
      filterAndSortNotebooks(notebooks, { filter: { folderId: 'f-sci' }, sortBy: 'pages' }).map(
        (n) => n.id
      ),
      ['n2', 'n1']
    );
    assert.deepEqual(
      filterAndSortNotebooks(notebooks, { filter: 'all', searchQuery: 'wavefunctions' }).map(
        (n) => n.id
      ),
      ['n1']
    );
  });

  it('computes trash retention remaining days and purges notebooks older than 30 days', () => {
    const now = 100_000_000_000;
    assert.equal(getTrashDaysRemaining(now - 5 * 24 * 60 * 60 * 1000, now), 25);
    assert.equal(getTrashDaysRemaining(now - TRASH_RETENTION_MS - 1000, now), 0);

    const fresh = makeNb({ id: 'keep', title: 'Keep', trashedAt: now - 2 * 24 * 60 * 60 * 1000 });
    const expired = makeNb({ id: 'drop', title: 'Drop', trashedAt: now - TRASH_RETENTION_MS - 10 });
    const active = makeNb({ id: 'active', title: 'Active' });

    const result = purgeExpiredTrashNotebooks([fresh, expired, active], now);
    assert.deepEqual(result.purgedIds, ['drop']);
    assert.deepEqual(
      result.kept.map((n) => n.id),
      ['keep', 'active']
    );
  });

  it('calculates responsive shelf columns and slices notebooks into shelf rows cleanly', () => {
    assert.equal(getShelfColumnsForWidth(360), 2);
    assert.equal(getShelfColumnsForWidth(600), 3);
    assert.equal(getShelfColumnsForWidth(820), 4);
    assert.equal(getShelfColumnsForWidth(1120), 5);
    assert.equal(getShelfColumnsForWidth(0), 4);

    const rows = chunkNotebooksIntoShelves(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 3);
    assert.deepEqual(rows, [['a', 'b', 'c'], ['d', 'e', 'f'], ['g']]);
    assert.deepEqual(chunkNotebooksIntoShelves([], 5), []);
  });
});
