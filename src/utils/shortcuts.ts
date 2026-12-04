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
      { keys: ['E'], label: 'Eraser' },
      { keys: ['L'], label: 'Lasso Select' },
      { keys: ['V'], label: 'Pan & Select' },
    ],
  },
  {
    id: 'navigation',
    title: 'Navigation & View',
    items: [
      { keys: ['Space', 'Drag'], label: 'Pan around page' },
      { keys: ['G'], label: 'All Pages Grid Overview' },
      { keys: ['F'], label: 'Fullscreen Focus mode' },
      { keys: ['Ctrl', '='], label: 'Zoom in' },
      { keys: ['Ctrl', '-'], label: 'Zoom out' },
      { keys: ['Ctrl', '0'], label: 'Fit page to width' },
      { keys: ['Ctrl', 'Scroll'], label: 'Smooth zoom' },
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
      { keys: ['Right-Click'], label: 'Paste, Add Text Box, Insert Image/PDF' },
      { keys: ['Hold Still'], label: 'Snap line, arrow, circle, or box' },
      { keys: ['Drop File'], label: 'Drag & drop PDFs or images onto page' },
    ],
  },
];

export const XP_PEN_RECOMMENDED_TIPS: string[] = [
  'Map lower stylus button to Right-Click (for quick Paste & Text Box menu) and upper stylus button to Pen/Eraser.',
  'Enable Windows Ink inside the XP-Pen PenTablet app so Fountain Pen pressure works smoothly in Chrome and Edge.',
];
