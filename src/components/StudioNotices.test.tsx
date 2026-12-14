import '../test/domTestEnv';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  FocusRevealControls,
  PdfImportChoiceDialog,
  StudioNotices,
} from './StudioNotices';

afterEach(() => {
  cleanup();
});

describe('StudioNotices & overlay dialogs', () => {
  it('renders clipboard toast, ink cycle HUD, and handles dismissals', () => {
    let dismissedImport = 0;
    let dismissedClipboard = 0;

    render(
      React.createElement(StudioNotices, {
        dockAnchor: 'bottom',
        drawerOpen: false,
        isFullscreen: false,
        isImportingPdf: false,
        importNotice: null,
        exportNotice: 'Saved backup.note',
        clipboardNotice: {
          message: 'Saved to My Stickers',
          detail: '140 × 80 px · Transparent PNG',
          previewDataUrl: 'data:image/png;base64,AAA',
        },
        inkCycleHud: {
          pen: 'fountain',
          slotIndex: 1,
          color: '#3b82f6',
          slots: ['#0f172a', '#3b82f6', '#f43f5e'],
        },
        onDismissImportNotice: () => {
          dismissedImport += 1;
        },
        onDismissExportNotice: () => {},
        onDismissClipboardNotice: () => {
          dismissedClipboard += 1;
        },
      })
    );

    const hud = screen.getByTestId('ink-cycle-hud');
    assert.ok(hud.textContent?.includes('Fountain'));
    assert.ok(hud.textContent?.includes('Ink 2/3'));

    const toast = screen.getByTestId('clipboard-toast');
    assert.ok(toast.textContent?.includes('Saved to My Stickers'));
    fireEvent.click(screen.getByLabelText('Dismiss clipboard notification'));
    assert.equal(dismissedClipboard, 1);
    assert.equal(dismissedImport, 0);
  });

  it('triggers PDF import choice callbacks and cancel', () => {
    const file = new File(['%PDF-1.4'], 'lecture-notes.pdf', { type: 'application/pdf' });
    let appendedName = '';
    let newNbName = '';
    let canceled = false;

    render(
      React.createElement(PdfImportChoiceDialog, {
        file,
        onCancel: () => {
          canceled = true;
        },
        onAppendToCurrent: (f) => {
          appendedName = f.name;
        },
        onImportAsNew: (f) => {
          newNbName = f.name;
        },
      })
    );

    assert.ok(screen.getByText(/lecture-notes\.pdf/));
    fireEvent.click(screen.getByTestId('pdf-choice-append'));
    assert.equal(appendedName, 'lecture-notes.pdf');

    fireEvent.click(screen.getByTestId('pdf-choice-new'));
    assert.equal(newNbName, 'lecture-notes.pdf');

    fireEvent.click(screen.getByLabelText('Cancel PDF import'));
    assert.equal(canceled, true);
  });

  it('renders focus reveal button only when visible and triggers onReveal', () => {
    let revealed = 0;
    const { rerender } = render(
      React.createElement(FocusRevealControls, {
        visible: false,
        onReveal: () => {
          revealed += 1;
        },
      })
    );
    assert.equal(screen.queryByTestId('focus-reveal-controls'), null);

    rerender(
      React.createElement(FocusRevealControls, {
        visible: true,
        onReveal: () => {
          revealed += 1;
        },
      })
    );
    fireEvent.click(screen.getByTestId('focus-reveal-controls'));
    assert.equal(revealed, 1);
  });
});
