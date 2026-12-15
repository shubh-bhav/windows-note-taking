import { degrees, LineCapStyle, PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from 'pdf-lib';
import { mmToPx, strokeToCenterlinePath, strokeToSvgPath } from '../engine/inkEngine';
import { Notebook, PageImage, PageText, StickyNote, StickyNoteColor } from '../types/notebook';
import { getStrokeDashArray, isClosedShapeKind } from './shapeGeometry';
import { getPagePalette, isDarkPageTheme } from './pageColor';
import { getCornellLayout } from './pageSizes';
import {
  getDiaryLayout,
  getEngineeringLayout,
  getHabitLayout,
  getJournalLayout,
  getJournalPlannerLayout,
  getMeetingLayout,
  getMindfulnessLayout,
  getPlannerLayout,
  getStudyLayout,
  getWeeklyLayout,
  resolvePageMarginPx,
  resolvePageSpacingPx,
} from './pageTemplates';
import { formatDisplayDateLabel } from './journalVault';
import { getPdfAsset } from './storage';

const STICKY_PDF_COLORS: Record<
  StickyNoteColor,
  { bg: [number, number, number]; border: [number, number, number]; text: [number, number, number] }
> = {
  amber: { bg: [0.996, 0.953, 0.78], border: [0.85, 0.65, 0.2], text: [0.27, 0.16, 0.04] },
  coral: { bg: [1, 0.894, 0.902], border: [0.88, 0.42, 0.48], text: [0.3, 0.08, 0.12] },
  sage: { bg: [0.863, 0.969, 0.886], border: [0.3, 0.66, 0.44], text: [0.06, 0.25, 0.14] },
  sky: { bg: [0.878, 0.949, 0.996], border: [0.25, 0.56, 0.85], text: [0.07, 0.18, 0.34] },
  lavender: { bg: [0.937, 0.914, 0.996], border: [0.54, 0.42, 0.84], text: [0.19, 0.12, 0.36] },
};

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

async function prepareImageBytesForPdf(
  img: PageImage
): Promise<{ bytes: Uint8Array; format: 'png' | 'jpg' }> {
  if (typeof document !== 'undefined') {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      el.onload = () => resolve();
      el.onerror = () => reject(new Error('Failed to load image for PDF export'));
      el.src = img.dataUrl;
    });

    const crop = img.crop ?? { x: 0, y: 0, w: 1, h: 1 };
    const sx = Math.round(crop.x * el.naturalWidth);
    const sy = Math.round(crop.y * el.naturalHeight);
    const sw = Math.max(1, Math.round(crop.w * el.naturalWidth));
    const sh = Math.max(1, Math.round(crop.h * el.naturalHeight));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(el, sx, sy, sw, sh, 0, 0, sw, sh);
      const pngDataUrl = canvas.toDataURL('image/png');
      const base64 = pngDataUrl.split(',')[1];
      const bin = atob(base64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return { bytes: out, format: 'png' };
    }
  }

  const isJpg = img.dataUrl.startsWith('data:image/jpeg') || img.dataUrl.startsWith('data:image/jpg');
  const base64 = img.dataUrl.split(',')[1] ?? '';
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { bytes: out, format: isJpg ? 'jpg' : 'png' };
}

function wrapTextLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Exports the entire notebook (or selected page IDs) as a crisp vector PDF using pdf-lib.
 */
