import '../test/domTestEnv';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BuiltInStamp, CustomSticker } from '../utils/stickers';
import { StickerTrayPopover } from './StickerTrayPopover';

afterEach(() => {
  cleanup();
});

const SAMPLE_STICKER: CustomSticker = {
  id: 'stk-custom-1',
  label: 'Benzene Ring',
  dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
  width: 120,
  height: 110,
  naturalWidth: 240,
  naturalHeight: 220,
  createdAt: 1000,
};

describe('StickerTrayPopover UI', () => {
  it('filters by category and search query, and triggers stamp/custom actions', () => {
    let insertedStampId = '';
    let insertedCustomId = '';
    let deletedId = '';
    let savedLasso = 0;
    let closed = 0;

    render(
      React.createElement(StickerTrayPopover, {
        isOpen: true,
        onClose: () => {
          closed += 1;
        },
        customStickers: [SAMPLE_STICKER],
        onInsertStamp: (s: BuiltInStamp) => {
          insertedStampId = s.id;
        },
        onInsertCustomSticker: (s: CustomSticker) => {
          insertedCustomId = s.id;
        },
        onDeleteCustomSticker: (id) => {
          deletedId = id;
        },
        hasLassoSelection: true,
        onSaveSelectionAsSticker: () => {
          savedLasso += 1;
        },
      })
    );

    // Search filters down to Benzene Ring
    const input = screen.getByPlaceholderText(/Search stamps/i);
    fireEvent.change(input, { target: { value: 'Benzene' } });
    assert.ok(screen.getByTestId('custom-sticker-card-stk-custom-1'));

    // Clicking custom sticker inserts & closes modal
    fireEvent.click(screen.getByTitle('Insert Benzene Ring'));
    assert.equal(insertedCustomId, 'stk-custom-1');
    assert.equal(closed, 1);

    // Clear search and test delete
    fireEvent.click(screen.getByLabelText('Clear sticker search'));
    fireEvent.click(screen.getByTestId('delete-custom-sticker-stk-custom-1'));
    assert.equal(deletedId, 'stk-custom-1');

    // Switch to Study tab and insert a built-in stamp
    fireEvent.click(screen.getByTestId('sticker-tab-study'));
    const stampBtn = screen.getByTestId('builtin-stamp-card-stamp-key-concept');
    fireEvent.click(stampBtn);
    assert.equal(insertedStampId, 'stamp-key-concept');

    // Save Lasso selection button
    fireEvent.click(screen.getByTestId('sticker-tray-save-selection'));
    assert.equal(savedLasso, 1);
  });
});
