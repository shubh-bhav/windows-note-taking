import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NOTEBOOK_PRESETS,
  getPresetById,
  insertPresetSpreadIntoNotebook,
  insertTemplatePageIntoNotebook,
  instantiatePresetNotebook,
} from './notebookPresets';
import { PAGE_TEMPLATE_META } from './pageTemplates';
import { Notebook } from '../types/notebook';

function makeSampleNotebook(): Notebook {
  const now = 1_700_000_000_000;
  return {
    id: 'nb-sample',
    title: 'Master Notebook',
    createdAt: now,
    updatedAt: now,
    defaultTemplate: 'ruled',
    defaultTheme: 'dark-slate',
    defaultPageWidth: 816,
    defaultPageHeight: 1056,
    coverId: 'midnight-indigo',
    folderId: null,
    pages: [
      {
        id: 'p1',
        width: 816,
        height: 1056,
        template: 'ruled',
        theme: 'dark-slate',
        strokes: [],
        images: [],
        label: 'Page One',
      },
      {
        id: 'p2-pdf',
        width: 1200,
        height: 1600,
        template: 'blank',
        theme: 'pure-white',
        pdfRef: {
          pdfAssetId: 'pdf-1',
          pageIndex: 0,
          originalWidth: 1200,
          originalHeight: 1600,
        },
        strokes: [],
        images: [],
        label: 'PDF Page',
      },
      {
        id: 'p3',
        width: 816,
        height: 1056,
        template: 'ruled',
        theme: 'dark-slate',
        strokes: [],
        images: [],
        label: 'Page Three',
      },
    ],
  };
}

describe('notebook presets & starter kits', () => {
  it('defines 8 unique curated starter kits with valid templates and multi-page spreads', () => {
    assert.equal(NOTEBOOK_PRESETS.length, 8);
    assert.equal(new Set(NOTEBOOK_PRESETS.map((p) => p.id)).size, 8);

    const validTemplates = new Set(PAGE_TEMPLATE_META.map((t) => t.id));
    for (const preset of NOTEBOOK_PRESETS) {
      assert.ok(preset.title.trim().length > 0);
      assert.ok(preset.description.trim().length > 0);
      assert.ok(preset.pages.length >= 3);
      assert.ok(validTemplates.has(preset.defaultTemplate));
      for (const page of preset.pages) {
        assert.ok(validTemplates.has(page.template));
        assert.ok(page.label.trim().length > 0);
      }
    }
  });

  it('instantiates a preset notebook with theme/title/folder overrides and contrast-safe starter text', () => {
    const planner = getPresetById('preset-daily-weekly-planner');
    assert.ok(planner);

    const darkJournal = getPresetById('preset-mindful-journal');
    assert.ok(darkJournal);

    const instantiated = instantiatePresetNotebook(darkJournal, {
      title: 'My Evening Journal',
      theme: 'pitch-black',
      folderId: 'fld-personal',
    });

    assert.equal(instantiated.title, 'My Evening Journal');
    assert.equal(instantiated.defaultTheme, 'pitch-black');
    assert.equal(instantiated.folderId, 'fld-personal');
    assert.equal(instantiated.coverId, darkJournal.coverId);
    assert.equal(instantiated.pages.length, darkJournal.pages.length);

    const textPage = instantiated.pages.find((p) => (p.texts?.length ?? 0) > 0);
    assert.ok(textPage);
    assert.equal(textPage.texts![0].color, '#f8fafc');
    assert.equal(instantiated.pages[0].theme, 'pitch-black');
  });

  it('inserts a single template after the active page and at the end with smart PDF size fallback', () => {
    const base = makeSampleNotebook();

    const afterFirst = insertTemplatePageIntoNotebook(base, 'weekly', {
      placement: 'after-current',
      anchorPageId: 'p1',
    });
    assert.equal(afterFirst.insertIndex, 1);
    assert.equal(afterFirst.notebook.pages.length, 4);
    assert.equal(afterFirst.notebook.pages[1].template, 'weekly');
    assert.equal(afterFirst.notebook.pages[1].theme, 'dark-slate');
    assert.equal(afterFirst.notebook.pages[1].width, 816);

    const afterPdf = insertTemplatePageIntoNotebook(base, 'cornell', {
      placement: 'after-current',
      anchorPageId: 'p2-pdf',
    });
    assert.equal(afterPdf.insertIndex, 2);
    assert.equal(afterPdf.insertedPages[0].width, 816);
    assert.equal(afterPdf.insertedPages[0].height, 1056);

    const atEnd = insertTemplatePageIntoNotebook(base, 'habit', {
      placement: 'end',
      anchorPageId: 'p1',
      themeOverride: 'warm-paper',
    });
    assert.equal(atEnd.insertIndex, 3);
    assert.equal(atEnd.notebook.pages[3].template, 'habit');
    assert.equal(atEnd.notebook.pages[3].theme, 'warm-paper');
  });

  it('inserts an entire starter kit spread or a single spread page with unique IDs and contrast-safe text', () => {
    const base = makeSampleNotebook();
    const journalKit = getPresetById('preset-mindful-journal');
    assert.ok(journalKit);

    const fullSpread = insertPresetSpreadIntoNotebook(base, journalKit, {
      placement: 'after-current',
      anchorPageId: 'p1',
    });
    assert.equal(fullSpread.insertIndex, 1);
    assert.equal(fullSpread.insertedPages.length, journalKit.pages.length);
    assert.equal(fullSpread.notebook.pages.length, base.pages.length + journalKit.pages.length);

    const textInserted = fullSpread.insertedPages.find((p) => (p.texts?.length ?? 0) > 0);
    assert.ok(textInserted);
    assert.equal(textInserted.theme, 'dark-slate');
    assert.equal(textInserted.texts![0].color, '#f8fafc');

    const secondSpread = insertPresetSpreadIntoNotebook(fullSpread.notebook, journalKit, {
      placement: 'end',
      pageIndices: [0],
    });
    assert.equal(secondSpread.insertedPages.length, 1);
    assert.equal(secondSpread.insertIndex, fullSpread.notebook.pages.length);
    const allIds = secondSpread.notebook.pages.map((p) => p.id);
    assert.equal(new Set(allIds).size, allIds.length);
  });
});