export async function exportNotebookToPdf(
  notebook: Notebook,
  selectedPageIds?: string[],
  assetLookup?: (id: string) => Promise<ArrayBuffer | undefined>
): Promise<Uint8Array> {
  const outPdf = await PDFDocument.create();
  outPdf.setTitle(notebook.title || 'Lekhan');
  outPdf.setCreator('Lekhan Vector Studio');
  const helveticaFont = await outPdf.embedFont(StandardFonts.Helvetica);

  const sourcePdfCache = new Map<string, PDFDocument>();
  const targetPages = selectedPageIds?.length
    ? notebook.pages.filter((p) => selectedPageIds.includes(p.id))
    : notebook.pages;

  for (const page of targetPages) {
    let pdfPage: PDFPage;
    let pdfW: number;
    let pdfH: number;
    let scaleToPdf: number;

    if (page.pdfRef) {
      let srcDoc = sourcePdfCache.get(page.pdfRef.pdfAssetId);
      if (!srcDoc) {
        const raw = assetLookup
          ? await assetLookup(page.pdfRef.pdfAssetId)
          : (await getPdfAsset(page.pdfRef.pdfAssetId))?.data;
        if (raw) {
          srcDoc = await PDFDocument.load(raw);
          sourcePdfCache.set(page.pdfRef.pdfAssetId, srcDoc);
        }
      }
      if (srcDoc && page.pdfRef.pageIndex < srcDoc.getPageCount()) {
        const [copied] = await outPdf.copyPages(srcDoc, [page.pdfRef.pageIndex]);
        pdfPage = outPdf.addPage(copied);
        const size = pdfPage.getSize();
        pdfW = size.width;
        pdfH = size.height;
        scaleToPdf = pdfW / page.width;
      } else {
        scaleToPdf = 0.75;
        pdfW = page.width * scaleToPdf;
        pdfH = page.height * scaleToPdf;
        pdfPage = outPdf.addPage([pdfW, pdfH]);
      }
    } else {
      scaleToPdf = 0.75;
      pdfW = page.width * scaleToPdf;
      pdfH = page.height * scaleToPdf;
      pdfPage = outPdf.addPage([pdfW, pdfH]);

      const palette = getPagePalette(page.theme, page.customBgColor);
      const bg = hexToRgb(palette.bg);
      pdfPage.drawRectangle({
        x: 0,
        y: 0,
        width: pdfW,
        height: pdfH,
        color: rgb(bg.r, bg.g, bg.b),
      });

      const lc = hexToRgb(page.template === 'dotted' ? palette.dot : palette.line);
      const mc = hexToRgb(palette.isDark ? '#e11d48' : '#e07a7a');
      const tc = hexToRgb(palette.isDark ? '#94a3b8' : '#64748b');
      const lineColor = rgb(lc.r, lc.g, lc.b);
      const marginColor = rgb(mc.r, mc.g, mc.b);
      const labelColor = rgb(tc.r, tc.g, tc.b);

      const spacingPx = resolvePageSpacingPx(page);
      const marginLeftPx = resolvePageMarginPx(page);

      if (page.template === 'ruled') {
        const step = spacingPx * scaleToPdf;
        for (let y = 84 * scaleToPdf; y < pdfH - 24 * scaleToPdf; y += step) {
          pdfPage.drawLine({
            start: { x: 0, y: pdfH - y },
            end: { x: pdfW, y: pdfH - y },
            thickness: 0.6,
            color: lineColor,
          });
        }
        if (marginLeftPx > 0 && marginLeftPx < page.width - 24) {
          const mx = marginLeftPx * scaleToPdf;
          pdfPage.drawLine({
            start: { x: mx, y: 0 },
            end: { x: mx, y: pdfH },
            thickness: 0.9,
            color: marginColor,
            opacity: 0.7,
          });
        }
      } else if (page.template === 'grid') {
        const step = spacingPx * scaleToPdf;
        for (let x = step; x < pdfW; x += step) {
          pdfPage.drawLine({
            start: { x, y: 0 },
            end: { x, y: pdfH },
            thickness: 0.5,
            color: lineColor,
          });
        }
        for (let y = step; y < pdfH; y += step) {
          pdfPage.drawLine({
            start: { x: 0, y: pdfH - y },
            end: { x: pdfW, y: pdfH - y },
            thickness: 0.5,
            color: lineColor,
          });
        }
        if (marginLeftPx > 0 && marginLeftPx < page.width - 24) {
          const mx = marginLeftPx * scaleToPdf;
          pdfPage.drawLine({
            start: { x: mx, y: 0 },
            end: { x: mx, y: pdfH },
            thickness: 0.9,
            color: marginColor,
            opacity: 0.7,
          });
        }
      } else if (page.template === 'dotted') {
        const step = spacingPx * scaleToPdf;
        for (let x = step * 0.5; x < pdfW; x += step) {
          for (let y = step * 0.5; y < pdfH; y += step) {
            pdfPage.drawCircle({
              x,
              y: pdfH - y,
              size: 0.9,
              color: lineColor,
            });
          }
        }
      } else if (page.template === 'engineering') {
        const eng = getEngineeringLayout(page.width, page.height, spacingPx);
        const inset = eng.frameInset * scaleToPdf;
        const headerY = eng.headerY * scaleToPdf;
        const minor = eng.minorStep * scaleToPdf;
        const major = eng.majorStep * scaleToPdf;
        const innerW = Math.max(0, pdfW - inset * 2);
        const innerH = Math.max(0, pdfH - headerY - inset);

        for (let x = inset + minor; x < pdfW - inset; x += minor) {
          const isMajor = Math.abs((x - inset) % major) < 0.8 || major - ((x - inset) % major) < 0.8;
          pdfPage.drawLine({
            start: { x, y: inset },
            end: { x, y: pdfH - headerY },
            thickness: isMajor ? 0.8 : 0.4,
            opacity: isMajor ? 0.9 : 0.45,
            color: lineColor,
          });
        }
        for (let y = headerY + minor; y < pdfH - inset; y += minor) {
          const isMajor = Math.abs((y - headerY) % major) < 0.8 || major - ((y - headerY) % major) < 0.8;
          pdfPage.drawLine({
            start: { x: inset, y: pdfH - y },
            end: { x: pdfW - inset, y: pdfH - y },
            thickness: isMajor ? 0.8 : 0.4,
            opacity: isMajor ? 0.9 : 0.45,
            color: lineColor,
          });
        }
        pdfPage.drawRectangle({
          x: inset,
          y: inset,
          width: innerW,
          height: Math.max(0, pdfH - inset * 2),
          borderColor: marginColor,
          borderWidth: 1,
        });
        pdfPage.drawLine({
          start: { x: inset, y: pdfH - headerY },
          end: { x: pdfW - inset, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
        });
        if (innerH > 0) {
          pdfPage.drawText('ENGINEERING / TITLE', {
            x: inset + 10 * scaleToPdf,
            y: pdfH - headerY + 9 * scaleToPdf,
            size: 7.5,
            font: helveticaFont,
            color: labelColor,
          });
        }
      } else if (page.template === 'planner') {
        const plan = getPlannerLayout(page.width, page.height, spacingPx);
        const pad = plan.pad * scaleToPdf;
        const headerY = plan.headerY * scaleToPdf;
        const splitX = plan.splitX * scaleToPdf;
        const prioritiesBottomY = plan.prioritiesBottomY * scaleToPdf;
        const step = plan.lineStep * scaleToPdf;
        const leftEnd = splitX - 10 * scaleToPdf;
        const rightStart = splitX + 12 * scaleToPdf;
        const rightEnd = pdfW - pad;

        pdfPage.drawLine({
          start: { x: pad, y: pdfH - headerY },
          end: { x: rightEnd, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
        });
        pdfPage.drawLine({
          start: { x: splitX, y: pad },
          end: { x: splitX, y: pdfH - headerY - 6 * scaleToPdf },
          thickness: 0.8,
          color: lineColor,
        });
        pdfPage.drawLine({
          start: { x: rightStart, y: pdfH - prioritiesBottomY },
          end: { x: rightEnd, y: pdfH - prioritiesBottomY },
          thickness: 0.9,
          color: marginColor,
        });
        pdfPage.drawText('DAILY PLANNER', {
          x: pad,
          y: pdfH - headerY + 10 * scaleToPdf,
          size: 8.5,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawText('SCHEDULE', {
          x: pad,
          y: pdfH - headerY - 16 * scaleToPdf,
          size: 7.5,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawText('TOP 3 PRIORITIES', {
          x: rightStart,
          y: pdfH - headerY - 16 * scaleToPdf,
          size: 7.5,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawText('NOTES & ACTION ITEMS', {
          x: rightStart,
          y: pdfH - prioritiesBottomY - 16 * scaleToPdf,
          size: 7.5,
          font: helveticaFont,
          color: labelColor,
        });
        const maxRows = Math.min(
          plan.scheduleHours.length,
          Math.max(4, Math.floor((pdfH - pad - (headerY + 34 * scaleToPdf)) / step))
        );
        for (let i = 0; i < maxRows; i++) {
          const y = headerY + 38 * scaleToPdf + i * step;
          pdfPage.drawLine({
            start: { x: pad, y: pdfH - y },
            end: { x: leftEnd, y: pdfH - y },
            thickness: 0.6,
            color: lineColor,
          });
          pdfPage.drawText(plan.scheduleHours[i], {
            x: pad + 2,
            y: pdfH - y + 4 * scaleToPdf,
            size: 7,
            font: helveticaFont,
            color: labelColor,
          });
        }
        const priorityGap = Math.max(
          step,
          Math.floor((prioritiesBottomY - (headerY + 34 * scaleToPdf)) / 3)
        );
        for (let i = 0; i < 3; i++) {
          const y = headerY + 42 * scaleToPdf + i * priorityGap;
          pdfPage.drawLine({
            start: { x: rightStart + 14 * scaleToPdf, y: pdfH - y },
            end: { x: rightEnd, y: pdfH - y },
            thickness: 0.6,
            color: lineColor,
          });
        }
        for (let y = prioritiesBottomY + 42 * scaleToPdf; y < pdfH - pad; y += step) {
          pdfPage.drawLine({
            start: { x: rightStart, y: pdfH - y },
            end: { x: rightEnd, y: pdfH - y },
            thickness: 0.6,
            color: lineColor,
          });
        }
      } else if (page.template === 'weekly') {
        const wk = getWeeklyLayout(page.width, page.height, spacingPx);
        const pad = wk.pad * scaleToPdf;
        const headerY = wk.headerY * scaleToPdf;
        const step = wk.lineStep * scaleToPdf;
        pdfPage.drawLine({
          start: { x: pad, y: pdfH - headerY },
          end: { x: pdfW - pad, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
        });
        pdfPage.drawText('WEEKLY PLANNER', {
          x: pad,
          y: pdfH - headerY + 10 * scaleToPdf,
          size: 8.5,
          font: helveticaFont,
          color: labelColor,
        });
        wk.cells.forEach((cell, idx) => {
          const cx = cell.x * scaleToPdf;
          const cyTop = cell.y * scaleToPdf;
          const cw = cell.w * scaleToPdf;
          const ch = cell.h * scaleToPdf;
          pdfPage.drawRectangle({
            x: cx,
            y: pdfH - cyTop - ch,
            width: cw,
            height: ch,
            borderColor: idx === 7 ? marginColor : lineColor,
            borderWidth: idx === 7 ? 0.9 : 0.7,
          });
          pdfPage.drawLine({
            start: { x: cx, y: pdfH - (cyTop + 24 * scaleToPdf) },
            end: { x: cx + cw, y: pdfH - (cyTop + 24 * scaleToPdf) },
            thickness: 0.6,
            color: lineColor,
          });
          pdfPage.drawText(cell.label, {
            x: cx + 8 * scaleToPdf,
            y: pdfH - (cyTop + 16 * scaleToPdf),
            size: 7,
            font: helveticaFont,
            color: labelColor,
          });
          const lineStart = cyTop + 30 * scaleToPdf;
          const lineCount = Math.max(1, Math.floor((cyTop + ch - 10 * scaleToPdf - lineStart) / step));
          for (let li = 0; li < lineCount; li++) {
            const ly = lineStart + (li + 1) * step * 0.88;
            if (ly >= cyTop + ch - 6 * scaleToPdf) break;
            pdfPage.drawLine({
              start: { x: cx + 8 * scaleToPdf, y: pdfH - ly },
              end: { x: cx + cw - 8 * scaleToPdf, y: pdfH - ly },
              thickness: 0.5,
              color: lineColor,
              opacity: 0.75,
            });
          }
        });
      } else if (page.template === 'journal') {
        const jrn = getJournalLayout(page.width, page.height, spacingPx);
        const pad = jrn.pad * scaleToPdf;
        const headerY = jrn.headerY * scaleToPdf;
        const step = jrn.lineStep * scaleToPdf;
        const innerW = pdfW - pad * 2;
        const leftW = (innerW - 14 * scaleToPdf) * 0.5;
        const rightX = pad + leftW + 14 * scaleToPdf;
        const promptTop = headerY + 14 * scaleToPdf;
        const promptBottom = jrn.promptBottomY * scaleToPdf;
        const promptH = Math.max(40, promptBottom - promptTop);

        pdfPage.drawLine({
          start: { x: pad, y: pdfH - headerY },
          end: { x: pdfW - pad, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
        });
        pdfPage.drawText('DAILY JOURNAL', {
          x: pad,
          y: pdfH - headerY + 10 * scaleToPdf,
          size: 8.5,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawRectangle({
          x: pad,
          y: pdfH - promptTop - promptH,
          width: leftW,
          height: promptH,
          borderColor: lineColor,
          borderWidth: 0.75,
        });
        pdfPage.drawRectangle({
          x: rightX,
          y: pdfH - promptTop - promptH,
          width: leftW,
          height: promptH,
          borderColor: lineColor,
          borderWidth: 0.75,
        });
        pdfPage.drawText('MORNING INTENTIONS', {
          x: pad + 10 * scaleToPdf,
          y: pdfH - (promptTop + 18 * scaleToPdf),
          size: 7,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawText('THREE GRATITUDES', {
          x: rightX + 10 * scaleToPdf,
          y: pdfH - (promptTop + 18 * scaleToPdf),
          size: 7,
          font: helveticaFont,
          color: labelColor,
        });
        const reflStart = (jrn.reflectionTopY + 34) * scaleToPdf;
        const reflBottom = jrn.reflectionBottomY * scaleToPdf;
        for (let y = reflStart; y < reflBottom; y += step) {
          pdfPage.drawLine({
            start: { x: pad, y: pdfH - y },
            end: { x: pdfW - pad, y: pdfH - y },
            thickness: 0.6,
            color: lineColor,
          });
        }
        const eveTop = jrn.eveningTopY * scaleToPdf;
        pdfPage.drawRectangle({
          x: pad,
          y: pad,
          width: innerW,
          height: Math.max(30, pdfH - pad - eveTop),
          borderColor: marginColor,
          borderWidth: 0.85,
        });
        pdfPage.drawText('EVENING WINS & TAKEAWAYS', {
          x: pad + 10 * scaleToPdf,
          y: pdfH - (eveTop + 18 * scaleToPdf),
          size: 7,
          font: helveticaFont,
          color: labelColor,
        });
      } else if (page.template === 'journal-planner') {
        const jp = getJournalPlannerLayout(page.width, page.height, spacingPx);
        const pad = jp.pad * scaleToPdf;
        const headerY = jp.headerY * scaleToPdf;
        const highlightBottom = jp.highlightBottomY * scaleToPdf;
        const splitX = jp.splitX * scaleToPdf;
        const prioritiesBottom = jp.prioritiesBottomY * scaleToPdf;
        const habitsBottom = jp.habitsBottomY * scaleToPdf;
        const step = jp.lineStep * scaleToPdf;
        const innerW = pdfW - pad * 2;
        const leftEnd = splitX - 12 * scaleToPdf;
        const rightStart = splitX + 12 * scaleToPdf;
        const bodyTop = highlightBottom + 14 * scaleToPdf;

        pdfPage.drawLine({
          start: { x: pad, y: pdfH - headerY },
          end: { x: pdfW - pad, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
        });
        pdfPage.drawText('DAILY TIME-BLOCK & HABITS', {
          x: pad,
          y: pdfH - headerY + 10 * scaleToPdf,
          size: 8.5,
          font: helveticaFont,
          color: labelColor,
        });
        if (page.entryDate) {
          pdfPage.drawText(formatDisplayDateLabel(page.entryDate), {
            x: pdfW - pad - 110 * scaleToPdf,
            y: pdfH - headerY + 10 * scaleToPdf,
            size: 7.5,
            font: helveticaFont,
            color: labelColor,
          });
        }
        pdfPage.drawRectangle({
          x: pad,
          y: pdfH - highlightBottom,
          width: innerW,
          height: Math.max(20, highlightBottom - (headerY + 10 * scaleToPdf)),
          borderColor: marginColor,
          borderWidth: 0.75,
        });
        pdfPage.drawLine({
          start: { x: splitX, y: pad },
          end: { x: splitX, y: pdfH - bodyTop },
          thickness: 0.8,
          color: lineColor,
        });
        const schedStart = bodyTop + 32 * scaleToPdf;
        const maxRows = Math.min(
          jp.scheduleHours.length,
          Math.max(4, Math.floor((pdfH - pad - schedStart) / step))
        );
        for (let i = 0; i < maxRows; i++) {
          const y = schedStart + i * step;
          pdfPage.drawLine({
            start: { x: pad, y: pdfH - y },
            end: { x: leftEnd, y: pdfH - y },
            thickness: 0.55,
            color: lineColor,
          });
          pdfPage.drawText(jp.scheduleHours[i], {
            x: pad + 2,
            y: pdfH - y + 4 * scaleToPdf,
            size: 6.5,
            font: helveticaFont,
            color: labelColor,
          });
        }
        pdfPage.drawText('TOP 3 PRIORITIES', {
          x: rightStart,
          y: pdfH - (bodyTop + 14 * scaleToPdf),
          size: 7,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawLine({
          start: { x: rightStart, y: pdfH - prioritiesBottom - 8 * scaleToPdf },
          end: { x: pdfW - pad, y: pdfH - prioritiesBottom - 8 * scaleToPdf },
          thickness: 0.75,
          color: marginColor,
        });
        pdfPage.drawText('HABITS & HYDRATION', {
          x: rightStart,
          y: pdfH - (prioritiesBottom + 26 * scaleToPdf),
          size: 7,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawLine({
          start: { x: rightStart, y: pdfH - habitsBottom - 8 * scaleToPdf },
          end: { x: pdfW - pad, y: pdfH - habitsBottom - 8 * scaleToPdf },
          thickness: 0.75,
          color: marginColor,
        });
        for (let y = habitsBottom + 34 * scaleToPdf; y < pdfH - pad; y += step) {
          pdfPage.drawLine({
            start: { x: rightStart, y: pdfH - y },
            end: { x: pdfW - pad, y: pdfH - y },
            thickness: 0.55,
            color: lineColor,
          });
        }
      } else if (page.template === 'diary') {
        const dry = getDiaryLayout(page.width, page.height, spacingPx);
        const pad = dry.pad * scaleToPdf;
        const headerY = dry.headerY * scaleToPdf;
        const metaBottom = dry.metaBottomY * scaleToPdf;
        const footerTop = dry.footerTopY * scaleToPdf;
        const step = dry.lineStep * scaleToPdf;
        const innerW = pdfW - pad * 2;

        pdfPage.drawLine({
          start: { x: pad, y: pdfH - headerY },
          end: { x: pdfW - pad, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
        });
        pdfPage.drawLine({
          start: { x: pad, y: pdfH - metaBottom },
          end: { x: pdfW - pad, y: pdfH - metaBottom },
          thickness: 0.7,
          color: lineColor,
        });
        pdfPage.drawText('CLASSIC DIARY', {
          x: pad,
          y: pdfH - headerY + 10 * scaleToPdf,
          size: 8.5,
          font: helveticaFont,
          color: labelColor,
        });
        if (page.entryDate) {
          pdfPage.drawText(formatDisplayDateLabel(page.entryDate), {
            x: pdfW - pad - 110 * scaleToPdf,
            y: pdfH - headerY + 10 * scaleToPdf,
            size: 7.5,
            font: helveticaFont,
            color: labelColor,
          });
        }
        if (marginLeftPx > 0 && marginLeftPx < page.width - 24) {
          const mx = marginLeftPx * scaleToPdf;
          pdfPage.drawLine({
            start: { x: mx, y: pdfH - footerTop + 12 * scaleToPdf },
            end: { x: mx, y: pdfH - metaBottom },
            thickness: 0.8,
            color: marginColor,
            opacity: 0.7,
          });
        }
        for (let y = metaBottom + step; y < footerTop - 10 * scaleToPdf; y += step) {
          pdfPage.drawLine({
            start: { x: pad, y: pdfH - y },
            end: { x: pdfW - pad, y: pdfH - y },
            thickness: 0.6,
            color: lineColor,
          });
        }
        pdfPage.drawRectangle({
          x: pad,
          y: pad,
          width: innerW,
          height: Math.max(28, pdfH - pad - footerTop),
          borderColor: marginColor,
          borderWidth: 0.8,
        });
        pdfPage.drawText('ONE-LINE MEMORY OF TODAY', {
          x: pad + 10 * scaleToPdf,
          y: pdfH - (footerTop + 18 * scaleToPdf),
          size: 7,
          font: helveticaFont,
          color: labelColor,
        });
      } else if (page.template === 'mindfulness') {
        const mf = getMindfulnessLayout(page.width, page.height, spacingPx);
        const pad = mf.pad * scaleToPdf;
        const headerY = mf.headerY * scaleToPdf;
        const cardTop = headerY + 12 * scaleToPdf;
        const cardBottom = mf.cardsBottomY * scaleToPdf;
        const dumpTop = mf.dumpTopY * scaleToPdf;
        const dumpBottom = mf.dumpBottomY * scaleToPdf;
        const reframeTop = mf.reframeTopY * scaleToPdf;
        const step = mf.lineStep * scaleToPdf;
        const innerW = pdfW - pad * 2;
        const cardW = (innerW - 14 * scaleToPdf) * 0.5;
        const rightX = pad + cardW + 14 * scaleToPdf;

        pdfPage.drawLine({
          start: { x: pad, y: pdfH - headerY },
          end: { x: pdfW - pad, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
        });
        pdfPage.drawText('MINDFULNESS CHECK-IN', {
          x: pad,
          y: pdfH - headerY + 10 * scaleToPdf,
          size: 8.5,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawRectangle({
          x: pad,
          y: pdfH - cardBottom,
          width: cardW,
          height: Math.max(40, cardBottom - cardTop),
          borderColor: lineColor,
          borderWidth: 0.75,
        });
        pdfPage.drawRectangle({
          x: rightX,
          y: pdfH - cardBottom,
          width: cardW,
          height: Math.max(40, cardBottom - cardTop),
          borderColor: lineColor,
          borderWidth: 0.75,
        });
        pdfPage.drawRectangle({
          x: pad,
          y: pdfH - dumpBottom,
          width: innerW,
          height: Math.max(50, dumpBottom - dumpTop),
          borderColor: lineColor,
          borderWidth: 0.75,
        });
        pdfPage.drawText('BRAIN DUMP & MENTAL CLARITY', {
          x: pad + 10 * scaleToPdf,
          y: pdfH - (dumpTop + 18 * scaleToPdf),
          size: 7,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawRectangle({
          x: pad,
          y: pad,
          width: innerW,
          height: Math.max(36, pdfH - pad - reframeTop),
          borderColor: marginColor,
          borderWidth: 0.85,
        });
        pdfPage.drawText('STOIC REFRAME & EVENING LESSON', {
          x: pad + 10 * scaleToPdf,
          y: pdfH - (reframeTop + 18 * scaleToPdf),
          size: 7,
          font: helveticaFont,
          color: labelColor,
        });
        for (let y = reframeTop + 34 * scaleToPdf; y < pdfH - pad - 6 * scaleToPdf; y += step) {
          pdfPage.drawLine({
            start: { x: pad + 10 * scaleToPdf, y: pdfH - y },
            end: { x: pdfW - pad - 10 * scaleToPdf, y: pdfH - y },
            thickness: 0.55,
            color: lineColor,
          });
        }
      } else if (page.template === 'habit') {
        const hab = getHabitLayout(page.width, page.height, spacingPx);
        const pad = hab.pad * scaleToPdf;
        const headerY = hab.headerY * scaleToPdf;
        const gridTop = hab.gridTopY * scaleToPdf;
        const gridBottom = hab.gridBottomY * scaleToPdf;
        const gridW = pdfW - pad * 2;
        const gridH = gridBottom - gridTop;
        const dayStartX = pad + hab.habitColW * scaleToPdf;
        const dayColW = hab.dayColW * scaleToPdf;
        const rowH = hab.rowH * scaleToPdf;

        pdfPage.drawLine({
          start: { x: pad, y: pdfH - headerY },
          end: { x: pdfW - pad, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
        });
        pdfPage.drawText('HABIT & WELLNESS TRACKER', {
          x: pad,
          y: pdfH - headerY + 10 * scaleToPdf,
          size: 8.5,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawRectangle({
          x: pad,
          y: pdfH - gridBottom,
          width: gridW,
          height: gridH,
          borderColor: marginColor,
          borderWidth: 0.9,
        });
        pdfPage.drawLine({
          start: { x: dayStartX, y: pdfH - gridBottom },
          end: { x: dayStartX, y: pdfH - gridTop },
          thickness: 0.9,
          color: marginColor,
        });
        for (let r = 0; r < hab.rowCount - 1; r++) {
          const y = gridTop + (r + 1) * rowH;
          pdfPage.drawLine({
            start: { x: pad, y: pdfH - y },
            end: { x: pdfW - pad, y: pdfH - y },
            thickness: 0.6,
            color: lineColor,
          });
        }
        for (let d = 1; d < hab.days; d++) {
          const x = dayStartX + d * dayColW;
          pdfPage.drawLine({
            start: { x, y: pdfH - gridBottom },
            end: { x, y: pdfH - gridTop },
            thickness: d % 7 === 0 ? 0.75 : 0.45,
            color: d % 7 === 0 ? marginColor : lineColor,
          });
        }
      } else if (page.template === 'meeting') {
        const mtg = getMeetingLayout(page.width, page.height, spacingPx);
        const pad = mtg.pad * scaleToPdf;
        const headerY = mtg.headerY * scaleToPdf;
        const metaBottom = mtg.metaBottomY * scaleToPdf;
        const agendaBottom = mtg.agendaBottomY * scaleToPdf;
        const actionsTop = mtg.actionsTopY * scaleToPdf;
        const step = mtg.lineStep * scaleToPdf;
        const innerW = pdfW - pad * 2;

        pdfPage.drawLine({
          start: { x: pad, y: pdfH - headerY },
          end: { x: pdfW - pad, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
        });
        pdfPage.drawText('MEETING NOTES', {
          x: pad,
          y: pdfH - headerY + 10 * scaleToPdf,
          size: 8.5,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawLine({
          start: { x: pad, y: pdfH - metaBottom },
          end: { x: pdfW - pad, y: pdfH - metaBottom },
          thickness: 0.75,
          color: lineColor,
        });
        pdfPage.drawLine({
          start: { x: pad, y: pdfH - agendaBottom },
          end: { x: pdfW - pad, y: pdfH - agendaBottom },
          thickness: 0.9,
          color: marginColor,
        });
        for (let y = (mtg.notesTopY + 34) * scaleToPdf; y < actionsTop - 10 * scaleToPdf; y += step) {
          pdfPage.drawLine({
            start: { x: pad, y: pdfH - y },
            end: { x: pdfW - pad, y: pdfH - y },
            thickness: 0.6,
            color: lineColor,
          });
        }
        pdfPage.drawRectangle({
          x: pad,
          y: pad,
          width: innerW,
          height: Math.max(40, pdfH - pad - actionsTop),
          borderColor: marginColor,
          borderWidth: 0.9,
        });
        pdfPage.drawText('ACTION ITEMS', {
          x: pad + 10 * scaleToPdf,
          y: pdfH - (actionsTop + 16 * scaleToPdf),
          size: 7.5,
          font: helveticaFont,
          color: labelColor,
        });
      } else if (page.template === 'study') {
        const study = getStudyLayout(page.width, page.height, spacingPx);
        const headerY = study.headerY * scaleToPdf;
        const cueX = study.cueX * scaleToPdf;
        const summaryY = study.summaryY * scaleToPdf;
        const step = study.lineStep * scaleToPdf;

        for (let y = headerY + step; y < summaryY; y += step) {
          pdfPage.drawLine({
            start: { x: 24 * scaleToPdf, y: pdfH - y },
            end: { x: cueX - 12 * scaleToPdf, y: pdfH - y },
            thickness: 0.45,
            opacity: 0.65,
            color: lineColor,
          });
          pdfPage.drawLine({
            start: { x: cueX + 12 * scaleToPdf, y: pdfH - y },
            end: { x: pdfW - 24 * scaleToPdf, y: pdfH - y },
            thickness: 0.55,
            color: lineColor,
          });
        }
        pdfPage.drawLine({
          start: { x: 0, y: pdfH - headerY },
          end: { x: pdfW, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
          opacity: 0.65,
        });
        pdfPage.drawLine({
          start: { x: cueX, y: pdfH - summaryY },
          end: { x: cueX, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
          opacity: 0.65,
        });
        pdfPage.drawLine({
          start: { x: 0, y: pdfH - summaryY },
          end: { x: pdfW, y: pdfH - summaryY },
          thickness: 1,
          color: marginColor,
          opacity: 0.65,
        });
        pdfPage.drawText('PROMPT / QUESTION', {
          x: 24 * scaleToPdf,
          y: pdfH - headerY - 18 * scaleToPdf,
          size: 7.5,
          font: helveticaFont,
          color: labelColor,
        });
        pdfPage.drawText('RECALL ANSWER & PROOF', {
          x: cueX + 18 * scaleToPdf,
          y: pdfH - headerY - 18 * scaleToPdf,
          size: 7.5,
          font: helveticaFont,
          color: labelColor,
        });
      } else if (page.template === 'cornell') {
        const cornell = getCornellLayout(page.width, page.height);
        const headerY = cornell.headerY * scaleToPdf;
        const cueX = cornell.cueX * scaleToPdf;
        const summaryY = cornell.summaryY * scaleToPdf;
        const step = spacingPx * scaleToPdf;

        for (let y = headerY + step; y < summaryY; y += step) {
          pdfPage.drawLine({
            start: { x: cueX, y: pdfH - y },
            end: { x: pdfW, y: pdfH - y },
            thickness: 0.5,
            color: lineColor,
          });
        }
        pdfPage.drawLine({
          start: { x: 0, y: pdfH - headerY },
          end: { x: pdfW, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
          opacity: 0.65,
        });
        pdfPage.drawLine({
          start: { x: cueX, y: pdfH - summaryY },
          end: { x: cueX, y: pdfH - headerY },
          thickness: 1,
          color: marginColor,
          opacity: 0.65,
        });
        pdfPage.drawLine({
          start: { x: 0, y: pdfH - summaryY },
          end: { x: pdfW, y: pdfH - summaryY },
          thickness: 1,
          color: marginColor,
          opacity: 0.65,
        });
      }
    }

    const sortedImages = [...page.images].sort((a, b) => a.zIndex - b.zIndex);
    for (const img of sortedImages) {
      try {
        const { bytes, format } = await prepareImageBytesForPdf(img);
        const embedded =
          format === 'jpg' ? await outPdf.embedJpg(bytes) : await outPdf.embedPng(bytes);
        const w = img.width * scaleToPdf;
        const h = img.height * scaleToPdf;
        const cx = (img.x + img.width * 0.5) * scaleToPdf;
        const cy = pdfH - (img.y + img.height * 0.5) * scaleToPdf;
        const rad = (-img.rotation * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const drawX = cx - (w * 0.5 * cos - h * 0.5 * sin);
        const drawY = cy - (w * 0.5 * sin + h * 0.5 * cos);

        pdfPage.drawImage(embedded, {
          x: drawX,
          y: drawY,
          width: w,
          height: h,
          rotate: degrees(-img.rotation),
        });
      } catch {
        // Ignore broken image gracefully
      }
    }

    const sortedTexts: PageText[] = [...(page.texts ?? [])].sort((a, b) => a.zIndex - b.zIndex);
    for (const txt of sortedTexts) {
      if (!txt.content.trim()) continue;
      const fontSize = Math.max(8, txt.fontSize * scaleToPdf);
      const boxW = txt.width * scaleToPdf;
      const padX = txt.cardStyle === 'tinted' ? 10 * scaleToPdf : 4 * scaleToPdf;
      const padY = txt.cardStyle === 'tinted' ? 8 * scaleToPdf : 4 * scaleToPdf;
      const lines = wrapTextLines(txt.content, helveticaFont, fontSize, Math.max(24, boxW - padX * 2));
      const lineHeight = fontSize * 1.42;
      const boxH = lines.length * lineHeight + padY * 2;
      const boxX = txt.x * scaleToPdf;
      const boxTopPdf = pdfH - txt.y * scaleToPdf;

      if (txt.cardStyle === 'tinted') {
        const isDark = isDarkPageTheme(page.theme, page.customBgColor);
        pdfPage.drawRectangle({
          x: boxX,
          y: boxTopPdf - boxH,
          width: boxW,
          height: boxH,
          color: isDark ? rgb(0.06, 0.09, 0.16) : rgb(1, 1, 1),
          opacity: 0.9,
          borderColor: isDark ? rgb(0.25, 0.3, 0.4) : rgb(0.85, 0.87, 0.9),
          borderWidth: 0.6,
        });
      }

      const tc = hexToRgb(txt.color);
      lines.forEach((line, idx) => {
        if (!line) return;
        pdfPage.drawText(line, {
          x: boxX + padX,
          y: boxTopPdf - padY - fontSize - idx * lineHeight,
          size: fontSize,
          font: helveticaFont,
          color: rgb(tc.r, tc.g, tc.b),
        });
      });
    }

    const sortedStickies: StickyNote[] = [...(page.stickyNotes ?? [])].sort(
      (a, b) => a.zIndex - b.zIndex
    );
    for (const sticky of sortedStickies) {
      if (sticky.collapsed && !sticky.content.trim()) continue;
      const palette = STICKY_PDF_COLORS[sticky.color] ?? STICKY_PDF_COLORS.amber;
      const boxW = sticky.width * scaleToPdf;
      const boxH = (sticky.collapsed ? 34 : sticky.height) * scaleToPdf;
      const boxX = sticky.x * scaleToPdf;
      const boxTopPdf = pdfH - sticky.y * scaleToPdf;
      const pad = 10 * scaleToPdf;
      const fontSize = Math.max(8, 12.5 * scaleToPdf);

      pdfPage.drawRectangle({
        x: boxX,
        y: boxTopPdf - boxH,
        width: boxW,
        height: boxH,
        color: rgb(palette.bg[0], palette.bg[1], palette.bg[2]),
        borderColor: rgb(palette.border[0], palette.border[1], palette.border[2]),
        borderWidth: 0.9,
      });

      const contentText = sticky.content.trim();
      if (contentText && !sticky.collapsed) {
        const lines = wrapTextLines(
          contentText,
          helveticaFont,
          fontSize,
          Math.max(24, boxW - pad * 2)
        );
        const lineHeight = fontSize * 1.42;
        lines.forEach((line, idx) => {
          const yPos = boxTopPdf - pad - fontSize - idx * lineHeight;
          if (yPos < boxTopPdf - boxH + 6 * scaleToPdf) return;
          if (!line) return;
          pdfPage.drawText(line, {
            x: boxX + pad,
            y: yPos,
            size: fontSize,
            font: helveticaFont,
            color: rgb(palette.text[0], palette.text[1], palette.text[2]),
          });
        });
      }
    }

    const orderedStrokes = [
      ...page.strokes.filter((s) => s.tool === 'highlighter'),
      ...page.strokes.filter((s) => s.tool !== 'highlighter'),
    ];

    for (const stroke of orderedStrokes) {
      const c = hexToRgb(stroke.color);
      const effectiveOpacity =
        stroke.tool === 'highlighter' ? Math.min(stroke.opacity, 0.36) : stroke.opacity;

      if (
        stroke.isShape &&
        isClosedShapeKind(stroke.shapeType) &&
        stroke.fillColor &&
        (stroke.fillOpacity ?? 0.25) > 0 &&
        stroke.points.length >= 3
      ) {
        const fillSvg =
          stroke.points
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
            .join(' ') + ' Z';
        const fc = hexToRgb(stroke.fillColor);
        pdfPage.drawSvgPath(fillSvg, {
          x: 0,
          y: pdfH,
          scale: scaleToPdf,
          color: rgb(fc.r, fc.g, fc.b),
          opacity: Math.max(0, Math.min(1, stroke.fillOpacity ?? 0.25)),
        });
      }

      if (stroke.isShape && (stroke.strokeStyle === 'dashed' || stroke.strokeStyle === 'dotted')) {
        const centerPath = strokeToCenterlinePath(stroke);
        if (!centerPath) continue;
        const wPx = Math.max(
          1.2,
          mmToPx(stroke.widthMm) * (stroke.tool === 'highlighter' ? 2.2 : 1)
        );
        const dash = getStrokeDashArray(stroke.strokeStyle, stroke.widthMm).map(
          (v) => v * scaleToPdf
        );
        pdfPage.drawSvgPath(centerPath, {
          x: 0,
          y: pdfH,
          scale: scaleToPdf,
          borderColor: rgb(c.r, c.g, c.b),
          borderOpacity: effectiveOpacity,
          borderWidth: wPx * scaleToPdf,
          borderDashArray: dash,
          borderLineCap: LineCapStyle.Round,
        });
        continue;
      }

      const svgPath = strokeToSvgPath(stroke);
      if (!svgPath) continue;

      pdfPage.drawSvgPath(svgPath, {
        x: 0,
        y: pdfH,
        scale: scaleToPdf,
        color: rgb(c.r, c.g, c.b),
        opacity: effectiveOpacity,
      });
    }
  }

  return await outPdf.save();
}
