<div align="center">

<img src="public/pwa-512x512.png" alt="Vellum Note icon" width="76" height="76" />

# Vellum Note

**A vector handwriting, stylus ink, and PDF annotation studio for Windows desktops, graphics tablets, and offline PWA workspaces.**

[![Windows Installer](https://img.shields.io/badge/Windows-Vellum--Note--Setup.exe-0078D4?style=flat-square&logo=windows)](.github/workflows/build-windows-exe.yml)
[![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Electron](https://img.shields.io/badge/Electron-Desktop-47848F?style=flat-square&logo=electron&logoColor=white)](electron/main.cjs)
[![Offline PWA](https://img.shields.io/badge/PWA-Offline--First-0EA5E9?style=flat-square)](vite.config.ts)

<br />

<img src="docs/screenshots/workspace-dark.png" alt="Vellum Note Dark Mode Workspace" width="100%" />

</div>

---

## Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/workspace-dark.png" alt="Dark Mode Studio and Shape Snap" width="100%" />
      <br />
      <sub><strong>Vector Ink & Shape Snap</strong> — Fountain pen, highlighter, opacity control, and auto-snapped geometry in Pitch Black mode</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/lasso-context-menu.png" alt="Lasso Selection and Right-Click Cut Copy Paste" width="100%" />
      <br />
      <sub><strong>Lasso & Right-Click Menu</strong> — Cut (<code>Ctrl+X</code>), Copy (<code>Ctrl+C</code>), Paste (<code>Ctrl+V</code>) at cursor, Duplicate, or Delete selections</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/library-drawer.png" alt="Notebooks Library, Page Sizes and Storage Folder" width="100%" />
      <br />
      <sub><strong>Library & Custom Storage</strong> — Create notebooks with preset page sizes, import/export <code>.note</code> files, or pick a local storage folder</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/workspace-light.png" alt="Light Mode with Warm Ruled Paper" width="100%" />
      <br />
      <sub><strong>Light Mode & Warm Paper</strong> — Ruled, Grid, Dotted, Blank, and Cornell layouts with instant light/dark workspace switching</sub>
    </td>
  </tr>
</table>

---

## Key Features

### Vector Handwriting & Shape Recognition
- **Pressure- & Velocity-Responsive Pens:** Smooth **Fountain Pen**, **Ballpoint Pen**, and **Highlighter** tuned for graphics tablets (including XP-Pen and Wacom with Windows Ink) as well as mouse input.
- **Precision Nib & Opacity Controls:** Fine nib widths starting at **0.6 mm** (up to **5.0 mm** for pens and **2.0–10.0 mm** for highlighters) with an interactive **Opacity** slider (`10%–100%`).
- **Hold-to-Snap Geometry:** Pause briefly at the end of a stroke to snap hand-drawn lines, arrows, rectangles, circles, and triangles into crisp vector shapes.

### Lasso Selection, Cut / Copy / Paste & Context Menu
- **Full Lasso Clipboard:** Select freehand strokes, shapes, text boxes, and images with the **Lasso (`L`)** tool, then **Right-Click** inside the selection or use **`Ctrl+X` / `Ctrl+C` / `Ctrl+V`** to **Cut**, **Copy**, and **Paste** at your cursor across pages.
- **Transform & Recolor:** Drag to move, rotate via the handle, recolor selected strokes, duplicate, or delete cleanly.
- **Canvas Right-Click Menu:** Right-click anywhere on a page to paste clipboard text or images, insert text boxes, import images/PDFs, add blank pages, or fit page width.

### Smart Erasing
- **Stroke & Precision Erasers** with a dedicated **Highlighter Only** toggle so highlights can be cleared without touching pen notes.
- **Stylus Barrel Button Support:** Hold your pen's barrel eraser button while writing to erase immediately.

### Page Sizes, Orientations & Custom Paper
- **Seven Page Presets + Orientation Toggle:** Choose **US Letter**, **A4 Standard**, **A5 Compact**, **US Legal**, **A3 Large**, **16:9 Slide**, or **Square 1:1** in **Portrait** or **Landscape**—when creating a notebook, for the active page, or across all pages.
- **Five Page Templates:** **Blank**, **Ruled**, **Grid**, **Dotted**, and proportional **Cornell** notes.
- **Any Paper Color:** Built-in presets (**Pitch Black**, **Dark Slate**, **Warm Paper**, **Pure White**) plus a custom hex color picker with contrast-aware ruling lines.

### PDF Annotation, Images & Vector Export
- **Import Multi-Page PDFs:** Open a PDF as a new notebook or append its pages into the current notebook (rendered locally with `pdfjs-dist`).
- **Image Insertion & Editing:** Insert `PNG`, `JPG`, `WebP`, or `GIF` images via toolbar, drag-and-drop, or paste—complete with move, resize, rotate, and crop controls.
- **Vector PDF Export:** Export single pages or entire notebooks with ink, text, images, and page backgrounds using `pdf-lib`.

### Local Storage Folder & Portable `.note` Backups
- **Choose Storage Folder (Windows Desktop & Chromium):** Pick any folder on your PC (such as `D:\VellumNotes`) from **Library → Storage Folder** to auto-save notebooks and PDF assets directly to disk in a readable folder structure (`notebooks/` + `pdf-assets/`).
- **Offline-First Browser Fallback:** Saves automatically to IndexedDB when no custom folder is selected.
- **`.note` Backups:** Export and import portable `.note` backup files anytime to move notebooks between computers or tablets.

---

## Windows Desktop App (`.exe`)

This repository includes an Electron wrapper (`electron/`) and an automated GitHub Actions workflow (`.github/workflows/build-windows-exe.yml`) that compiles **`Vellum-Note-Setup.exe`** automatically on Windows runners.

### Downloading the Installer from GitHub
1. Push your changes to `main` (or trigger the workflow manually from **Actions → Build Windows Installer (.exe) → Run workflow**).
2. Open the completed workflow run in the **Actions** tab.
3. Scroll to **Artifacts** and download **`Vellum-Note-Windows-Installer`** to extract `Vellum-Note-Setup.exe`.

### Updating an Existing Installation
- **No need to uninstall first:** Running a newer `Vellum-Note-Setup.exe` installs directly over the existing version.
- Your notebooks remain intact—both in local app storage and in any custom **Storage Folder** you selected (e.g., on `D:\`).

> **Windows SmartScreen Note:** Because the community build is unsigned, Windows may show *"Windows protected your PC"* on first launch. Click **More info → Run anyway** to run the installer.

---

## Using on Tablets (PWA)

Vellum Note also works as an offline **Progressive Web App (PWA)** in **Google Chrome** or **Microsoft Edge**:
- Open the hosted web app in Chrome on your tablet and choose **Install app** / **Add to Home screen**.
- Use the **Pan & Select (`V`)** tool to scroll smoothly with fingers when needed, and transfer notebooks seamlessly between Windows and your tablet with **Export `.note` / Import `.note`**.

---

## Keyboard & Stylus Shortcuts

| Shortcut / Gesture | Action |
| :--- | :--- |
| `P` / `B` / `H` | Switch to **Fountain Pen**, **Ballpoint Pen**, or **Highlighter** |
| `E` / `L` / `V` | Switch to **Eraser**, **Lasso Select**, or **Pan & Select** |
| `Ctrl + X` / `Ctrl + C` / `Ctrl + V` | **Cut** / **Copy** / **Paste** lasso selection, text box, or image at cursor |
| `Ctrl + Z` / `Ctrl + Y` | **Undo** / **Redo** (`Ctrl + Shift + Z` also supported) |
| `Right-Click` | Open canvas menu (Cut/Copy/Paste selection, Add Text Box, Insert Image/PDF, Page actions) |
| `Delete` / `Backspace` | Delete active lasso selection, image, or text box |
| `Space + Drag` | Pan around the canvas |
| `Ctrl + Scroll` / `Ctrl + =` / `Ctrl + -` / `Ctrl + 0` | Zoom in, zoom out, or fit page to width |
| `F` | Toggle **Fullscreen Focus** mode |
| `?` | Open / close the **Shortcuts** modal |
| `Esc` | Clear active selection or exit edit mode |
| `Hold still at stroke end` | Snap stroke to a clean geometric shape |
| `Stylus Barrel Button` | Instant eraser while writing (Windows Ink) |

---

## Tech Stack & Local Development

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react`, `motion`
- **Desktop Wrapper:** Electron, `electron-builder` (NSIS Windows x64 installer)
- **PDF Engine:** `pdfjs-dist` (import & rendering), `pdf-lib` (vector PDF export)
- **Offline Storage:** Custom Electron filesystem bridge (`window.vellumDesktop`), IndexedDB, and `vite-plugin-pwa`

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

---

## Project Structure

```text
├── .github/workflows/       # GitHub Actions workflow building Vellum-Note-Setup.exe
├── docs/screenshots/        # Repository showcase screenshots
├── electron/                # Electron main process, sandboxed preload bridge, custom storage manager
├── public/                  # App icons & PWA manifest assets
├── src/
│   ├── components/          # Toolbar, sidebar, page canvas, lasso overlay, context menu, library drawer
│   ├── engine/              # Vector ink smoothing, pressure curves, shape recognition, hit-testing
│   ├── hooks/               # PWA install & update hooks
│   ├── types/               # TypeScript models for notebooks, pages, strokes, images, and text boxes
│   ├── utils/               # Page sizes, lasso clipboard, storage adapter, PDF import/export, shortcuts
│   ├── App.tsx              # Main studio workspace and state management
│   ├── index.css            # Tailwind CSS styling
│   └── main.tsx             # React entry point
├── electron-builder.yml     # Windows NSIS installer configuration
├── index.html
├── package.json
└── vite.config.ts           # Vite & PWA service worker configuration
```
