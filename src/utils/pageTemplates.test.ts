import test from 'node:test';
import assert from 'node:assert/strict';
import { NotePage } from '../types/notebook';
import {
  PAGE_TEMPLATE_META,
  formatPomodoroClock,
  getDiaryLayout,
  getEngineeringLayout,
  getHabitLayout,
  getJournalLayout,
  getJournalPlannerLayout,
  getMeetingLayout,
  getMindfulnessLayout,
  getPlannerLayout,
  getStudyLayout,
  getWeeklyLayout,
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
  assert.equal(resolvePageSpacingPx({ template: 'weekly' }), 26);
  assert.equal(resolvePageSpacingPx({ template: 'journal' }), 28);
  assert.equal(resolvePageSpacingPx({ template: 'habit' }), 26);
  assert.equal(resolvePageSpacingPx({ template: 'meeting' }), 28);
  assert.equal(resolvePageSpacingPx({ template: 'ruled', lineSpacingPx: 100 }), 52);
  assert.equal(resolvePageSpacingPx({ template: 'ruled', lineSpacingPx: 8 }), 16);

  assert.equal(resolvePageMarginPx({ template: 'ruled' }), 76);
  assert.equal(resolvePageMarginPx({ template: 'diary' }), 72);
  assert.equal(resolvePageMarginPx({ template: 'ruled', marginLeftPx: 0 }), 0);
  assert.equal(resolvePageMarginPx({ template: 'grid', marginLeftPx: 220 }), 140);
  assert.equal(PAGE_TEMPLATE_META.length, 15);
});

test('computes valid planner, weekly, journal, habit, meeting, engineering, and study layouts within page bounds', () => {
  const eng = getEngineeringLayout(816, 1056, 20);
  assert.equal(eng.majorStep, 100);
  assert.ok(eng.headerY > eng.frameInset && eng.headerY < 150);

  const planner = getPlannerLayout(816, 1056, 28);
  assert.ok(planner.splitX > 300 && planner.splitX < 600);
  assert.ok(planner.prioritiesBottomY > planner.headerY);
  assert.equal(planner.scheduleHours[0], '08:00');

  const weeklyPortrait = getWeeklyLayout(816, 1056, 26);
  assert.equal(weeklyPortrait.cols, 2);
  assert.equal(weeklyPortrait.rows, 4);
  assert.equal(weeklyPortrait.cells.length, 8);
  assert.equal(weeklyPortrait.cells[0].label, 'MONDAY');
  assert.equal(weeklyPortrait.cells[7].label, 'WEEKLY FOCUS');

  const weeklyLandscape = getWeeklyLayout(1056, 816, 26);
  assert.equal(weeklyLandscape.cols, 4);
  assert.equal(weeklyLandscape.rows, 2);

  const journal = getJournalLayout(816, 1056, 28);
  assert.ok(journal.promptBottomY > journal.headerY);
  assert.ok(journal.reflectionBottomY > journal.reflectionTopY);
  assert.ok(journal.eveningTopY > journal.reflectionBottomY);

  const habit = getHabitLayout(1056, 816, 26);
  assert.equal(habit.days, 31);
  assert.equal(habit.rowCount, 10);
  assert.ok(habit.dayColW > 10);
  assert.ok(habit.gridBottomY > habit.gridTopY);

  const meeting = getMeetingLayout(816, 1056, 28);
  assert.ok(meeting.agendaBottomY > meeting.metaBottomY);
  assert.ok(meeting.actionsTopY > meeting.notesTopY);
  assert.ok(meeting.dueColX > meeting.ownerColX);

  const study = getStudyLayout(816, 1056, 26);
  assert.ok(study.cueX > 200 && study.cueX < 400);
  assert.ok(study.summaryY > study.headerY);
  assert.equal(study.lineStep, 26);

  const jp = getJournalPlannerLayout(816, 1056, 26);
  assert.ok(jp.highlightBottomY > jp.headerY);
  assert.ok(jp.habitsBottomY > jp.prioritiesBottomY);
  assert.equal(jp.scheduleHours[0], '06:00');
  assert.equal(jp.scheduleHours[jp.scheduleHours.length - 1], '21:00');

  const diary = getDiaryLayout(816, 1056, 30);
  assert.ok(diary.metaBottomY > diary.headerY);
  assert.ok(diary.footerTopY > diary.metaBottomY);

  const mindful = getMindfulnessLayout(816, 1056, 28);
  assert.ok(mindful.cardsBottomY > mindful.headerY);
  assert.ok(mindful.dumpBottomY > mindful.dumpTopY);
  assert.ok(mindful.reframeTopY > mindful.dumpBottomY);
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
