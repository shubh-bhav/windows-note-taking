import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STUDIO_THEME,
  STUDIO_THEMES,
  getStudioThemeOption,
  normalizeStudioThemeId,
} from './studioThemes';

test('STUDIO_THEMES exposes 6 distinct dual-mode themes with light and dark swatches', () => {
  assert.equal(STUDIO_THEMES.length, 6);
  const ids = new Set(STUDIO_THEMES.map((t) => t.id));
  assert.equal(ids.size, 6);

  for (const theme of STUDIO_THEMES) {
    assert.ok(theme.name.length > 0);
    assert.ok(theme.tagline.length > 0);
    assert.match(theme.lightAccent, /^#[0-9a-f]{6}$/i);
    assert.match(theme.darkAccent, /^#[0-9a-f]{6}$/i);
    assert.match(theme.lightSurround, /^#[0-9a-f]{6}$/i);
    assert.match(theme.darkSurround, /^#[0-9a-f]{6}$/i);
    assert.notEqual(theme.lightSurround.toLowerCase(), theme.darkSurround.toLowerCase());
  }
});

test('normalizeStudioThemeId accepts valid IDs and migrates legacy or unknown IDs to amber-ember', () => {
  assert.equal(DEFAULT_STUDIO_THEME, 'amber-ember');
  for (const theme of STUDIO_THEMES) {
    assert.equal(normalizeStudioThemeId(theme.id), theme.id);
  }
  assert.equal(normalizeStudioThemeId('electric-sky'), 'amber-ember');
  assert.equal(normalizeStudioThemeId('amethyst-studio'), 'amber-ember');
  assert.equal(normalizeStudioThemeId('unknown-theme'), 'amber-ember');
  assert.equal(normalizeStudioThemeId(null), 'amber-ember');
  assert.equal(normalizeStudioThemeId(42), 'amber-ember');
});

test('getStudioThemeOption returns matching theme metadata or default', () => {
  assert.equal(getStudioThemeOption('terracotta-clay').name, 'Terracotta Clay');
  assert.equal(getStudioThemeOption('copper-forge').darkAccent, '#f08a6c');
  assert.equal(getStudioThemeOption('amber-ember').darkSurround, '#110d08');
});
