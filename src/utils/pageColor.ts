import { PageTheme } from '../types/notebook';

export interface PagePalette {
  bg: string;
  line: string;
  dot: string;
  margin: string;
  text: string;
  isDark: boolean;
}

export function normalizeHexColor(input?: string, fallback = '#ffffff'): string {
  if (!input) return fallback;
  const raw = input.trim();
  const hex = raw.startsWith('#') ? raw.slice(1) : raw;
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    return `#${hex}`.toLowerCase();
  }
  return fallback;
}

export function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHexColor(hex, '#ffffff').slice(1);
  const num = parseInt(norm, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function isDarkPageTheme(theme: PageTheme, customBgColor?: string): boolean {
  if (theme === 'pitch-black' || theme === 'dark-slate') return true;
  if (theme === 'custom' && customBgColor) {
    return getRelativeLuminance(customBgColor) < 0.45;
  }
  return false;
}

export function getPagePalette(theme: PageTheme, customBgColor?: string): PagePalette {
  switch (theme) {
    case 'pitch-black':
      return {
        bg: '#07090d',
        line: '#1e293b',
        dot: '#334155',
        margin: 'rgba(244, 63, 94, 0.45)',
        text: '#94a3b8',
        isDark: true,
      };
    case 'dark-slate':
      return {
        bg: '#131926',
        line: '#283449',
        dot: '#475569',
        margin: 'rgba(244, 63, 94, 0.45)',
        text: '#94a3b8',
        isDark: true,
      };
    case 'warm-paper':
      return {
        bg: '#fbf6ec',
        line: '#e5dccb',
        dot: '#cfc2ad',
        margin: 'rgba(225, 29, 72, 0.38)',
        text: '#78716c',
        isDark: false,
      };
    case 'custom': {
      const bg = normalizeHexColor(customBgColor, '#1b2434');
      const isDark = getRelativeLuminance(bg) < 0.45;
      return {
        bg,
        line: isDark ? mixHex(bg, '#ffffff', 0.15) : mixHex(bg, '#0f172a', 0.13),
        dot: isDark ? mixHex(bg, '#ffffff', 0.25) : mixHex(bg, '#0f172a', 0.22),
        margin: isDark ? 'rgba(244, 63, 94, 0.48)' : 'rgba(225, 29, 72, 0.4)',
        text: isDark ? mixHex(bg, '#ffffff', 0.55) : mixHex(bg, '#0f172a', 0.52),
        isDark,
      };
    }
    case 'pure-white':
    default:
      return {
        bg: '#ffffff',
        line: '#e2e8f0',
        dot: '#cbd5e1',
        margin: 'rgba(244, 63, 94, 0.4)',
        text: '#94a3b8',
        isDark: false,
      };
  }
}
