import {
  Notebook,
  STANDARD_PAGE_HEIGHT,
  STANDARD_PAGE_WIDTH,
  Stroke,
  StrokePoint,
} from '../types/notebook';

function makeWavePoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  amp = 0,
  cycles = 1,
  count = 24
): StrokePoint[] {
  const pts: StrokePoint[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const bx = x0 + (x1 - x0) * t;
    const by = y0 + (y1 - y0) * t + Math.sin(t * Math.PI * 2 * cycles) * amp;
    const pressure = 0.28 + 0.62 * Math.sin(t * Math.PI);
    pts.push({ x: bx, y: by, pressure });
  }
  return pts;
}

function makeCirclePoints(cx: number, cy: number, r: number, steps = 48): StrokePoint[] {
  const pts: StrokePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, pressure: 0.62 });
  }
  return pts;
}

function makeRectPoints(x: number, y: number, w: number, h: number): StrokePoint[] {
  return [
    { x, y, pressure: 0.6 },
    { x: x + w, y, pressure: 0.6 },
    { x: x + w, y: y + h, pressure: 0.6 },
    { x, y: y + h, pressure: 0.6 },
    { x, y, pressure: 0.6 },
  ];
}

function makeArrowPoints(x0: number, y0: number, x1: number, y1: number): StrokePoint[] {
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const head = 16;
  const spread = Math.PI / 6;
  return [
    { x: x0, y: y0, pressure: 0.65 },
    { x: x1, y: y1, pressure: 0.65 },
    { x: x1 - Math.cos(angle - spread) * head, y: y1 - Math.sin(angle - spread) * head, pressure: 0.65 },
    { x: x1, y: y1, pressure: 0.65 },
    { x: x1 - Math.cos(angle + spread) * head, y: y1 - Math.sin(angle + spread) * head, pressure: 0.65 },
  ];
}

function makeLetterStrokes(): Stroke[] {
  const now = 1735000000000;
  // Hand-crafted vector calligraphy flourish + sample geometry on pitch-black page
  const strokes: Stroke[] = [
    // Highlighter swipe behind title
    {
      id: 'welcome-hl-1',
      tool: 'highlighter',
      color: '#fde047',
      widthMm: 6.5,
      opacity: 0.36,
      points: [
        { x: 94, y: 122, pressure: 0.5 },
        { x: 382, y: 122, pressure: 0.5 },
      ],
      isShape: true,
      shapeType: 'line',
      createdAt: now,
    },
    // "L" in Lekhan
    {
      id: 'welcome-l',
      tool: 'fountain',
      color: '#f8fafc',
      widthMm: 2.2,
      opacity: 1,
      points: [
        { x: 108, y: 78, pressure: 0.42 },
        { x: 106, y: 126, pressure: 0.85 },
        { x: 134, y: 126, pressure: 0.48 },
      ],
      createdAt: now + 1,
    },
    // Flowing cursive "ekhan"
    {
      id: 'welcome-ekhan',
      tool: 'fountain',
      color: '#f8fafc',
      widthMm: 2.0,
      opacity: 1,
      points: [
        // e
        { x: 144, y: 114, pressure: 0.45 },
        { x: 162, y: 110, pressure: 0.65 },
        { x: 156, y: 100, pressure: 0.5 },
        { x: 144, y: 110, pressure: 0.78 },
        { x: 158, y: 126, pressure: 0.62 },
        // k
        { x: 176, y: 78, pressure: 0.42 },
        { x: 174, y: 126, pressure: 0.82 },
        { x: 176, y: 114, pressure: 0.52 },
        { x: 196, y: 100, pressure: 0.48 },
        { x: 178, y: 114, pressure: 0.68 },
        { x: 198, y: 126, pressure: 0.72 },
        // h
        { x: 212, y: 78, pressure: 0.42 },
        { x: 210, y: 126, pressure: 0.82 },
        { x: 212, y: 112, pressure: 0.55 },
        { x: 224, y: 102, pressure: 0.48 },
        { x: 234, y: 108, pressure: 0.72 },
        { x: 236, y: 126, pressure: 0.68 },
        // a
        { x: 266, y: 106, pressure: 0.52 },
        { x: 254, y: 102, pressure: 0.48 },
        { x: 246, y: 114, pressure: 0.76 },
        { x: 254, y: 126, pressure: 0.68 },
        { x: 268, y: 110, pressure: 0.48 },
        { x: 272, y: 126, pressure: 0.75 },
        // n
        { x: 286, y: 104, pressure: 0.62 },
        { x: 286, y: 126, pressure: 0.8 },
        { x: 288, y: 110, pressure: 0.52 },
        { x: 300, y: 102, pressure: 0.5 },
        { x: 310, y: 110, pressure: 0.78 },
        { x: 314, y: 126, pressure: 0.68 },
        { x: 326, y: 120, pressure: 0.4 },
      ],
      createdAt: now + 2,
    },
    // Cyan underline flourish
    {
      id: 'welcome-flourish',
      tool: 'fountain',
      color: '#22d3ee',
      widthMm: 1.6,
      opacity: 1,
      points: makeWavePoints(102, 152, 372, 152, 4, 1.5, 32),
      createdAt: now + 3,
    },
    // Snapped Vector Geometry Showcase: Box -> Arrow -> Circle
    {
      id: 'welcome-box',
      tool: 'ballpoint',
      color: '#22d3ee',
      widthMm: 1.3,
      opacity: 1,
      points: makeRectPoints(104, 244, 184, 96),
      isShape: true,
      shapeType: 'rectangle',
      createdAt: now + 4,
    },
    {
      id: 'welcome-arrow',
      tool: 'ballpoint',
      color: '#fde047',
      widthMm: 1.4,
      opacity: 1,
      points: makeArrowPoints(308, 292, 434, 292),
      isShape: true,
      shapeType: 'arrow',
      createdAt: now + 5,
    },
    {
      id: 'welcome-circle',
      tool: 'ballpoint',
      color: '#4ade80',
      widthMm: 1.3,
      opacity: 1,
      points: makeCirclePoints(512, 292, 54, 48),
      isShape: true,
      shapeType: 'circle',
      createdAt: now + 6,
    },
    // Pressure curve wave inside the box
    {
      id: 'welcome-wave',
      tool: 'fountain',
      color: '#f8fafc',
      widthMm: 1.8,
      opacity: 1,
      points: makeWavePoints(124, 292, 268, 292, 22, 2, 36),
      createdAt: now + 7,
    },
    // Highlighter pass behind wave
    {
      id: 'welcome-hl-2',
      tool: 'highlighter',
      color: '#22d3ee',
      widthMm: 5.5,
      opacity: 0.3,
      points: [
        { x: 464, y: 292, pressure: 0.5 },
        { x: 560, y: 292, pressure: 0.5 },
      ],
      isShape: true,
      shapeType: 'line',
      createdAt: now + 8,
    },
    // Crimson sketch check mark inside circle
    {
      id: 'welcome-check',
      tool: 'fountain',
      color: '#f43f5e',
      widthMm: 2.1,
      opacity: 1,
      points: [
        { x: 488, y: 292, pressure: 0.45 },
        { x: 505, y: 310, pressure: 0.88 },
        { x: 538, y: 272, pressure: 0.4 },
      ],
      createdAt: now + 9,
    },
  ];
  return strokes;
}

