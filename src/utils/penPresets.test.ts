import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PEN_PRESETS,
  DEFAULT_PEN_QUICK_INKS,
  DEFAULT_TOOL_INKS,
  createDefaultPenQuickInkState,
  createDefaultToolInks,
  cyclePenQuickInk,
  findMatchingPresetIndex,
  getInkColorName,
  isInkToolKind,
  normalizePenPresets,
  normalizePenQuickInkState,
  normalizeToolInks,
  selectPenQuickInkSlot,
  setPenQuickInkSlotColor,
  updatePenPresetSlot,
  updateToolInk,
} from './penPresets';

test('normalizePenPresets falls back safely and clamps out-of-range values', () => {
  const normalized = normalizePenPresets([
    { tool: 'ballpoint', color: '#ff00aa', widthMm: 99, opacity: 2, label: 'Custom Bold' },
    null,
    { tool: 'highlighter', color: '', widthMm: 0.2, opacity: 0.9 },
  ]);

  assert.equal(normalized.length, DEFAULT_PEN_PRESETS.length);
  assert.equal(normalized[0].tool, 'ballpoint');
  assert.equal(normalized[0].color, '#ff00aa');
  assert.equal(normalized[0].widthMm, 5.0);
  assert.equal(normalized[0].opacity, 1.0);
  assert.equal(normalized[0].label, 'Custom Bold');

  assert.deepEqual(normalized[1], DEFAULT_PEN_PRESETS[1]);

  assert.equal(normalized[2].tool, 'highlighter');
  assert.equal(normalized[2].color, DEFAULT_PEN_PRESETS[2].color);
  assert.equal(normalized[2].widthMm, 2.0);
  assert.equal(normalized[2].opacity, 0.45);
});

test('findMatchingPresetIndex and updatePenPresetSlot round-trip cleanly', () => {
  const presets = DEFAULT_PEN_PRESETS;
  assert.equal(findMatchingPresetIndex(presets, 'fountain', '#22d3ee', 0.8, 1.0), 0);
  assert.equal(findMatchingPresetIndex(presets, 'eraser', '#22d3ee', 0.8, 1.0), -1);

  const updated = updatePenPresetSlot(presets, 1, {
    tool: 'fountain',
    color: '#4ade80',
    widthMm: 1.8,
    opacity: 0.9,
  });
  assert.equal(updated[1].color, '#4ade80');
  assert.equal(updated[1].widthMm, 1.8);
  assert.equal(findMatchingPresetIndex(updated, 'fountain', '#4ade80', 1.8, 0.9), 1);
});

test('updateToolInk keeps each pen and shape tool ink completely independent', () => {
  const initial = createDefaultToolInks();
  const afterFountain = updateToolInk(initial, 'fountain', {
    color: '#f43f5e',
    widthMm: 2.2,
    opacity: 0.85,
  });

  // Fountain updates without altering ballpoint, highlighter, or shape
  assert.equal(afterFountain.fountain.color, '#f43f5e');
  assert.equal(afterFountain.fountain.widthMm, 2.2);
  assert.equal(afterFountain.fountain.opacity, 0.85);
  assert.deepEqual(afterFountain.ballpoint, DEFAULT_TOOL_INKS.ballpoint);
  assert.deepEqual(afterFountain.highlighter, DEFAULT_TOOL_INKS.highlighter);
  assert.deepEqual(afterFountain.shape, DEFAULT_TOOL_INKS.shape);

  // Updating ballpoint and highlighter preserves fountain's custom ink
  const afterBallpoint = updateToolInk(afterFountain, 'ballpoint', { color: '#4ade80' });
  const afterHighlighter = updateToolInk(afterBallpoint, 'highlighter', {
    color: '#a855f7',
    widthMm: 20,
    opacity: 0.9,
  });

  assert.equal(afterHighlighter.fountain.color, '#f43f5e');
  assert.equal(afterHighlighter.fountain.widthMm, 2.2);
  assert.equal(afterHighlighter.ballpoint.color, '#4ade80');
  assert.equal(afterHighlighter.ballpoint.widthMm, DEFAULT_TOOL_INKS.ballpoint.widthMm);
  assert.equal(afterHighlighter.highlighter.color, '#a855f7');
  assert.equal(afterHighlighter.highlighter.widthMm, 10.0);
  assert.equal(afterHighlighter.highlighter.opacity, 0.45);
});

