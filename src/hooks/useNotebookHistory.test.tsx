import '../test/domTestEnv';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import React, { useRef, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Notebook } from '../types/notebook';
import { useNotebookHistory } from './useNotebookHistory';

afterEach(() => {
  cleanup();
});

const INITIAL_NB: Notebook = {
  id: 'nb-1',
  title: 'History Test',
  createdAt: 1,
  updatedAt: 1,
  defaultTemplate: 'blank',
  defaultTheme: 'pure-white',
  pages: [
    {
      id: 'p-1',
      template: 'blank',
      theme: 'pure-white',
      width: 794,
      height: 1123,
      strokes: [],
      images: [],
      texts: [],
    },
  ],
};

const HistoryHarness: React.FC = () => {
  const [notebooks, setNotebooks] = useState<Notebook[]>([INITIAL_NB]);
  const notebooksRef = useRef(notebooks);
  notebooksRef.current = notebooks;

  const history = useNotebookHistory(notebooksRef, setNotebooks);
  const currentTitle = notebooks[0].title;
  const strokeCount = notebooks[0].pages[0].strokes.length;

  return React.createElement(
    'div',
    null,
    React.createElement('span', { 'data-testid': 'title' }, currentTitle),
    React.createElement('span', { 'data-testid': 'strokes' }, String(strokeCount)),
    React.createElement('span', { 'data-testid': 'can-undo' }, String(history.canUndo)),
    React.createElement('span', { 'data-testid': 'can-redo' }, String(history.canRedo)),
    React.createElement(
      'button',
      {
        onClick: () => {
          const cur = notebooksRef.current[0];
          const beforePage = cur.pages[0];
          const afterPage = {
            ...beforePage,
            strokes: [
              ...beforePage.strokes,
              {
                id: 's-1',
                tool: 'fountain' as const,
                color: '#0f172a',
                widthMm: 0.7,
                opacity: 1,
                createdAt: 1,
                points: [{ x: 10, y: 10, pressure: 0.5, t: 1 }],
              },
            ],
          };
          history.pushPageDelta(cur.id, beforePage, afterPage);
          setNotebooks([{ ...cur, pages: [afterPage] }]);
        },
      },
      'draw-stroke'
    ),
    React.createElement('button', { onClick: () => history.undo() }, 'undo'),
    React.createElement('button', { onClick: () => history.redo() }, 'redo'),
    React.createElement('button', { onClick: () => history.clearHistory() }, 'clear')
  );
};

describe('useNotebookHistory hook', () => {
  it('pushes page deltas, supports undo/redo, and clears history stacks', () => {
    render(React.createElement(HistoryHarness));

    assert.equal(screen.getByTestId('can-undo').textContent, 'false');
    assert.equal(screen.getByTestId('strokes').textContent, '0');

    fireEvent.click(screen.getByText('draw-stroke'));
    assert.equal(screen.getByTestId('strokes').textContent, '1');
    assert.equal(screen.getByTestId('can-undo').textContent, 'true');
    assert.equal(screen.getByTestId('can-redo').textContent, 'false');

    fireEvent.click(screen.getByText('undo'));
    assert.equal(screen.getByTestId('strokes').textContent, '0');
    assert.equal(screen.getByTestId('can-undo').textContent, 'false');
    assert.equal(screen.getByTestId('can-redo').textContent, 'true');

    fireEvent.click(screen.getByText('redo'));
    assert.equal(screen.getByTestId('strokes').textContent, '1');
    assert.equal(screen.getByTestId('can-undo').textContent, 'true');
    assert.equal(screen.getByTestId('can-redo').textContent, 'false');

    fireEvent.click(screen.getByText('clear'));
    assert.equal(screen.getByTestId('can-undo').textContent, 'false');
    assert.equal(screen.getByTestId('can-redo').textContent, 'false');
  });
});
