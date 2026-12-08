/**
 * Normalizes raw DOM Selection text copied from a PDF.js TextLayer so
 * line-wrapping artifacts and stray carriage returns paste cleanly into notes.
 */
export function normalizeSelectedPdfText(raw: string): string {
  if (!raw) return '';
  const unified = raw.replace(/\r\n?/g, '\n');
  const lines = unified.split('\n').map((line) => line.replace(/[ \t]+$/g, ''));

  const out: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (out.length > 0 && out[out.length - 1] !== '') {
        out.push('');
      }
      continue;
    }
    const prev = out[out.length - 1];
    // Join soft-hyphenated words split across PDF lines
    if (prev && prev.endsWith('-') && !prev.endsWith('--') && /^[a-z]/.test(trimmed)) {
      out[out.length - 1] = `${prev.slice(0, -1)}${trimmed}`;
      continue;
    }
    out.push(trimmed);
  }

  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function getSelectionMetrics(text: string): { chars: number; words: number } {
  const normalized = normalizeSelectedPdfText(text);
  if (!normalized) return { chars: 0, words: 0 };
  const words = normalized.split(/\s+/).filter(Boolean).length;
  return {
    chars: normalized.length,
    words,
  };
}
