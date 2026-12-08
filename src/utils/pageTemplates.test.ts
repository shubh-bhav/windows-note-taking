import test from 'node:test';
import assert from 'node:assert/strict';
import { NotePage } from '../types/notebook';
import {
  formatPomodoroClock,
  getEngineeringLayout,
  getPlannerLayout,
  getStudyLayout,
  pairPagesIntoSpreads,
  resolvePageMarginPx,
  resolvePageSpacingPx,
} from './pageTemplates';

function makePage(id: string, template: NotePage['template'] = 'ruled'): NotePage {
  return {
    id,
    width: 816,
    height: 1056,
    template,
    theme: 'warm-paper',
    strokes: [],
    images: [],
  };
}

test('resolves template-specific default and clamped custom spacing & margins', () => {
  assert.equal(resolvePageSpacingPx({ template: 'ruled' }), 32);
  assert.equal(resolvePageSpacingPx({ template: 'engineering' }), 20);
  assert.equal(resolvePageSpacingPx({ template: 'ruled', lineSpacingPx: 100 }), 52);
  assert.equal(resolvePageSpacingPx({ template: 'ruled', lineSpacingPx: 8 }), 16);

  assert.equal(resolvePageMarginPx({ template: 'ruled' }), 76);
  assert.equal(resolvePageMarginPx({ template: 'ruled', marginLeftPx: 0 }), 0);
  assert.equal(resolvePageMarginPx({ template: 'grid', marginLeftPx: 220 }), 140);
});

test('computes valid planner, engineering, and study layouts within page bounds', () => {
  const eng = getEngineeringLayout(816, 1056, 20);
  assert.equal(eng.majorStep, 100);
  assert.ok(eng.headerY > eng.frameInset && eng.headerY < 150);

  const planner = getPlannerLayout(816, 1056, 28);
  assert.ok(planner.splitX > 300 && planner.splitX < 600);
  assert.ok(planner.prioritiesBottomY > planner.headerY);
  assert.equal(planner.scheduleHours[0], '08:00');

  const study = getStudyLayout(816, 1056, 26);
  assert.ok(study.cueX > 200 && study.cueX < 400);
  assert.ok(study.summaryY > study.headerY);
  assert.equal(study.lineStep, 26);
});

test('pairPagesIntoSpreads groups facing pages cleanly including trailing odd page', () => {
  const spreads = pairPagesIntoSpreads([
    makePage('p1'),
    makePage('p2'),
    makePage('p3'),
  ]);
  assert.equal(spreads.length, 2);
  assert.deepEqual(
    spreads[0].pages.map((p) => p.page.id),
    ['p1', 'p2']
  );
  assert.deepEqual(
    spreads[1].pages.map((p) => p.page.id),
    ['p3']
  );
});

test('formatPomodoroClock formats minutes and seconds cleanly with zero padding', () => {
  assert.equal(formatPomodoroClock(1500), '25:00');
  assert.equal(formatPomodoroClock(65), '01:05');
  assert.equal(formatPomodoroClock(-4), '00:00');
});