test('normalizeToolInks sanitizes partial/invalid records and isInkToolKind identifies ink tools', () => {
  const normalized = normalizeToolInks({
    fountain: { color: '#ef4444', widthMm: 0.1, opacity: 3 },
    ballpoint: { color: '   ', widthMm: Number.NaN, opacity: -1 },
    highlighter: null,
  });

  assert.deepEqual(normalized.fountain, { color: '#ef4444', widthMm: 0.6, opacity: 1.0 });
  assert.deepEqual(normalized.ballpoint, {
    color: DEFAULT_TOOL_INKS.ballpoint.color,
    widthMm: DEFAULT_TOOL_INKS.ballpoint.widthMm,
    opacity: 0.15,
  });
  assert.deepEqual(normalized.highlighter, DEFAULT_TOOL_INKS.highlighter);
  assert.deepEqual(normalized.shape, DEFAULT_TOOL_INKS.shape);

  assert.equal(isInkToolKind('fountain'), true);
  assert.equal(isInkToolKind('ballpoint'), true);
  assert.equal(isInkToolKind('highlighter'), true);
  assert.equal(isInkToolKind('shape'), true);
  assert.equal(isInkToolKind('eraser'), false);
  assert.equal(isInkToolKind('lasso'), false);
});

test('cyclePenQuickInk cycles strictly within the active pen 3 slots without affecting other pens', () => {
  let quickState = createDefaultPenQuickInkState();

  // Customize ballpoint slot 1 to Violet
  quickState = setPenQuickInkSlotColor(quickState, 'ballpoint', 1, '#a855f7');
  assert.equal(quickState.activeSlot.ballpoint, 1);
  assert.equal(quickState.slots.ballpoint[1], '#a855f7');
  assert.deepEqual(quickState.slots.fountain, DEFAULT_PEN_QUICK_INKS.fountain);
  assert.deepEqual(quickState.slots.highlighter, DEFAULT_PEN_QUICK_INKS.highlighter);

  // Cycling fountain only cycles fountain: 0 -> 1 -> 2 -> 0
  const f1 = cyclePenQuickInk(quickState, 'fountain');
  assert.equal(f1.slotIndex, 1);
  assert.equal(f1.color, DEFAULT_PEN_QUICK_INKS.fountain[1]);
  assert.equal(f1.state.activeSlot.ballpoint, 1);
  assert.equal(f1.state.activeSlot.highlighter, 0);

  const f2 = cyclePenQuickInk(f1.state, 'fountain');
  assert.equal(f2.slotIndex, 2);
  assert.equal(f2.color, DEFAULT_PEN_QUICK_INKS.fountain[2]);

  const f3 = cyclePenQuickInk(f2.state, 'fountain');
  assert.equal(f3.slotIndex, 0);
  assert.equal(f3.color, DEFAULT_PEN_QUICK_INKS.fountain[0]);

  // Direct jump on highlighter only touches highlighter
  const h2 = selectPenQuickInkSlot(f3.state, 'highlighter', 2);
  assert.equal(h2.slotIndex, 2);
  assert.equal(h2.color, DEFAULT_PEN_QUICK_INKS.highlighter[2]);
  assert.equal(h2.state.activeSlot.fountain, 0);
  assert.equal(h2.state.activeSlot.ballpoint, 1);
});

test('normalizePenQuickInkState aligns active slots with toolInks and getInkColorName labels colors', () => {
  const inks = updateToolInk(createDefaultToolInks(), 'fountain', { color: '#f43f5e' });
  const normalized = normalizePenQuickInkState(null, inks);

  assert.equal(normalized.activeSlot.fountain, 1);
  assert.equal(normalized.slots.fountain[1], '#f43f5e');
  assert.equal(getInkColorName('#f43f5e'), 'Crimson');
  assert.equal(getInkColorName('#12abcd'), '#12ABCD');
});
