import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SPLIT_RATIO,
  MAX_SPLIT_RATIO,
  MIN_SPLIT_RATIO,
  clampSplitRatio,
  computeSplitClipInsertBounds,
  resolveDefaultReferenceTarget,
  resolveSplitTargetNotebookAndPage,
} from './splitWorkspace';
import { Notebook } from '../types/notebook';

function makeNb(id: string, title: string, opts?: { pdf?: boolean; trashed?: boolean; pageCount?: number }): Notebook {
  const count = opts?.pageCount ?? 2;
  return {
    id,
    title,
    createdAt: 1,
    updatedAt: 1,
    defaultTemplate: 'blank',
    defaultTheme: 'pitch-black',
    trashedAt: opts?.trashed ? 12345 : undefined,
    pages: Array.from({ length: count }, (_, idx) => ({
      id: `${id}-p${idx + 1}`,
      width: 816,
      height: 1056,
      template: 'blank',
      theme: 'pitch-black',
      strokes: [],
      images: [],
      pdfRef: opts?.pdf
        ? {
            pdfAssetId: `asset-${id}`,
            pageIndex: idx,
            originalWidth: 816,
            originalHeight: 1056,
          }
        : undefined,
    })),
  };
}

test('clampSplitRatio handles bounds and invalid values cleanly', () => {
  assert.equal(clampSplitRatio(NaN), DEFAULT_SPLIT_RATIO);
  assert.equal(clampSplitRatio(0.1), MIN_SPLIT_RATIO);
  assert.equal(clampSplitRatio(0.95), MAX_SPLIT_RATIO);
  assert.equal(clampSplitRatio(0.45), 0.45);
});

test('resolveDefaultReferenceTarget prefers open PDF tab, then any other notebook, then other page', () => {
  const notes = makeNb('nb-notes', 'Lecture Notes');
  const other = makeNb('nb-other', 'Scratchpad');
  const pdf = makeNb('nb-pdf', 'Textbook PDF', { pdf: true });
  const trashedPdf = makeNb('nb-trash', 'Old PDF', { pdf: true, trashed: true });

  const pick1 = resolveDefaultReferenceTarget(
    [notes, other, pdf, trashedPdf],
    ['nb-notes', 'nb-other', 'nb-pdf'],
    'nb-notes',
    'nb-notes-p1'
  );
  assert.equal(pick1.notebookId, 'nb-pdf');
  assert.equal(pick1.pageId, 'nb-pdf-p1');

  // When only active notebook exists, defaults to another page in the same notebook
  const pickSingle = resolveDefaultReferenceTarget([notes], ['nb-notes'], 'nb-notes', 'nb-notes-p1');
  assert.equal(pickSingle.notebookId, 'nb-notes');
  assert.equal(pickSingle.pageId, 'nb-notes-p2');
});

test('resolveSplitTargetNotebookAndPage ignores trashed notebooks and resolves valid indices', () => {
  const nb1 = makeNb('nb-1', 'Notes');
  const nb2 = makeNb('nb-2', 'Ref', { trashed: true });
  const res = resolveSplitTargetNotebookAndPage([nb1, nb2], 'nb-2', 'missing', 'nb-1', 'nb-1-p2');
  assert.equal(res.notebook?.id, 'nb-1');
  assert.equal(res.page?.id, 'nb-1-p2');
  assert.equal(res.pageIndex, 1);
});

test('computeSplitClipInsertBounds scales oversized clips and clamps inside target page', () => {
  const placed = computeSplitClipInsertBounds(800, 400, 816, 1056, { x: 800, y: 1030 }, 400);
  assert.equal(placed.width, 400);
  assert.equal(placed.height, 200);
  assert.ok(placed.x + placed.width <= 800);
  assert.ok(placed.y + placed.height <= 1040);
});
