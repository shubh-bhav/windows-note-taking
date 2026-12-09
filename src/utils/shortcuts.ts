export interface ShortcutItem {
  keys: string[];
  label: string;
  detail?: string;
}

export interface ShortcutGroup {
  id: 'tools' | 'navigation' | 'editing' | 'stylus';
  title: string;
  items: ShortcutItem[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: 'tools',
    title: 'Drawing & Selection Tools',
    items: [
      { keys: ['P'], label: 'Fountain Pen' },
      { keys: ['B'], label: 'Ballpoint Pen' },
      { keys: ['H'], label: 'Highlighter' },
      { keys: ['X'], label: 'Cycle active pen 3-ink colors', detail: '1 / 2 / 3 for direct ink' },
      { keys: ['S'], label: 'Shapes Tool' },
      { keys: ['E'], label: 'Eraser' },
      { keys: ['L'], label: 'Lasso Select' },
      { keys: ['V'], label: 'Pan & Select' },
      { keys: ['T'], label: 'PDF Text Select & Copy' },
      { keys: ['C'], label: 'Snapshot Page / Region' },
    ],
  },
  {
    id: 'navigation',
    title: 'Navigation & View',
    items: [
      { keys: ['Ctrl', 'K'], label: 'Global Search across notebooks' },
      { keys: ['Space', 'Drag'], label: 'Pan around page' },
      { keys: ['G'], label: 'All Pages Grid Overview' },
      { keys: ['D'], label: 'Toggle Two-Page Spread View' },
      { keys: ['F'], label: 'Fullscreen Focus mode' },
      { keys: ['M'], label: 'Toggle Handwriting Zoom Box' },
      { keys: ['R'], label: 'Toggle Straightedge Ruler' },
      { keys: ['Ctrl', '='], label: 'Zoom in / out', detail: 'Ctrl + -' },
      { keys: ['Ctrl', '0'], label: 'Fit page to width' },
    ],
  },
  {
    id: 'editing',
    title: 'Editing & Clipboard',
    items: [
      { keys: ['Ctrl', 'Z'], label: 'Undo' },
      { keys: ['Ctrl', 'Y'], label: 'Redo', detail: 'or Ctrl+Shift+Z' },
      { keys: ['Ctrl', 'X'], label: 'Cut lasso selection, text, or image' },
      { keys: ['Ctrl', 'C'], label: 'Copy lasso selection, text, or image' },
      { keys: ['Ctrl', 'V'], label: 'Paste selection, text, or image at cursor' },
      { keys: ['Del'], label: 'Delete selection', detail: 'or Backspace' },
      { keys: ['?'], label: 'Open / close Shortcuts' },
      { keys: ['Esc'], label: 'Close menu or exit edit mode' },
    ],
  },
  {
    id: 'stylus',
    title: 'Stylus, Tablet & Mouse',
    items: [
      { keys: ['Pen Button'], label: 'Barrel eraser while writing', detail: 'XP-Pen Eraser mode' },
      { keys: ['Right-Click'], label: 'Paste, Sticky Note, Text Box, Image/PDF' },
      { keys: ['Hold Still'], label: 'Snap line, arrow, circle, or box' },
      { keys: ['Ruler Edge'], label: 'Draw along straightedge to snap straight lines' },
    ],
  },
];

export const XP_PEN_RECOMMENDED_TIPS: string[] = [
  'Map one XP-Pen Express Key to X to cycle your active pen across its 3 ink colors with a single press (no popup needed).',
  'Map lower stylus button to Right-Click (for quick Paste & Text Box menu) and upper stylus button to Pen/Eraser.',
  'Enable Windows Ink inside the XP-Pen PenTablet app so Fountain Pen pressure works smoothly in Chrome and Edge.',
];
