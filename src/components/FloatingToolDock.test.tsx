import '../test/domTestEnv';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  DEFAULT_PEN_PRESETS,
  createDefaultPenQuickInkState,
  createDefaultToolInks,
} from '../utils/penPresets';
import { FloatingToolDock } from './FloatingToolDock';

afterEach(() => {
  cleanup();
});

describe('FloatingToolDock UI', () => {
  it('renders pen quick ink bar, cycles ink slots, toggles stickers, and exposes lasso save sticker', () => {
    let selectedTool = '';
    let cycledInk = 0;
    let selectedSlot = -1;
    let toggledStickers = 0;
    let savedSticker = 0;

    const baseProps = {
      anchor: 'bottom' as const,
      onChangeAnchor: () => {},
      openPopover: null,
      onChangeOpenPopover: () => {},
      activeTool: 'fountain' as const,
      onSelectTool: (t: string) => {
        selectedTool = t;
      },
      activeShapeKind: 'rectangle' as const,
      onChangeShapeKind: () => {},
      penColor: '#0f172a',
      onChangeColor: () => {},
      penWidthMm: 0.7,
      onChangeWidthMm: () => {},
      penOpacity: 1,
      onChangeOpacity: () => {},
      toolInks: createDefaultToolInks(),
      penQuickInks: createDefaultPenQuickInkState(),
      onSelectQuickInkSlot: (slot: number) => {
        selectedSlot = slot;
      },
      onCycleQuickInk: () => {
        cycledInk += 1;
      },
      shapeSnapEnabled: true,
      onToggleShapeSnap: () => {},
      eraserMode: 'stroke' as const,
      onChangeEraserMode: () => {},
      eraserSizePx: 16,
      onChangeEraserSizePx: () => {},
      eraserHighlighterOnly: false,
      onToggleEraserHighlighterOnly: () => {},
      rulerActive: false,
      onToggleRuler: () => {},
      zoomBoxActive: false,
      onToggleZoomBox: () => {},
      onAddStickyNote: () => {},
      stickerTrayOpen: false,
      onToggleStickerTray: () => {
        toggledStickers += 1;
      },
      canUndo: true,
      canRedo: false,
      onUndo: () => {},
      onRedo: () => {},
      onInsertImageFile: () => {},
      onSelectPdfFile: () => {},
      isImportingPdf: false,
      selectedImageId: null,
      onFinishImageEditing: () => {},
      onDeleteSelectedImage: () => {},
      selection: null,
      onRecolorSelection: () => {},
      onDuplicateSelection: () => {},
      onSaveSelectionAsSticker: () => {
        savedSticker += 1;
      },
      onDeleteSelection: () => {},
      penPresets: DEFAULT_PEN_PRESETS,
      activePresetIndex: 0,
      onApplyPenPreset: () => {},
      onSavePenPreset: () => {},
    };

    const { rerender } = render(React.createElement(FloatingToolDock, baseProps));

    // Per-pen 3-ink quick bar & cycle button
    assert.ok(screen.getByTestId('quick-ink-bar'));
    fireEvent.click(screen.getByTestId('quick-ink-cycle-btn'));
    assert.equal(cycledInk, 1);

    fireEvent.click(screen.getByTestId('quick-ink-slot-2'));
    assert.equal(selectedSlot, 2);

    // Stickers tray toggle
    fireEvent.click(screen.getByTestId('toolbar-toggle-stickers'));
    assert.equal(toggledStickers, 1);

    // Tool switch
    fireEvent.click(screen.getByTestId('dock-tool-ballpoint'));
    assert.equal(selectedTool, 'ballpoint');

    // Contextual Lasso bar shows Save Sticker action
    rerender(
      React.createElement(FloatingToolDock, {
        ...baseProps,
        activeTool: 'lasso',
        selection: {
          pageId: 'p1',
          strokeIds: ['s1'],
          imageIds: [],
          bounds: { x: 10, y: 10, width: 100, height: 80 },
        },
      })
    );

    const saveStickerBtn = screen.getByTestId('lasso-save-sticker-btn');
    fireEvent.click(saveStickerBtn);
    assert.equal(savedSticker, 1);
  });
});
