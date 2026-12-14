import '../test/domTestEnv';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SelectionState } from '../types/notebook';
import { usePenToolSettings } from './usePenToolSettings';

afterEach(() => {
  cleanup();
});

const Harness: React.FC = () => {
  const [, setSelection] = useState<SelectionState | null>(null);
  const [, setSelectedImageId] = useState<string | null>(null);
  const [, setSelectedShapeId] = useState<string | null>(null);
  const [, setSelectedTextId] = useState<string | null>(null);
  const [, setSelectedStickyNoteId] = useState<string | null>(null);
  const [, setEditingTextId] = useState<string | null>(null);

  const pen = usePenToolSettings({
    setSelection,
    setSelectedImageId,
    setSelectedShapeId,
    setSelectedTextId,
    setSelectedStickyNoteId,
    setEditingTextId,
  });

  return React.createElement(
    'div',
    null,
    React.createElement('span', { 'data-testid': 'tool' }, pen.activeTool),
    React.createElement('span', { 'data-testid': 'color' }, pen.penColor),
    React.createElement(
      'span',
      { 'data-testid': 'fountain-slot' },
      String(pen.penQuickInks.activeSlot.fountain)
    ),
    React.createElement(
      'span',
      { 'data-testid': 'ballpoint-slot' },
      String(pen.penQuickInks.activeSlot.ballpoint)
    ),
    React.createElement(
      'span',
      { 'data-testid': 'hud' },
      pen.inkCycleHud ? `${pen.inkCycleHud.pen}:${pen.inkCycleHud.slotIndex}` : 'none'
    ),
    React.createElement(
      'button',
      { onClick: () => pen.handleSelectTool('ballpoint') },
      'to-ballpoint'
    ),
    React.createElement(
      'button',
      { onClick: () => pen.handleSelectTool('fountain') },
      'to-fountain'
    ),
    React.createElement(
      'button',
      { onClick: () => pen.handleChangePenColor('#f43f5e') },
      'set-crimson'
    ),
    React.createElement(
      'button',
      { onClick: () => pen.handleChangePenColor('#22d3ee') },
      'set-cyan'
    ),
    React.createElement(
      'button',
      { onClick: () => pen.handleCycleActivePenInk() },
      'cycle-ink'
    )
  );
};

describe('usePenToolSettings hook', () => {
  it('maintains separate ink colors per pen and cycles only the active pen 3-ink slots', () => {
    render(React.createElement(Harness));

    // Set Fountain pen ink to Crimson
    fireEvent.click(screen.getByText('set-crimson'));
    assert.equal(screen.getByTestId('color').textContent, '#f43f5e');

    // Switch to Ballpoint and set Cyan; Fountain ink remains isolated
    fireEvent.click(screen.getByText('to-ballpoint'));
    fireEvent.click(screen.getByText('set-cyan'));
    assert.equal(screen.getByTestId('color').textContent, '#22d3ee');

    // Cycle only Ballpoint's quick ink slot
    fireEvent.click(screen.getByText('cycle-ink'));
    assert.equal(screen.getByTestId('ballpoint-slot').textContent, '1');
    assert.equal(screen.getByTestId('fountain-slot').textContent, '0');
    assert.equal(screen.getByTestId('hud').textContent, 'ballpoint:1');

    // Return to Fountain pen -> still remembers Crimson in slot 0
    fireEvent.click(screen.getByText('to-fountain'));
    assert.equal(screen.getByTestId('color').textContent, '#f43f5e');
  });
});
