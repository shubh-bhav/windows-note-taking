import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { exportNotebookToPdf } from './pdfExport';
import { createWelcomeNotebook } from './welcomeNotebook';

test('exports welcome multi-page notebook with vector strokes to a valid PDF', async () => {
  const notebook = createWelcomeNotebook();
  const pdfBytes = await exportNotebookToPdf(notebook);
  assert.ok(pdfBytes instanceof Uint8Array);
  assert.ok(pdfBytes.byteLength > 1000);

  const loaded = await PDFDocument.load(pdfBytes);
  assert.equal(loaded.getPageCount(), notebook.pages.length);
});

test('exports notebook annotated over an embedded source PDF page', async () => {
  const srcDoc = await PDFDocument.create();
  srcDoc.addPage([600, 800]);
  srcDoc.addPage([600, 800]);
  const srcBytes = await srcDoc.save();
  const srcBuffer = Uint8Array.from(srcBytes).buffer;

  const notebook = createWelcomeNotebook();
  notebook.pages = [
    {
      id: 'pdf-p1',
      width: 816,
      height: 1088,
      template: 'blank',
      theme: 'pure-white',
      strokes: notebook.pages[0].strokes.slice(0, 2),
      images: [],
      pdfRef: {
        pdfAssetId: 'asset-1',
        pageIndex: 1,
        originalWidth: 600,
        originalHeight: 800,
      },
    },
  ];

  const outBytes = await exportNotebookToPdf(notebook, undefined, async (id) =>
    id === 'asset-1' ? srcBuffer : undefined
  );
  const loaded = await PDFDocument.load(outBytes);
  assert.equal(loaded.getPageCount(), 1);
  assert.equal(Math.round(loaded.getPage(0).getSize().width), 600);
});

test('exports notebook page containing pasted text boxes cleanly to PDF', async () => {
  const notebook = createWelcomeNotebook();
  notebook.pages = [
    {
      ...notebook.pages[0],
      texts: [
        {
          id: 'txt-test-1',
          content: 'Vector ink and pasted PDF notes remain crisp when exported.',
          x: 72,
          y: 120,
          width: 320,
          fontSize: 15,
          color: '#f8fafc',
          cardStyle: 'tinted',
          zIndex: 25,
        },
      ],
    },
  ];

  const outBytes = await exportNotebookToPdf(notebook);
  const loaded = await PDFDocument.load(outBytes);
  assert.equal(loaded.getPageCount(), 1);
  assert.ok(outBytes.byteLength > 1000);
});

test('exports notebook page with custom background color and ruled template to PDF', async () => {
  const notebook = createWelcomeNotebook();
  notebook.pages = [
    {
      ...notebook.pages[0],
      template: 'ruled',
      theme: 'custom',
      customBgColor: '#10261e',
    },
  ];

  const outBytes = await exportNotebookToPdf(notebook);
  const loaded = await PDFDocument.load(outBytes);
  assert.equal(loaded.getPageCount(), 1);
  assert.ok(outBytes.byteLength > 1000);
});

test('exports custom page size (A4 landscape) with matching PDF dimensions', async () => {
  const notebook = createWelcomeNotebook();
  notebook.pages = [
    {
      ...notebook.pages[0],
      width: 1123,
      height: 794,
      template: 'cornell',
    },
  ];

  const outBytes = await exportNotebookToPdf(notebook);
  const loaded = await PDFDocument.load(outBytes);
  const size = loaded.getPage(0).getSize();
  assert.equal(Math.round(size.width), Math.round(1123 * 0.75));
  assert.equal(Math.round(size.height), Math.round(794 * 0.75));
});
