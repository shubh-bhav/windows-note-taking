import { degrees, PDFDocument, PDFFont, rgb, StandardFonts } from 'pdf-lib';
import { strokeToSvgPath } from '../engine/inkEngine';
import { Notebook, PageImage, PageText, StickyNote, StickyNoteColor } from '../types/notebook';
import { getPagePalette, isDarkPageTheme } from './pageColor';
import { getCornellLayout } from './pageSizes';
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
    let pdfPage;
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
      const lineColor = rgb(lc.r, lc.g, lc.b);
      const marginColor = rgb(mc.r, mc.g, mc.b);

      if (page.template === 'ruled') {
        const step = 32 * scaleToPdf;
        for (let y = 84 * scaleToPdf; y < pdfH - 24 * scaleToPdf; y += step) {
          pdfPage.drawLine({
            start: { x: 0, y: pdfH - y },
            end: { x: pdfW, y: pdfH - y },
            thickness: 0.6,
            color: lineColor,
          });
        }
      } else if (page.template === 'grid') {
        const step = 28 * scaleToPdf;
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
      } else if (page.template === 'dotted') {
        const step = 26 * scaleToPdf;
        for (let x = step; x < pdfW; x += step) {
          for (let y = step; y < pdfH; y += step) {
            pdfPage.drawCircle({
              x,
              y: pdfH - y,
              size: 0.9,
              color: lineColor,
            });
          }
        }
      } else if (page.template === 'cornell') {
        const cornell = getCornellLayout(page.width, page.height);
        const headerY = cornell.headerY * scaleToPdf;
        const cueX = cornell.cueX * scaleToPdf;
        const summaryY = cornell.summaryY * scaleToPdf;
        const step = cornell.lineStep * scaleToPdf;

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
      const svgPath = strokeToSvgPath(stroke);
      if (!svgPath) continue;
      const c = hexToRgb(stroke.color);
      const effectiveOpacity =
        stroke.tool === 'highlighter' ? Math.min(stroke.opacity, 0.36) : stroke.opacity;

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
