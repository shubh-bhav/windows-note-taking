import '../test/domTestEnv';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TopHeaderBar } from './TopHeaderBar';

afterEach(() => {
  cleanup();
});

describe('TopHeaderBar UI', () => {
  it('renders notebook title, page badge, split & spread toggles, and zoom controls', () => {
    let renamed = '';
    let toggledSplit = 0;
    let toggledSpread = 0;
    let zoomedIn = 0;
    let openedLibrary = 0;
    let openedJournal = 0;
    let lockedJournal = 0;

    render(
      React.createElement(TopHeaderBar, {
        notebookTitle: 'Organic Chemistry',
        onRenameNotebook: (val) => {
          renamed = val;
        },
        pageNumber: 2,
        pageCount: 5,
        sidebarOpen: true,
        onToggleSidebar: () => {},
        gridOverviewOpen: false,
        onToggleGridOverview: () => {},
        spreadView: false,
        onToggleSpreadView: () => {
          toggledSpread += 1;
        },
        splitScreenOpen: true,
        onToggleSplitScreen: () => {
          toggledSplit += 1;
        },
        pageStyleOpen: false,
        onTogglePageStylePopover: () => {},
        onClosePageStylePopover: () => {},
        applyTemplateGlobally: false,
        onToggleApplyGlobally: () => {},
        onChangeTemplate: () => {},
        onChangeTheme: () => {},
        onChangeLineSpacing: () => {},
        onChangeMarginLeft: () => {},
        onChangePageSize: () => {},
        pomodoroOpen: false,
        onTogglePomodoroPopover: () => {},
        onClosePomodoroPopover: () => {},
        onOpenBookshelf: () => {
          openedLibrary += 1;
        },
        onOpenJournalVault: () => {
          openedJournal += 1;
        },
        isJournalVaultUnlocked: true,
        onLockJournalVault: () => {
          lockedJournal += 1;
        },
        onOpenSearch: () => {},
        uiDark: true,
        onToggleUiDark: () => {},
        onSetUiDark: () => {},
        studioTheme: 'amber-ember',
        onChangeStudioTheme: () => {},
        themePopoverOpen: false,
        onToggleThemePopover: () => {},
        onCloseThemePopover: () => {},
        isFullscreen: false,
        onToggleFullscreen: () => {},
        autoHideChrome: false,
        onToggleAutoHideChrome: () => {},
        chromeHidden: false,
        showShortcuts: false,
        onToggleShortcuts: () => {},
        zoom: 1.25,
        onZoomIn: () => {
          zoomedIn += 1;
        },
        onZoomOut: () => {},
        onResetZoom: () => {},
        onFitWidth: () => {},
        onExportPdf: () => {},
        isExportingPdf: false,
        pwaButton: null,
      })
    );

    const gridBtn = screen.getByTestId('toolbar-grid-overview');
    assert.ok(gridBtn.textContent?.includes('2/5'));
    assert.ok(screen.getByText('125%'));

    const splitBtn = screen.getByTestId('view-mode-split-toggle');
    assert.equal(splitBtn.getAttribute('aria-pressed'), 'true');
    fireEvent.click(splitBtn);
    assert.equal(toggledSplit, 1);

    fireEvent.click(screen.getByTestId('view-mode-spread-toggle'));
    assert.equal(toggledSpread, 1);

    fireEvent.click(screen.getByLabelText('Zoom in'));
    assert.equal(zoomedIn, 1);

    fireEvent.click(screen.getByTestId('open-bookshelf-btn'));
    assert.equal(openedLibrary, 1);

    fireEvent.click(screen.getByTestId('open-journal-vault-btn'));
    assert.equal(openedJournal, 1);

    fireEvent.click(screen.getByTestId('quick-lock-journal-btn'));
    assert.equal(lockedJournal, 1);

    fireEvent.change(screen.getByLabelText('Notebook title'), {
      target: { value: 'Biochemistry' },
    });
    assert.equal(renamed, 'Biochemistry');
  });
});
