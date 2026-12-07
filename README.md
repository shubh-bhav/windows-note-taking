<div align="center">

<img src="public/pwa-512x512.png" alt="Vellum Note icon" width="80" height="80" />

# Vellum Note

**A tactile bookshelf notebook library, vector handwriting studio, and PDF annotation workspace for Windows desktops, graphics tablets, and offline PWAs.**

[![Windows Installer](https://img.shields.io/badge/Windows-Vellum--Note--Setup.exe-0078D4?style=flat-square&logo=windows)](.github/workflows/build-windows-exe.yml)
[![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Electron](https://img.shields.io/badge/Electron-Desktop-47848F?style=flat-square&logo=electron&logoColor=white)](electron/main.cjs)
[![Offline PWA](https://img.shields.io/badge/PWA-Offline--First-0EA5E9?style=flat-square)](vite.config.ts)

<br />

<img src="docs/screenshots/dashboard-dark.png" alt="Vellum Note Full-Screen Bookshelf Dashboard in Dark Mode" width="100%" />

<sub><strong>Full-Screen Bookshelf Dashboard (Dark Mode)</strong> — Launches directly into your hardcover notebook shelves with folder filters, search, storage controls, and sculpted 3D walnut planks.</sub>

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
      <sub><strong>Writing Studio &amp; Solid Floating Dock</strong><br />Pressure-responsive Fountain &amp; Ballpoint pens, Highlighter, shape snap, collapsible page sidebar, and a repositionable dock (Bottom / Top / Left).</sub>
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
      <sub><strong>All Pages Grid Overview</strong><br />Browse high-clarity page thumbnails across any notebook—search by title or page number, filter Titled/PDF pages, reorder, duplicate, or add pages.</sub>
    </td>
  </tr>
</table>

---

## Layout & Workspace Design

Vellum Note opens straight into a distraction-free **Bookshelf Dashboard** designed for Windows desktops and pen tablets, then transitions smoothly into a precision **Writing Studio**:

1. **Bookshelf Dashboard (Startup View):**
   - **Left Navigation Rail:** Instant filters for **All Notebooks**, **Starred**, and **PDF Notebooks**, user-created **Folders** with item counts, and the **Storage & Backups** card (`Choose Folder`, `Export .note`, `Import .note`).
   - **Responsive 3D Shelf Stage:** Automatically arranges your hardcover notebooks onto sculpted wooden shelf planks across both Grid Shelf and List views, including inside custom folders with breadcrumb navigation (`All Notebooks / Folder`).
2. **Writing Studio:**
   - **Top Studio Header:** Collapsible sidebar toggle, `Library` return button, inline editable notebook title, `Page X/Y` Grid Overview trigger, zoom stepper (`+` / `-` / `Fit`), `Shortcuts`, Fullscreen focus (`F`), Studio Theme Picker, Dark/Light switch, and `Export PDF`.
   - **Collapsible Page Sidebar:** Per-page or all-pages **Page Setup** (templates, paper colors, custom hex picker, 7 page sizes, Portrait/Landscape orientation) plus live page thumbnails or compact title list.
   - **Solid Floating Tool Dock:** Anchor to **Bottom**, **Top**, or **Left** edge with Undo/Redo, Fountain Pen, Ballpoint Pen, Highlighter, Eraser, Lasso, Pan & Select, inline nib/opacity popover, 4 customizable quick pen presets, Image import, PDF import, and anchor switcher.

---

## Key Features

### Hardcover Bookshelf, Covers & Folders
- **Dashboard-First Launch:** Opens directly to your notebook library so you can browse shelves, create notebooks, import PDFs, or click **Resume Note** to jump straight back to your active page.
- **8 Luxury Hardcover Presets:** Crafted SVG book geometry with spine creases, elastic closure bands, layered fore-edge page blocks, and inlaid title plates across four collections:
  - **Leather:** *Obsidian Pebble*, *Saddle Cognac*
  - **Linen:** *Warm Oat Linen*, *Terracotta Cloth*
  - **Botanical:** *Sage Botanical*, *Teal Canopy*
  - **Waves:** *Midnight Wave*, *Dawn Sandstone*
- **Folders & Organization:** Create color-tagged folders, move notebooks between folders from the card menu, star favorites, search across notebook/page titles, and sort by *Recently Edited*, *Title A–Z*, or *Most Pages*.

### 6 Warm Dual-Mode Studio Themes
- Personalize workspace chrome independently from paper colors with **Amber Ember**, **Terracotta Clay**, **Bronze Patina**, **Olive Grove**, **Copper Forge**, and **Espresso Roast**—each tuned for both **Dark** and **Light** modes.

### Vector Handwriting, Quick Presets & Shape Recognition
- **Pressure- & Velocity-Responsive Ink:** Smooth **Fountain Pen (`P`)**, **Ballpoint Pen (`B`)**, and **Highlighter (`H`)** tuned for graphics tablets (XP-Pen, Wacom, Windows Ink) and mouse input.
- **Fine Nib & Opacity Controls:** Nib widths from **0.6 mm–5.0 mm** for pens and **2.0–10.0 mm** for highlighters, interactive **Opacity** slider (`10%–100%`), and **4 saveable quick pen presets**.
- **Hold-to-Snap Geometry:** Pause briefly at the end of a stroke to snap lines, arrows, rectangles, circles, and triangles into crisp vector geometry.

### Lasso Clipboard, Smart Erasing & Context Menu
- **Full Lasso Clipboard:** Circle strokes, shapes, text boxes, or images with **Lasso (`L`)**, recolor or duplicate inline, rotate with the top handle, or **Cut / Copy / Paste** across pages via `Ctrl+X / Ctrl+C / Ctrl+V` or right-click.
- **Smart Erasers:** **Stroke Eraser** and **Precision Eraser** with a **Highlighter Only** toggle plus instant **stylus barrel button** erasing.
- **Canvas Right-Click Menu:** Paste clipboard text/images, insert rich text boxes, import images or PDFs, add blank pages, or fit page width right at the cursor.

### Page Sizes, Templates, PDFs & Local Storage
- **7 Page Sizes & Orientations:** **US Letter**, **A4 Standard**, **A5 Compact**, **US Legal**, **A3 Large**, **16:9 Slide**, and **Square 1:1** in **Portrait** or **Landscape**.
- **5 Page Templates & Any Paper Color:** **Blank**, **Ruled**, **Grid**, **Dotted**, and proportional **Cornell** layouts on **Pitch Black**, **Dark Slate**, **Warm Paper**, **Pure White**, or any custom hex color with contrast-aware ruling lines.
- **Multi-Page PDF Import & Vector Export:** Import PDFs as new notebooks or append to existing ones (`pdfjs-dist`), insert/crop/resize images, and export single pages, selected pages, or full notebooks as crisp vector PDFs (`pdf-lib`).
- **Custom Storage Folder & `.note` Backups:** Select any local folder on Windows (e.g. `D:\VellumNotes`) to auto-save notebooks (`notebooks/` + `pdf-assets/`), fall back seamlessly to offline IndexedDB, or export/import portable `.note` backup bundles.

---

## Windows Desktop Installer (`.exe`)

This repository includes an Electron desktop wrapper (`electron/`) and an automated GitHub Actions workflow (`.github/workflows/build-windows-exe.yml`) that compiles **`Vellum-Note-Setup.exe`** using `electron-builder`.

### Downloading the Installer from GitHub Actions
1. Push your changes to `main` (or trigger manually under **Actions → Build Windows Installer (.exe) → Run workflow**).
2. Open the completed workflow run in the **Actions** tab.
3. Download **`Vellum-Note-Windows-Installer`** under **Artifacts** and extract **`Vellum-Note-Setup.exe`**.

### Updating an Existing Installation
- Run the newer `Vellum-Note-Setup.exe` directly over your existing installation—your notebooks remain safe in local app storage and in any custom **Storage Folder** you configured.
- **Windows SmartScreen:** Because community builds are unsigned, click **More info → Run anyway** on first launch if Windows prompts *"Windows protected your PC"*.

---

## Using on Tablets (Offline PWA)

Vellum Note also runs as an installable, offline-capable **Progressive Web App (PWA)** in **Google Chrome** or **Microsoft Edge**:
- Open the web app on your tablet and choose **Install app** / **Add to Home screen**.
- Use **Pan & Select (`V`)** for smooth touch scrolling and move notebooks between desktop and tablet via **Export `.note` / Import `.note`**.

---

## Keyboard & Stylus Shortcuts

| Shortcut / Gesture | Action |
| :--- | :--- |
| `P` / `B` / `H` | Switch to **Fountain Pen**, **Ballpoint Pen**, or **Highlighter** |
| `E` / `L` / `V` | Switch to **Eraser**, **Lasso Select**, or **Pan & Select** |
| `Ctrl + X` / `Ctrl + C` / `Ctrl + V` | **Cut** / **Copy** / **Paste** lasso selection, text box, or image at cursor |
| `Ctrl + Z` / `Ctrl + Y` | **Undo** / **Redo** (`Ctrl + Shift + Z` also supported) |
| `Right-Click` | Open canvas context menu (Cut/Copy/Paste, Add Text Box, Insert Image/PDF, Page actions) |
| `Delete` / `Backspace` | Delete active lasso selection, image, or text box |
| `Space + Drag` | Pan around the canvas |
| `Ctrl + Scroll` / `Ctrl + =` / `Ctrl + -` / `Ctrl + 0` | Zoom in, zoom out, or fit page to width |
| `F` | Toggle **Fullscreen Focus** mode |
| `?` | Open / close the **Shortcuts** reference modal |
| `Esc` | Clear active selection or close open modals/popovers |
| `Hold still at stroke end` | Snap freehand stroke to a clean geometric shape |
| `Stylus Barrel Button` | Instant eraser while writing (Windows Ink) |

---

## Tech Stack & Local Development

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react`, `motion`
- **Desktop Wrapper:** Electron, `electron-builder` (NSIS Windows x64 installer)
- **PDF Engine:** `pdfjs-dist` (local PDF rendering), `pdf-lib` (vector PDF export)
- **Offline Storage:** Electron native folder bridge (`window.vellumDesktop`), IndexedDB, and `vite-plugin-pwa`

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or newer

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
| `npm run build` | Build the production web bundle into `dist/` |
| `npm run preview` | Preview the production web build locally |
| `npm run electron:build` | Build the desktop renderer bundle for Electron |
| `npm run electron:dist:win` | Build `release/Vellum-Note-Setup.exe` (Windows x64 NSIS installer) |
| `npm run clean` | Remove `dist/` and `release/` build artifacts |
| `npx tsx --test src/engine/*.test.ts src/utils/*.test.ts electron/*.test.ts` | Run the unit test suite for ink engine, bookshelf, themes, clipboard, PDF, and desktop storage |

---

## Project Structure

```text
├── .github/workflows/       # GitHub Actions workflow building Vellum-Note-Setup.exe
├── docs/screenshots/        # README showcase screenshots
├── electron/                # Electron main process, sandboxed preload bridge, disk storage manager & tests
├── public/                  # App icons & PWA manifest assets
├── src/
│   ├── components/          # Bookshelf dashboard, cover art, studio theme picker, floating dock,
│   │                        # page canvas, sidebar, grid overview, lasso overlay & context menu
│   ├── engine/              # Vector ink smoothing, pressure curves, shape recognition & unit tests
│   ├── hooks/               # PWA install & service-worker update hooks
│   ├── types/               # TypeScript models for notebooks, folders, covers, themes, pages & strokes
│   ├── utils/               # Bookshelf helpers, studio themes, page sizes, pen presets,
│   │                        # lasso clipboard, storage adapter, PDF import/export & tests
│   ├── App.tsx              # Main studio workspace and application state
│   ├── index.css            # Tailwind CSS v4 + studio theme & 3D bookshelf CSS variables
│   └── main.tsx             # React entry point
├── electron-builder.yml     # Windows NSIS installer configuration
├── index.html
├── package.json
└── vite.config.ts           # Vite & PWA configuration
```
