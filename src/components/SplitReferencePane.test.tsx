import '../test/domTestEnv';
import '../test/registerViteUrlMock.mjs';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Notebook, NotePage } from '../types/notebook';

afterEach(() => {
  cleanup();
});

function makePage(id: string, isPdf = false): NotePage {
  return {
    id,
    template: 'blank',
    theme: 'pure-white',
    width: 794,
    height: 1123,
    strokes: [],
    images: [],
    ...(isPdf
      ? {
          pdfRef: {
            pdfAssetId: 'pdf-1',
            pageIndex: 0,
            originalWidth: 794,
            originalHeight: 1123,
          },
        }
      : {}),
  };
}

function makeNotebook(id: string, title: string, pages: NotePage[]): Notebook {
  return {
    id,
    title,
    createdAt: 1,
    updatedAt: 1,
    defaultTemplate: 'blank',
    defaultTheme: 'pure-white',
    pages,
  };
}

describe('SplitReferencePane UI', () => {
  it('switches reference notebooks, pages, clip/PDF-text modes, swap, and close', async () => {
    const { SplitReferencePane } = await import('./SplitReferencePane');
    const pdfNb = makeNotebook('nb-pdf', 'Textbook Chapter 3', [
      makePage('pdf-p1', true),
      makePage('pdf-p2', true),
    ]);
    const notesNb = makeNotebook('nb-notes', 'Lecture Notes', [makePage('n-p1', false)]);

    let selectedNb = '';
    let selectedPage = '';
    let swapped = 0;
    let closed = 0;

    render(
      React.createElement(SplitReferencePane, {
        notebooks: [pdfNb, notesNb],
        refNotebook: pdfNb,
        refPage: pdfNb.pages[0],
        refPageIndex: 0,
        widthPercent: 46,
        onSelectRefNotebook: (id) => {
          selectedNb = id;
        },
        onSelectRefPage: (pid) => {
          selectedPage = pid;
        },
        onSwapWithActive: () => {
          swapped += 1;
        },
        onClose: () => {
          closed += 1;
        },
        onClipRegionToNotes: () => {},
      })
    );

    const pane = screen.getByTestId('split-reference-pane');
    assert.ok(pane.textContent?.includes('1/2'));

    // Change reference notebook
    fireEvent.change(screen.getByTestId('split-notebook-select'), {
      target: { value: 'nb-notes' },
    });
    assert.equal(selectedNb, 'nb-notes');

    // Step to next page
    fireEvent.click(screen.getByLabelText('Next reference page'));
    assert.equal(selectedPage, 'pdf-p2');

    // Toggle Clip -> Notes mode
    const clipBtn = screen.getByTestId('split-clip-mode-btn');
    fireEvent.click(clipBtn);
    assert.equal(clipBtn.getAttribute('aria-pressed'), 'true');
    assert.ok(screen.getByText(/Drag across any diagram/i));

    // Toggle PDF Text mode
    const textBtn = screen.getByTestId('split-pdf-text-btn');
    fireEvent.click(textBtn);
    assert.equal(textBtn.getAttribute('aria-pressed'), 'true');

    // Swap and close
    fireEvent.click(screen.getByTestId('split-swap-panes'));
    assert.equal(swapped, 1);

    fireEvent.click(screen.getByTestId('split-close-btn'));
    assert.equal(closed, 1);
  });
});
