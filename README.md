# Vellum Note

A vector handwriting, stylus ink, and PDF annotation studio built for desktop graphics tablets and everyday note-taking, with offline Progressive Web App (PWA) storage.

---

## Features

- **Vector Handwriting & Ink Engine**
  - Smooth, pressure- and velocity-responsive **Fountain Pen**, **Ballpoint Pen**, and **Highlighter**.
  - Fine-nib precision starting at **0.6 mm** (up to 5.0 mm for pens and 2.0–10.0 mm for highlighters) with adjustable opacity.
  - **Hold-to-Snap Shape Recognition**: Pause briefly at the end of a stroke to snap lines, arrows, rectangles, circles, and triangles.
- **Smart Erasing & Lasso Selection**
  - **Stroke Eraser** and **Precision Eraser**, plus a **Highlighter Only** toggle.
  - Instant **stylus barrel-button / right-click** erasing while drawing.
  - **Lasso Tool** to select ink strokes and images to move, recolor, duplicate, or delete.
- **PDF & Image Workflow**
  - Import multi-page PDFs (append into the current notebook or open as a new notebook) powered by `pdfjs-dist`.
  - Insert images (`PNG`, `JPG`, `WebP`, `GIF`) via toolbar, drag-and-drop, or clipboard paste, with move, resize, rotate, and crop controls.
  - Export notebooks with ink, text, images, and custom page backgrounds into clean PDFs via `pdf-lib`.
- **Right-Click Context Menu & Text Boxes**
  - Right-click anywhere on the canvas to paste copied text or images, open the Quick Paste dialog, add editable text boxes, insert images, import PDFs, or manage selected items.
- **Custom Templates & Any Page Color**
  - Five layouts: **Blank**, **Ruled**, **Grid**, **Dotted**, and **Cornell**.
  - Built-in paper themes (**Pitch Black**, **Dark Slate**, **Warm Paper**, **Pure White**), quick color presets, and a **custom hex/color picker** with automatic contrast-aware ruling lines—applied per page or across all pages.
- **Offline-First & Installable PWA**
  - Notebooks, strokes, images, and PDF assets auto-save locally in browser **IndexedDB** (`vellum-note`).
  - Export and restore full notebook backups as JSON from the **Library** drawer.
  - Installable as a standalone desktop/browser app via PWA support (`vite-plugin-pwa`).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **PDF Processing:** `pdfjs-dist` (rendering/import), `pdf-lib` (export)
- **Icons & Motion:** `lucide-react`, `motion`
- **Offline & PWA:** IndexedDB + `vite-plugin-pwa`

---

## Getting Started Locally (Windows / macOS / Linux)

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or newer recommended)
- npm (included with Node.js)

### Installation & Running

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd <your-repo-folder>
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```
   Open **http://localhost:3000** in Chrome or Edge.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite dev server on port `3000` with live reload |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |
| `npm run clean` | Removes `dist/` |

---

## Keyboard & Tablet Shortcuts

| Shortcut / Gesture | Action |
| :--- | :--- |
| `P` / `B` / `H` | Switch to **Fountain Pen**, **Ballpoint Pen**, or **Highlighter** |
| `E` / `L` / `V` | Switch to **Eraser**, **Lasso Select**, or **Pan & Select** |
| `F` | Toggle **Fullscreen Focus** mode |
| `Ctrl + Z` / `Ctrl + Y` | **Undo** / **Redo** |
| `Ctrl + C` / `Ctrl + V` | **Copy** / **Paste** text boxes or images at cursor |
| `Right-Click` (on page) | Open canvas context menu (Paste, Add Text Box, Insert Image/PDF, Page actions) |
| `Space + Drag` | Pan around the canvas |
| `Ctrl + Scroll` (or `Ctrl +` / `-` / `0`) | Zoom in, zoom out, or reset zoom to 100% |
| `Hold still at stroke end` | Snap stroke to a clean geometric shape |
| `Delete` / `Backspace` | Delete selected strokes, image, or text box |
| `Esc` | Clear active selection / exit current edit mode |

---

## Project Structure

```text
├── public/                 # Static PWA icons and favicon
├── src/
│   ├── components/         # UI toolbar, page canvas, sidebar, context menu, library drawer, PWA controls
│   ├── engine/             # Vector ink smoothing, pressure curves, shape snapping, hit-testing
│   ├── hooks/              # PWA install hook
│   ├── types/              # TypeScript interfaces for notebooks, pages, strokes, images, and text
│   ├── utils/              # IndexedDB storage, PDF import/export, page color contrast helpers
│   ├── App.tsx             # Main studio workspace and state management
│   ├── index.css           # Tailwind CSS entry & styling
│   └── main.tsx            # React entry point
├── index.html
├── package.json
└── vite.config.ts          # Vite & PWA manifest/service-worker configuration
```
