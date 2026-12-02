import test from 'node:test';
import assert from 'node:assert/strict';
import { getPagePalette, isDarkPageTheme, normalizeHexColor } from './pageColor';

test('normalizes 3-digit and 6-digit hex colors safely', () => {
  assert.equal(normalizeHexColor('#ABC'), '#aabbcc');
  assert.equal(normalizeHexColor('10261E'), '#10261e');
  assert.equal(normalizeHexColor('invalid', '#ffffff'), '#ffffff');
});

test('derives high-contrast dark palette for dark custom colors like forest green', () => {
  const palette = getPagePalette('custom', '#10261e');
  assert.equal(palette.bg, '#10261e');
  assert.equal(palette.isDark, true);
  assert.equal(isDarkPageTheme('custom', '#10261e'), true);
  assert.notEqual(palette.line, '#10261e');
  assert.notEqual(palette.dot, '#10261e');
});

test('derives high-contrast light palette for pastel custom colors like sage mist', () => {
  const palette = getPagePalette('custom', '#e8f1eb');
  assert.equal(palette.bg, '#e8f1eb');
  assert.equal(palette.isDark, false);
  assert.equal(isDarkPageTheme('custom', '#e8f1eb'), false);
  assert.notEqual(palette.line, '#e8f1eb');
  assert.notEqual(palette.dot, '#e8f1eb');
});
