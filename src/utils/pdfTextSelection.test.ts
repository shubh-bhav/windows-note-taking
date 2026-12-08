import test from 'node:test';
import assert from 'node:assert/strict';
import { getSelectionMetrics, normalizeSelectedPdfText } from './pdfTextSelection';

test('normalizeSelectedPdfText trims trailing whitespace and rejoins hyphenated line wraps', () => {
  const raw = '  Electromag-\r\nnetic induction   \n\n\n  Faraday law of  \n  induction  ';
  assert.equal(
    normalizeSelectedPdfText(raw),
    'Electromagnetic induction\n\nFaraday law of\ninduction'
  );
});

test('normalizeSelectedPdfText handles empty and whitespace-only strings', () => {
  assert.equal(normalizeSelectedPdfText('   \n\t  '), '');
  assert.deepEqual(getSelectionMetrics('   \n '), { chars: 0, words: 0 });
});

test('getSelectionMetrics counts normalized words and characters', () => {
  const metrics = getSelectionMetrics('  Alpha   beta \n gamma  ');
  assert.deepEqual(metrics, { chars: 18, words: 3 });
});