export function createWelcomeNotebook(): Notebook {
  const now = Date.now();
  return {
    id: 'nb-welcome-studio',
    title: 'Welcome & Tablet Quickstart',
    createdAt: now,
    updatedAt: now,
    defaultTemplate: 'dotted',
    defaultTheme: 'pitch-black',
    coverId: 'midnight-indigo',
    starred: true,
    pages: [
      {
        id: 'page-welcome-1',
        width: STANDARD_PAGE_WIDTH,
        height: STANDARD_PAGE_HEIGHT,
        template: 'dotted',
        theme: 'pitch-black',
        strokes: makeLetterStrokes(),
        images: [],
        label: 'Dark Ink Studio',
      },
      {
        id: 'page-welcome-2',
        width: STANDARD_PAGE_WIDTH,
        height: STANDARD_PAGE_HEIGHT,
        template: 'cornell',
        theme: 'dark-slate',
        strokes: [
          {
            id: 'cornell-sample-1',
            tool: 'fountain',
            color: '#22d3ee',
            widthMm: 1.5,
            opacity: 1,
            points: makeWavePoints(240, 152, 540, 152, 4, 2, 28),
            createdAt: now,
          },
          {
            id: 'cornell-sample-2',
            tool: 'highlighter',
            color: '#fde047',
            widthMm: 5.5,
            opacity: 0.34,
            points: [
              { x: 238, y: 152, pressure: 0.5 },
              { x: 544, y: 152, pressure: 0.5 },
            ],
            isShape: true,
            shapeType: 'line',
            createdAt: now + 1,
          },
        ],
        images: [],
        label: 'Cornell Notes',
      },
      {
        id: 'page-welcome-3',
        width: STANDARD_PAGE_WIDTH,
        height: STANDARD_PAGE_HEIGHT,
        template: 'ruled',
        theme: 'warm-paper',
        strokes: [
          {
            id: 'warm-sample-1',
            tool: 'fountain',
            color: '#0f172a',
            widthMm: 1.4,
            opacity: 1,
            points: makeWavePoints(110, 148, 380, 148, 6, 3, 32),
            createdAt: now,
          },
        ],
        images: [],
        label: 'Warm Paper Study',
      },
    ],
  };
}

export function createBlankNotebook(
  title: string,
  template: Notebook['defaultTemplate'] = 'dotted',
  theme: Notebook['defaultTheme'] = 'pitch-black',
  customBgColor?: string,
  pageSize?: { width: number; height: number },
  coverId?: Notebook['coverId'],
  folderId?: string | null
): Notebook {
  const now = Date.now();
  const pageWidth = pageSize?.width ?? STANDARD_PAGE_WIDTH;
  const pageHeight = pageSize?.height ?? STANDARD_PAGE_HEIGHT;
  return {
    id: `nb-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    createdAt: now,
    updatedAt: now,
    defaultTemplate: template,
    defaultTheme: theme,
    defaultCustomBgColor: customBgColor,
    defaultPageWidth: pageWidth,
    defaultPageHeight: pageHeight,
    coverId,
    folderId: folderId ?? null,
    pages: [
      {
        id: `page-${now.toString(36)}-1`,
        width: pageWidth,
        height: pageHeight,
        template,
        theme,
        customBgColor,
        strokes: [],
        images: [],
      },
    ],
  };
}
