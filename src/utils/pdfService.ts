import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { NotePage, PageTheme, STANDARD_PAGE_WIDTH } from '../types/notebook';
import { getPdfAsset, savePdfAsset } from './storage';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const pdfDocCache = new Map<string, pdfjsLib.PDFDocumentProxy>();

async function loadPdfProxy(pdfAssetId: string): Promise<pdfjsLib.PDFDocumentProxy> {
  const cached = pdfDocCache.get(pdfAssetId);
  if (cached) return cached;

  const record = await getPdfAsset(pdfAssetId);
  if (!record) {
    throw new Error(`PDF asset ${pdfAssetId} not found in local storage.`);
  }
  const dataCopy = record.data.slice(0);
  const task = pdfjsLib.getDocument({ data: dataCopy });
  const doc = await task.promise;
  pdfDocCache.set(pdfAssetId, doc);
  return doc;
}

export async function importPdfFileToPages(
  file: File,
  theme: PageTheme = 'pure-white'
): Promise<{ pages: NotePage[]; assetId: string }> {
  const buffer = await file.arrayBuffer();
  const assetId = `pdf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  await savePdfAsset({
    id: assetId,
    name: file.name,
    data: buffer,
  });

  const doc = await loadPdfProxy(assetId);
  const pages: NotePage[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const pdfPage = await doc.getPage(i);
    const viewport = pdfPage.getViewport({ scale: 1 });
    const targetWidth = STANDARD_PAGE_WIDTH;
    const scale = targetWidth / viewport.width;
    const targetHeight = Math.round(viewport.height * scale);

    pages.push({
      id: `page-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      width: targetWidth,
      height: targetHeight,
      template: 'blank',
      theme,
      strokes: [],
      images: [],
      pdfRef: {
        pdfAssetId: assetId,
        pageIndex: i - 1,
        originalWidth: viewport.width,
        originalHeight: viewport.height,
      },
      label: `${file.name.replace(/\.pdf$/i, '')} · p.${i}`,
    });
  }

  return { pages, assetId };
}

const activeRenderTasks = new WeakMap<HTMLCanvasElement, pdfjsLib.RenderTask>();

export async function renderPdfPageToCanvas(
  pdfAssetId: string,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  pageWidth: number,
  pixelDensity = 2
): Promise<void> {
  const prevTask = activeRenderTasks.get(canvas);
  if (prevTask) {
    try {
      prevTask.cancel();
    } catch {
      // ignore cancellation errors
    }
    activeRenderTasks.delete(canvas);
  }

  const doc = await loadPdfProxy(pdfAssetId);
  const pdfPage = await doc.getPage(pageIndex + 1);
  const baseViewport = pdfPage.getViewport({ scale: 1 });
  const scale = (pageWidth / baseViewport.width) * pixelDensity;
  const viewport = pdfPage.getViewport({ scale });

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const task = pdfPage.render({
    canvasContext: ctx,
    viewport,
    canvas,
  });
  activeRenderTasks.set(canvas, task);
  try {
    await task.promise;
  } catch (err: any) {
    if (err?.name !== 'RenderingCancelledException') {
      throw err;
    }
  } finally {
    if (activeRenderTasks.get(canvas) === task) {
      activeRenderTasks.delete(canvas);
    }
  }
}
