import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { NotePage, PageTheme, STANDARD_PAGE_WIDTH } from '../types/notebook';
import { LruPdfDocCache, MAX_CACHED_PDF_DOCS, computePdfRenderDensity } from './pdfCache';
import { getPdfAsset, savePdfAsset } from './storage';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const pdfDocCache = new LruPdfDocCache<pdfjsLib.PDFDocumentProxy>(
  MAX_CACHED_PDF_DOCS,
  (evictedDoc) => {
    const docAny = evictedDoc as pdfjsLib.PDFDocumentProxy & {
      destroy?: () => Promise<void> | void;
      cleanup?: () => Promise<void> | void;
    };
    try {
      if (typeof docAny.destroy === 'function') {
        void docAny.destroy();
      } else if (typeof docAny.cleanup === 'function') {
        void docAny.cleanup();
      }
    } catch {
      // Ignore cleanup errors on already-destroyed proxies
    }
  }
);
const inFlightPdfLoads = new Map<string, Promise<pdfjsLib.PDFDocumentProxy>>();

async function loadPdfProxy(pdfAssetId: string): Promise<pdfjsLib.PDFDocumentProxy> {
  const cached = pdfDocCache.get(pdfAssetId);
  if (cached) return cached;

  const existingLoad = inFlightPdfLoads.get(pdfAssetId);
  if (existingLoad) return existingLoad;

  const loadPromise = (async () => {
    const record = await getPdfAsset(pdfAssetId);
    if (!record) {
      throw new Error(`PDF asset ${pdfAssetId} not found in local storage.`);
    }
    const dataCopy = record.data.slice(0);
    const task = pdfjsLib.getDocument({ data: dataCopy });
    const doc = await task.promise;
    pdfDocCache.set(pdfAssetId, doc);
    return doc;
  })();

  inFlightPdfLoads.set(pdfAssetId, loadPromise);
  try {
    return await loadPromise;
  } finally {
    if (inFlightPdfLoads.get(pdfAssetId) === loadPromise) {
      inFlightPdfLoads.delete(pdfAssetId);
    }
  }
}

export async function getPdfPageProxy(
  pdfAssetId: string,
  pageIndex: number
): Promise<pdfjsLib.PDFPageProxy> {
  const doc = await loadPdfProxy(pdfAssetId);
  return doc.getPage(pageIndex + 1);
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
  const baseLabel = file.name.replace(/\.pdf$/i, '');
  const batchStamp = Date.now().toString(36);

  for (let i = 1; i <= doc.numPages; i++) {
    const pdfPage = await doc.getPage(i);
    const viewport = pdfPage.getViewport({ scale: 1 });
    const targetWidth = STANDARD_PAGE_WIDTH;
    const scale = targetWidth / viewport.width;
    const targetHeight = Math.round(viewport.height * scale);

    pages.push({
      id: `page-${batchStamp}-${i}-${Math.random().toString(36).slice(2, 6)}`,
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
      label: `${baseLabel} · p.${i}`,
    });

    if (i % 8 === 0 && i < doc.numPages) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  return { pages, assetId };
}

const activeRenderTasks = new WeakMap<HTMLCanvasElement, pdfjsLib.RenderTask>();

export function cancelPdfCanvasRender(canvas: HTMLCanvasElement, releaseMemory = false): void {
  const prevTask = activeRenderTasks.get(canvas);
  if (prevTask) {
    try {
      prevTask.cancel();
    } catch {
      // ignore cancellation errors
    }
    activeRenderTasks.delete(canvas);
  }
  if (releaseMemory && (canvas.width !== 0 || canvas.height !== 0)) {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function renderPdfPageToCanvas(
  pdfAssetId: string,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  pageWidth: number,
  pixelDensity = 2,
  pageHeight = pageWidth
): Promise<void> {
  cancelPdfCanvasRender(canvas, false);

  const doc = await loadPdfProxy(pdfAssetId);
  const pdfPage = await doc.getPage(pageIndex + 1);
  const baseViewport = pdfPage.getViewport({ scale: 1 });
  const cappedDensity = computePdfRenderDensity(
    pageWidth,
    pageHeight,
    pixelDensity,
    1,
    pixelDensity <= 0.65
  );
  const effectiveDensity = pixelDensity <= 0.65 ? pixelDensity : Math.min(pixelDensity, cappedDensity);
  const scale = (pageWidth / baseViewport.width) * effectiveDensity;
  const viewport = pdfPage.getViewport({ scale });

  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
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
  } catch (err: unknown) {
    const errName = (err as { name?: string } | null)?.name;
    if (errName !== 'RenderingCancelledException') {
      throw err;
    }
  } finally {
    if (activeRenderTasks.get(canvas) === task) {
      activeRenderTasks.delete(canvas);
    }
  }
}
