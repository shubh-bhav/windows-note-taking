import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PEN_PRESETS,
  findMatchingPresetIndex,
  normalizePenPresets,
  updatePenPresetSlot,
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
