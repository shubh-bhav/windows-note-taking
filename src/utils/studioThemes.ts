import { StudioThemeId } from '../types/notebook';

export interface StudioThemeOption {
  id: StudioThemeId;
  name: string;
  tagline: string;
  lightAccent: string;
  darkAccent: string;
  lightSurround: string;
  darkSurround: string;
}

export const DEFAULT_STUDIO_THEME: StudioThemeId = 'amber-ember';

export const STUDIO_THEMES: StudioThemeOption[] = [
  {
    id: 'amber-ember',
    name: 'Amber Ember',
    tagline: 'Warm amber',
    lightAccent: '#d97706',
    darkAccent: '#fbbf24',
    lightSurround: '#f1e9db',
    darkSurround: '#110d08',
  },
  {
    id: 'terracotta-clay',
    name: 'Terracotta Clay',
    tagline: 'Burnt sienna',
    lightAccent: '#c2410c',
    darkAccent: '#fb923c',
    lightSurround: '#f2e5de',
    darkSurround: '#130b08',
  },
  {
    id: 'bronze-patina',
    name: 'Bronze Patina',
    tagline: 'Aged bronze',
    lightAccent: '#a16207',
    darkAccent: '#eab308',
    lightSurround: '#ebe6dc',
    darkSurround: '#110f0b',
  },
  {
    id: 'olive-grove',
    name: 'Olive Grove',
    tagline: 'Earthy olive',
    lightAccent: '#4d7c0f',
    darkAccent: '#b5cc45',
    lightSurround: '#e9eadc',
    darkSurround: '#0d1008',
  },
  {
    id: 'copper-forge',
    name: 'Copper Forge',
    tagline: 'Warm copper',
    lightAccent: '#b44b3a',
    darkAccent: '#f08a6c',
    lightSurround: '#f2e4e0',
    darkSurround: '#140b0a',
  },
  {
    id: 'espresso-roast',
    name: 'Espresso Roast',
    tagline: 'Toasted cocoa',
    lightAccent: '#8c5230',
    darkAccent: '#d4a373',
    lightSurround: '#ece5dc',
    darkSurround: '#120e0b',
  },
];

const VALID_THEME_IDS = new Set<string>(STUDIO_THEMES.map((t) => t.id));

export function normalizeStudioThemeId(val: unknown): StudioThemeId {
  if (typeof val === 'string' && VALID_THEME_IDS.has(val)) {
    return val as StudioThemeId;
  }
  return DEFAULT_STUDIO_THEME;
}

export function getStudioThemeOption(id: StudioThemeId): StudioThemeOption {
  return STUDIO_THEMES.find((t) => t.id === id) ?? STUDIO_THEMES[0];
}
