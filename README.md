<div align="center">

<img src="public/pwa-512x512.png" alt="Lekhan logo" width="88" height="88" />

# Lekhan

**A tactile bookshelf notebook library, vector handwriting studio, and PDF annotation workspace for Windows 10/11 desktops, graphics tablets, and offline PWAs.**

[![Windows Installer](https://img.shields.io/badge/Windows-Lekan%20Final%20Build%20v1-0078D4?style=flat-square&logo=windows)](.github/workflows/build-windows-exe.yml)
[![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Electron](https://img.shields.io/badge/Electron-Desktop-47848F?style=flat-square&logo=electron&logoColor=white)](electron/main.cjs)
[![Offline PWA](https://img.shields.io/badge/PWA-Offline--First-0EA5E9?style=flat-square)](vite.config.ts)

<br />

<img src="docs/screenshots/dashboard-dark.png" alt="Lekhan Full-Screen Bookshelf Dashboard in Dark Mode" width="100%" />

<sub><strong>Full-Screen Bookshelf Dashboard (Dark Mode)</strong> — Launches directly into your hardcover notebook shelves with ready-made template kits, folder filters, search, storage controls, and sculpted 3D walnut planks.</sub>

</div>

---

## Visual Tour & Layout Showcase

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/dashboard-light.png" alt="Light Mode Bookshelf Dashboard with Natural Oak Shelves" width="100%" />
      <br />
      <sub><strong>Light Mode Bookshelf &amp; Natural Oak Planks</strong><br />Warm parchment surround with natural oak shelves, Starred &amp; PDF filters, folder counters, and instant Dark/Light switching.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/cover-picker.png" alt="8 Luxury Hardcover Covers Studio Picker" width="100%" />
      <br />
      <sub><strong>8 Luxury Hardcover Covers &amp; Cover Studio</strong><br />Tactile spine, stitched/grain SVG textures, elastic closure band, page edges, and a one-click <strong>Change Cover</strong> studio dialog.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/workspace-dark.png" alt="Vector Writing Studio with Floating Tool Dock" width="100%" />
      <br />
      <sub><strong>Writing Studio &amp; Solid Floating Dock</strong><br />Pressure-responsive Fountain &amp; Ballpoint pens, Highlighter, Shapes, PDF Text Select, Snapshot cropper, collapsible page sidebar, and a repositionable dock (Bottom / Top / Left).</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/workspace-light-themes.png" alt="6 Warm Dual-Mode Studio Themes and Warm Ruled Paper" width="100%" />
      <br />
      <sub><strong>6 Warm Dual-Mode Studio Themes</strong><br />Switch between <em>Amber Ember</em>, <em>Terracotta Clay</em>, <em>Bronze Patina</em>, <em>Olive Grove</em>, <em>Copper Forge</em>, and <em>Espresso Roast</em> in Dark or Light mode.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/lasso-context-menu.png" alt="Lasso Selection, Quick Recolor Bar, and Canvas Context Menu" width="100%" />
      <br />
      <sub><strong>Lasso Clipboard &amp; Right-Click Menu</strong><br />Select strokes, shapes, text, and images with Lasso (<code>L</code>) to move, rotate, recolor, Cut (<code>Ctrl+X</code>), Copy (<code>Ctrl+C</code>), or Paste (<code>Ctrl+V</code>) at cursor.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/page-grid-overview.png" alt="All Pages Grid Overview Modal" width="100%" />
      <br />
      <sub><strong>All Pages Grid Overview</strong><br />Browse high-clarity page thumbnails across any notebook—search by title or page number, filter Titled/Bookmarked/PDF pages, reorder, duplicate, or insert template pages.</sub>
    </td>
  </tr>
</table>

---

## Layout & Workspace Design

Lekhan opens straight into a distraction-free **Bookshelf Dashboard** designed for Windows 10/11 desktops and pen tablets, then transitions smoothly into a precision **Writing Studio**:

1. **Bookshelf Dashboard (Startup View):**
   - **Left Navigation Rail:** Instant filters for **All Notebooks**, **Starred**, **PDF Notebooks**, **Template Kits**, **Trash**, user-created **Folders** with item counts, and the **Storage & Backups** card (`Choose Folder`, `Export .note`, `Import .note`).
   - **Responsive 3D Shelf Stage & Ready-Made Kits:** Automatically arranges your hardcover notebooks onto sculpted wooden shelf planks across Grid and List views, plus a curated **Template Gallery** of 8 multi-page starter kits you can launch with 1 click or customize.
2. **Writing Studio:**
   - **Multi-Tab Workspace:** Keep multiple notebooks or PDFs open side-by-side in tabs so you can reference a PDF in one tab and paste notes or snapshots into another.
   - **Top Studio Header:** Collapsible sidebar toggle, `Library` return button, inline editable notebook title, `Page X/Y` Grid Overview trigger, **Spread View (2-Up)** toggle, **Pomodoro Timer**, **Global Search**, zoom stepper (`+` / `-` / `Fit`), `Shortcuts`, Fullscreen focus (`F`), Studio Theme Picker, Dark/Light switch, and `Export PDF`.
   - **Collapsible Page Sidebar:** Per-page or all-pages **Page Setup**, **Add PDF**, **Add Page Split Button (`Add Page | ▾`)** to insert any single template or multi-page starter kit spread after the current page or at the end, plus live page thumbnails or compact title list.
   - **Solid Floating Tool Dock:** Anchor to **Bottom**, **Top**, or **Left** edge with Undo/Redo, Fountain Pen, Ballpoint Pen, Highlighter, Eraser, Shapes, Lasso, Hand (`Pan & Select`), PDF Text Select, Snapshot Capture, Sticky Notes, Straightedge Ruler, Handwriting Zoom Box, Image import, PDF import, and anchor switcher.

---

## Key Features

### Ready-Made Templates, Starter Kits & In-Notebook Page Insertion
- **12 Precision Page Templates:** **Blank**, **Ruled**, **Grid**, **Dotted**, **Cornell Notes**, **Daily Planner**, **Weekly Spread**, **Daily Journal**, **Habit Tracker**, **Meeting Notes**, **Engineering Grid**, and **Study Recall** with customizable line spacing and margin guides.
- **8 Curated Multi-Page Starter Kits:** Launch complete notebooks from the Template Gallery—including *Daily & Weekly Planner*, *Mindful Reflection Journal*, *30-Day Habit & Wellness Log*, *Academic & Exam Study Kit*, *Work & Meeting Action Book*, *Bullet & Dot-Grid Studio*, *Engineering & Lab Sketchbook*, and *Reading & Book Notes Log*.
- **Insert Templates & Spreads Anywhere:** Use the **Add Page** split button (`▾`) in the sidebar or page grid overview—or right-click any page and choose **Insert Template or Kit...**—to drop any single template or full starter kit spread right **After Current Page** or **At End**, automatically inheriting your notebook's paper tone and dimensions.

### Multi-Tab PDF Reference, Text Select & Annotated Snapshots
- **Side-by-Side Notebook & PDF Tabs:** Open PDFs and notebooks in separate workspace tabs for effortless cross-referencing.
- **PDF Text Select (`Text Select`):** Highlight and copy text directly from imported PDF pages (`Ctrl+C`) to paste into your notes without opening an external reader.
- **Annotated Snapshots (`Snapshot`):** Capture either a full page or a custom cropped region—including the underlying PDF/paper plus all of your ink, highlights, shapes, sticky notes, and images—directly to your system clipboard for instant `Ctrl+V` pasting.

### Vector Handwriting, Shapes, Hand Tool Editing & Lock Protection
- **Pressure- & Velocity-Responsive Ink:** Smooth **Fountain Pen (`P`)**, **Ballpoint Pen (`B`)**, and **Highlighter (`H`)** tuned for graphics tablets (XP-Pen, Wacom, Windows Ink) and mouse input, with **0.6–10 mm** widths, **10%–100%** opacity, and **4 saveable quick pen presets**.
- **Dedicated Shapes & Hold-to-Snap:** Draw crisp lines, arrows, rectangles, circles, triangles, diamonds, stars, and coordinate axes—either directly from the **Shapes** tool or by holding still at the end of a freehand stroke.
- **Hand Tool Control & Lock/Unlock:** Use the **Hand (`V`)** tool to select both **images** and **drawn shapes** with move, resize, and rotation handles; customize shape fill color, fill opacity, border color, thickness, and solid/dashed/dotted stroke styles; and **Lock/Unlock** images or shapes against accidental movement, edits, or erasing.

### Sticky Notes, Straightedge Ruler, Zoom Box & Pomodoro Focus
- **Sticky Notes & Text Boxes:** Drop resizable colored sticky notes and clean text cards anywhere on a page.
- **On-Canvas Straightedge Ruler & Handwriting Zoom Box:** Toggle a draggable, angle-snapping ruler for straight strokes or open a magnified handwriting zoom box for neat small-print note-taking.
- **Pomodoro Study Timer & Fullscreen Focus (`F`):** Built-in focus intervals and auto-hiding studio chrome for distraction-free study sessions.

### Hardcover Bookshelf, Themes, Local Storage & Windows 10 Optimizations
- **8 Luxury Hardcover Presets & Custom Folders:** Organize notebooks into color-tagged folders, star favorites, restore accidentally deleted notebooks from **Trash**, and search globally across all notebooks, page titles, sticky notes, and text boxes.
- **6 Warm Dual-Mode Studio Themes:** **Amber Ember**, **Terracotta Clay**, **Bronze Patina**, **Olive Grove**, **Copper Forge**, and **Espresso Roast** in both Dark and Light modes.
- **7 Page Sizes & Vector PDF Export:** **US Letter**, **A4 Standard**, **A5 Compact**, **US Legal**, **A3 Large**, **16:9 Slide**, and **Square 1:1** in **Portrait** or **Landscape**, with vector PDF export (`pdf-lib`, loaded on demand).
- **Windows 10 Reliability & Performance:** Viewport-windowed HiDPI canvas rendering, automatic off-screen GPU buffer release, retry-hardened atomic NTFS file writes (`electron/storageManager.cjs`), clean pre-quit disk flush, and portable `.note` backup bundles.

---

## Windows Desktop Installer (`.exe`) — Lekan Final Build v1

This repository includes an Electron desktop wrapper (`electron/`) and an automated GitHub Actions workflow (`.github/workflows/build-windows-exe.yml`) that runs type-checking, executes the full unit test suite, and packages **`Lekan-Final-Build-v1-Setup.exe`** for Windows 10/11 (64-bit).

### Downloading from GitHub Actions
1. Push your changes to `main` (or trigger manually under **Actions → Lekan Final Build v1 → Run workflow**).
2. Open the completed workflow run in the GitHub **Actions** tab.
3. Under **Artifacts**, download **`Lekan Final Build v1`**.
4. Extract the zip file and run **`Lekan-Final-Build-v1-Setup.exe`** on Windows 10/11.

### Updating an Existing Installation
- Run the new installer directly over any previous installation—your notebooks remain safe in local app storage and in any custom **Storage Folder** you selected.
- **Windows SmartScreen:** Because community builds are unsigned, click **More info → Run anyway** on first launch if Windows prompts *"Windows protected your PC"*.

---

## Using on Tablets (Offline PWA)

Lekhan also runs as an installable, offline-capable **Progressive Web App (PWA)** in **Google Chrome** or **Microsoft Edge**:
- Open the web app on your tablet and choose **Install app** / **Add to Home screen**.
- Use **Hand (`V`)** for smooth touch scrolling and move notebooks between Windows desktop and tablet via **Export `.note` / Import `.note`**.

---

## Keyboard & Stylus Shortcuts

| Shortcut / Gesture | Action |
| :--- | :--- |
| `P` / `B` / `H` | Switch to **Fountain Pen**, **Ballpoint Pen**, or **Highlighter** |
| `E` / `L` / `V` | Switch to **Eraser**, **Lasso Select**, or **Hand (Pan & Select)** |
| `Ctrl + X` / `Ctrl + C` / `Ctrl + V` | **Cut** / **Copy** / **Paste** lasso selection, text box, image, or PDF text |
| `Ctrl + Z` / `Ctrl + Y` | **Undo** / **Redo** (`Ctrl + Shift + Z` also supported) |
| `Right-Click` | Open canvas context menu (Paste, Add Text Box/Sticky Note, Insert Template/Kit, Image/PDF) |
| `Delete` / `Backspace` | Delete active selection, shape, image, sticky note, or text box |
| `Space + Drag` | Pan around the canvas |
| `Ctrl + Scroll` / `Ctrl + =` / `Ctrl + -` / `Ctrl + 0` | Zoom in, zoom out, or fit page to width |
| `G` | Open / close **All Pages Grid Overview** |
| `F` | Toggle **Fullscreen Focus** mode |
| `?` | Open / close the **Shortcuts** reference modal |
| `Esc` | Clear active selection or close open modals/popovers |
| `Hold still at stroke end` | Snap freehand stroke to a clean geometric shape |
| `Stylus Barrel Button` | Instant eraser while writing (Windows Ink) |

---

## Tech Stack & Local Development

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react`, `motion`
- **Desktop Wrapper:** Electron, `electron-builder` (NSIS Windows x64 installer)
- **PDF Engine:** `pdfjs-dist` (local PDF & text layer rendering), `pdf-lib` (lazy-loaded vector PDF export)
- **Offline Storage:** Electron native folder bridge (`window.vellumDesktop`), IndexedDB, and `vite-plugin-pwa`

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or newer (v22 recommended)

### Run Locally

```bash
git clone https://github.com/shubh-bhav/windows-note-taking.git
cd windows-note-taking
npm install
npm run dev
```

Open `http://localhost:3000` in Chrome or Edge.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server on port `3000` |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Run all unit tests (ink engine, presets, snapshots, PDF export, and Electron storage) |
| `npm run build` | Build the production web bundle into `dist/` |
| `npm run preview` | Preview the production web build locally |
| `npm run electron:build` | Build the desktop renderer bundle for Electron |
| `npm run electron:dist:win` | Build `release/Lekan-Final-Build-v1-Setup.exe` (Windows x64 NSIS installer) |
| `npm run clean` | Remove `dist/` and `release/` build artifacts |

---

## Project Structure

```text
├── .github/workflows/       # GitHub Actions workflow building "Lekan Final Build v1"
├── docs/screenshots/        # README showcase screenshots
├── electron/                # Electron main process, sandboxed preload bridge, atomic disk storage & tests
├── public/                  # App icons (win-icon.ico, SVG, PWA PNGs)
├── src/
│   ├── components/          # Bookshelf dashboard, template gallery, cover art, studio theme picker,
│   │                        # floating dock, canvas layers, sidebar, grid overview, split template picker & context menu
│   ├── engine/              # Vector ink smoothing, pressure curves, shape recognition & unit tests
│   ├── hooks/               # History stack, PWA install/updates & viewport windowing hooks
│   ├── types/               # TypeScript models for notebooks, folders, covers, themes, pages, shapes & strokes
│   ├── utils/               # Bookshelf helpers, 8 starter kits, 12 templates, snapshot capture, PDF import/export,
│   │                        # shape geometry, storage adapter, thumbnail cache & unit tests
│   ├── App.tsx              # Main studio workspace and application state
│   ├── index.css            # Tailwind CSS v4 + studio themes, PDF text layer & 3D shelf tokens
│   └── main.tsx             # React entry point
├── electron-builder.yml     # Windows NSIS installer configuration
├── index.html
├── package.json
└── vite.config.ts           # Vite & PWA configuration with chunk splitting
```
