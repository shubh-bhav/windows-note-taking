import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Notebook, NotePage, RulerState, Stroke } from '../types/notebook';
import {
  applyRedoEntry,
  applyUndoEntry,
  buildGlobalSearchResults,
  buildPageStrokeBBoxMap,
  buildShapePresetPoints,
  closeTabInList,
  collectAllBookmarkedPages,
  createPageHistoryEntry,
  normalizeOpenTabIds,
  openTabInList,
  projectPointToRulerEdge,
  pushHistoryEntry,
  queryStrokesInRect,
  snapRulerAngle,
} from './studioLogic';

function makePage(id: string, overrides: Partial<NotePage> = {}): NotePage {
  return {
    id,
    width: 816,
    height: 1056,
    template: 'dotted',
    theme: 'pitch-black',
    strokes: [],
    images: [],
    ...overrides,
  };
}

function makeNotebook(id: string, title: string, pages: NotePage[], extra: Partial<Notebook> = {}): Notebook {
  return {
    id,
    title,
    createdAt: 1000,
    updatedAt: 2000,
    defaultTemplate: 'dotted',
    defaultTheme: 'pitch-black',
    pages,
    ...extra,
  };
}

describe('studioLogic utilities', () => {
  it('manages open notebook tabs cleanly (dedupe, max cap, active neighbor on close)', () => {
    const notebooks = [
      makeNotebook('a', 'Alpha', [makePage('pa')]),
      makeNotebook('b', 'Beta', [makePage('pb')]),
      makeNotebook('c', 'Gamma', [makePage('pc')]),
      makeNotebook('d', 'Trashed', [makePage('pd')], { trashedAt: 9999 }),
    ];

    assert.deepEqual(normalizeOpenTabIds(['a', 'a', 'd', 'missing', 'b'], notebooks), ['a', 'b']);

    let tabs = ['a', 'b'];
    assert.equal(openTabInList(tabs, 'a', 8), tabs);
    tabs = openTabInList(tabs, 'c', 2);
    assert.deepEqual(tabs, ['b', 'c']);

    const closedActive = closeTabInList(['a', 'b', 'c'], 'b', 'b');
    assert.deepEqual(closedActive.openTabIds, ['a', 'c']);
    assert.equal(closedActive.nextActiveId, 'c');

    const closedLast = closeTabInList(['a', 'b'], 'b', 'b');
    assert.deepEqual(closedLast.openTabIds, ['a']);
    assert.equal(closedLast.nextActiveId, 'a');

    const closedOther = closeTabInList(['a', 'b'], 'a', 'b');
    assert.deepEqual(closedOther.openTabIds, ['b']);
    assert.equal(closedOther.nextActiveId, 'b');

    const closedEmpty = closeTabInList(['a'], 'a', 'a');
    assert.deepEqual(closedEmpty, { openTabIds: [], nextActiveId: null });
  });

  it('collects bookmarked pages and runs global search across notebooks, labels, sticky notes, and text boxes while ignoring trashed notebooks', () => {
    const notebooks: Notebook[] = [
      makeNotebook(
        'n1',
        'Thermodynamics',
        [
          makePage('p1', {
            bookmarked: true,
            label: 'Entropy Laws',
            stickyNotes: [
              {
                id: 's1',
                content: 'Remember Carnot efficiency theorem for exam',
                color: 'amber',
                x: 100,
                y: 120,
                width: 220,
                height: 160,
                zIndex: 1,
                createdAt: 100,
              },
            ],
          }),
          makePage('p2', {
            texts: [
              {
                id: 't1',
                content: 'Gibbs free energy equation',
                x: 50,
                y: 50,
                width: 240,
                fontSize: 16,
                color: '#ffffff',
                zIndex: 1,
              },
            ],
          }),
        ],
        { updatedAt: 5000 }
      ),
      makeNotebook(
        'n2',
        'Trashed Carnot Draft',
        [makePage('p3', { bookmarked: true, label: 'Carnot Secret' })],
        { trashedAt: 1234, updatedAt: 9000 }
      ),
    ];

    const bookmarks = collectAllBookmarkedPages(notebooks);
    assert.equal(bookmarks.length, 1);
    assert.equal(bookmarks[0].pageId, 'p1');
    assert.equal(bookmarks[0].pageLabel, 'Entropy Laws');

    const carnotHits = buildGlobalSearchResults(notebooks, 'carnot');
    assert.equal(carnotHits.length, 1);
    assert.equal(carnotHits[0].kind, 'sticky');
    assert.equal(carnotHits[0].notebookId, 'n1');

    const gibbsHits = buildGlobalSearchResults(notebooks, 'gibbs');
    assert.equal(gibbsHits[0].kind, 'text');
    assert.equal(gibbsHits[0].pageId, 'p2');

    const emptyDefaults = buildGlobalSearchResults(notebooks, '');
    assert.ok(emptyDefaults.some((r) => r.kind === 'notebook' && r.notebookId === 'n1'));
    assert.ok(emptyDefaults.some((r) => r.kind === 'bookmark' && r.pageId === 'p1'));
    assert.ok(!emptyDefaults.some((r) => r.notebookId === 'n2'));
  });

  it('snaps ruler angles cleanly and projects pen strokes onto the nearest straightedge', () => {
    assert.equal(snapRulerAngle(2.4), 0);
    assert.equal(snapRulerAngle(43.2), 45);
    assert.equal(snapRulerAngle(-91.5), -90);
    assert.equal(snapRulerAngle(179), 180);

    const horizontalRuler: RulerState = {
      x: 400,
      y: 300,
      angleDeg: 0,
      length: 400,
      height: 60,
    };
    const topEdgeProj = projectPointToRulerEdge({ x: 350, y: 262 }, horizontalRuler, 20);
    assert.equal(topEdgeProj.snapped, true);
    assert.equal(topEdgeProj.edge, 'top');
    assert.equal(topEdgeProj.x, 350);
    assert.equal(topEdgeProj.y, 270);

    const bottomEdgeProj = projectPointToRulerEdge({ x: 450, y: 336 }, horizontalRuler, 20);
    assert.equal(bottomEdgeProj.snapped, true);
    assert.equal(bottomEdgeProj.edge, 'bottom');
    assert.equal(bottomEdgeProj.y, 330);

    const farProj = projectPointToRulerEdge({ x: 400, y: 500 }, horizontalRuler, 20);
    assert.equal(farProj.snapped, false);
  });

  it('builds point geometry for all 8 shape presets', () => {
    const start = { x: 100, y: 100, pressure: 0.6 };
    const end = { x: 260, y: 220, pressure: 0.6 };
    assert.equal(buildShapePresetPoints('line', start, end).length, 2);
    assert.equal(buildShapePresetPoints('arrow', start, end).length, 5);
    assert.equal(buildShapePresetPoints('rectangle', start, end).length, 5);
    assert.equal(buildShapePresetPoints('triangle', start, end).length, 4);
    assert.equal(buildShapePresetPoints('diamond', start, end).length, 5);
    assert.equal(buildShapePresetPoints('star', start, end).length, 11);
    assert.equal(buildShapePresetPoints('axes', start, end).length, 13);
    assert.ok(buildShapePresetPoints('circle', start, end).length > 40);
  });

  it('supports page-delta undo and redo without cloning untouched pages', () => {
    const page1 = makePage('p1');
    const page2 = makePage('p2', { label: 'Keep identity' });
    const nb = makeNotebook('n1', 'Math', [page1, page2]);

    const stroke: Stroke = {
      id: 'st-1',
      tool: 'fountain',
      color: '#ffffff',
      widthMm: 1.4,
      opacity: 1,
      points: [
        { x: 10, y: 10, pressure: 0.5 },
        { x: 40, y: 40, pressure: 0.5 },
      ],
      createdAt: 100,
    };
    const updatedPage1: NotePage = { ...page1, strokes: [stroke] };
    const afterCommit = [makeNotebook('n1', 'Math', [updatedPage1, page2])];

    let history = pushHistoryEntry(
      { undoStack: [], redoStack: [] },
      createPageHistoryEntry('n1', page1, updatedPage1)
    );

    const undone = applyUndoEntry(afterCommit, history);
    assert.ok(undone);
    assert.equal(undone.notebooks[0].pages[0].strokes.length, 0);
    assert.strictEqual(undone.notebooks[0].pages[1], page2);
    history = undone.state;

    const redone = applyRedoEntry(undone.notebooks, history);
    assert.ok(redone);
    assert.equal(redone.notebooks[0].pages[0].strokes.length, 1);
    assert.strictEqual(redone.notebooks[0].pages[1], page2);
  });

  it('queries candidate strokes cleanly using spatial bounding-box index', () => {
    const s1: Stroke = {
      id: 's1',
      tool: 'ballpoint',
      color: '#fff',
      widthMm: 1.5,
      opacity: 1,
      points: [
        { x: 50, y: 50, pressure: 0.5 },
        { x: 80, y: 90, pressure: 0.5 },
      ],
      createdAt: 1,
    };
    const s2: Stroke = {
      id: 's2',
      tool: 'ballpoint',
      color: '#fff',
      widthMm: 1.5,
      opacity: 1,
      points: [
        { x: 600, y: 700, pressure: 0.5 },
        { x: 640, y: 740, pressure: 0.5 },
      ],
      createdAt: 2,
    };
    const bboxMap = buildPageStrokeBBoxMap([s1, s2]);
    const hitA = queryStrokesInRect([s1, s2], bboxMap, { x: 40, y: 40, width: 60, height: 60 });
    assert.deepEqual(
      hitA.map((s) => s.id),
      ['s1']
    );
    const hitNone = queryStrokesInRect([s1, s2], bboxMap, { x: 300, y: 300, width: 40, height: 40 });
    assert.equal(hitNone.length, 0);
  });
});
