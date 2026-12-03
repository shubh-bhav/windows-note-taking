import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PAGE_SIZE_PRESETS,
  detectPageSize,
  formatPageSizeSummary,
  getCornellLayout,
  getDimensionsForPreset,
} from './pageSizes';

describe('pageSizes', () => {
  it('returns standard portrait dimensions for US Letter and A4', () => {
    assert.deepEqual(getDimensionsForPreset('letter', 'portrait'), { width: 816, height: 1056 });
    assert.deepEqual(getDimensionsForPreset('a4', 'portrait'), { width: 794, height: 1123 });
    assert.deepEqual(getDimensionsForPreset('a5', 'portrait'), { width: 559, height: 794 });
  });

  it('swaps width and height cleanly when orientation is landscape', () => {
    assert.deepEqual(getDimensionsForPreset('letter', 'landscape'), { width: 1056, height: 816 });
    assert.deepEqual(getDimensionsForPreset('a4', 'landscape'), { width: 1123, height: 794 });
  });

  it('defaults 16:9 Slide to landscape and preserves square dimensions regardless of orientation', () => {
    assert.deepEqual(getDimensionsForPreset('widescreen'), { width: 1152, height: 648 });
    assert.deepEqual(getDimensionsForPreset('widescreen', 'portrait'), { width: 648, height: 1152 });
    assert.deepEqual(getDimensionsForPreset('square', 'portrait'), { width: 900, height: 900 });
    assert.deepEqual(getDimensionsForPreset('square', 'landscape'), { width: 900, height: 900 });
  });

  it('detects preset and orientation for all presets in both orientations', () => {
    for (const preset of PAGE_SIZE_PRESETS) {
      const portrait = getDimensionsForPreset(preset.id, 'portrait');
      const detectedPortrait = detectPageSize(portrait.width, portrait.height);
      assert.equal(detectedPortrait.presetId, preset.id);
      assert.equal(detectedPortrait.orientation, 'portrait');

      if (!preset.isSquare) {
        const landscape = getDimensionsForPreset(preset.id, 'landscape');
        const detectedLandscape = detectPageSize(landscape.width, landscape.height);
        assert.equal(detectedLandscape.presetId, preset.id);
        assert.equal(detectedLandscape.orientation, 'landscape');
      }
    }
  });

  it('falls back to custom for arbitrary PDF page dimensions', () => {
    const custom = detectPageSize(1024, 768);
    assert.equal(custom.presetId, 'custom');
    assert.equal(custom.orientation, 'landscape');
    assert.equal(formatPageSizeSummary(1024, 768), '1024 × 768 px');
    assert.equal(formatPageSizeSummary(816, 1056), '816 × 1056 px · 8.5 × 11 in');
  });

  it('keeps Cornell geometry intact on US Letter and proportional on compact/landscape pages', () => {
    const letter = getCornellLayout(816, 1056);
    assert.equal(letter.headerY, 108);
    assert.equal(letter.cueX, 210);
    assert.equal(letter.summaryY, 1056 - 150);

    const a5 = getCornellLayout(559, 794);
    assert.ok(a5.cueX < 210 && a5.cueX >= 130);
    assert.ok(a5.summaryY > a5.headerY + 90);

    const slide = getCornellLayout(1152, 648);
    assert.ok(slide.headerY < 108);
    assert.ok(slide.summaryY > slide.headerY + 90 && slide.summaryY < 648);
  });
});
