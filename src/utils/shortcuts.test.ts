import test from 'node:test';
import assert from 'node:assert/strict';
import { SHORTCUT_GROUPS, XP_PEN_RECOMMENDED_TIPS } from './shortcuts';

test('shortcuts list includes all core tools and controls', () => {
  const allLabels = SHORTCUT_GROUPS.flatMap((g) => g.items.map((item) => item.label));
  const allKeys = SHORTCUT_GROUPS.flatMap((g) => g.items.flatMap((item) => item.keys));

  for (const requiredKey of ['P', 'B', 'H', 'E', 'L', 'V', 'F', 'Esc', '?']) {
    assert.ok(allKeys.includes(requiredKey), `Expected shortcut key "${requiredKey}" to be documented`);
  }

  assert.ok(allLabels.some((l) => l.includes('Fountain Pen')));
  assert.ok(allLabels.some((l) => l.includes('Undo')));
  assert.ok(allLabels.some((l) => l.includes('Redo')));
  assert.ok(allLabels.some((l) => l.includes('Fit page to width')));
  assert.ok(XP_PEN_RECOMMENDED_TIPS.length >= 2);
});

test('every shortcut item has at least one key and a non-empty label', () => {
  for (const group of SHORTCUT_GROUPS) {
    assert.ok(group.title.trim().length > 0);
    assert.ok(group.items.length > 0);
    for (const item of group.items) {
      assert.ok(item.keys.length > 0);
      assert.ok(item.label.trim().length > 0);
    }
  }
});
