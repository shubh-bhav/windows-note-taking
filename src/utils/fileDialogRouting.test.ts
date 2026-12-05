import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFilePickerTypes,
  resolveExportStrategy,
  resolveOpenStrategy,
  sanitizeExportFilename,
} from './fileDialogRouting';

describe('fileDialogRouting', () => {
  it('sanitizes notebook titles into safe export filenames with enforced extension', () => {
    assert.equal(sanitizeExportFilename('Physics: Lecture 04?', '.pdf'), 'Physics_ Lecture 04_.pdf');
    assert.equal(sanitizeExportFilename('  My Notes.pdf  ', '.pdf'), 'My Notes.pdf');
    assert.equal(sanitizeExportFilename('   ', '.pdf'), 'vellum-note.pdf');
    assert.equal(sanitizeExportFilename('   ', '.note'), 'notebook.note');
    assert.equal(sanitizeExportFilename('Backup/2026\\Term 1', '.note'), 'Backup_2026_Term 1.note');
  });

  it('routes exports to native folder-aware dialogs whenever Electron or a browser storage folder is active', () => {
    assert.equal(
      resolveExportStrategy({
        hasDesktopBridge: true,
        hasSavePicker: false,
        isInIframe: false,
        hasBrowserFolder: false,
      }),
      'electron-dialog'
    );

    assert.equal(
      resolveExportStrategy({
        hasDesktopBridge: false,
        hasSavePicker: true,
        isInIframe: false,
        hasBrowserFolder: true,
      }),
      'browser-fs-picker'
    );

    assert.equal(
      resolveExportStrategy({
        hasDesktopBridge: false,
        hasSavePicker: true,
        isInIframe: false,
        hasBrowserFolder: false,
      }),
      'browser-download'
    );

    assert.equal(
      resolveExportStrategy({
        hasDesktopBridge: false,
        hasSavePicker: true,
        isInIframe: true,
        hasBrowserFolder: true,
      }),
      'browser-download'
    );
  });

  it('routes file opening to Electron or browser folder picker when a local folder is active and falls back safely otherwise', () => {
    assert.equal(
      resolveOpenStrategy({
        hasDesktopBridge: true,
        hasOpenPicker: false,
        isInIframe: false,
        hasBrowserFolder: false,
      }),
      'electron-dialog'
    );

    assert.equal(
      resolveOpenStrategy({
        hasDesktopBridge: false,
        hasOpenPicker: true,
        isInIframe: false,
        hasBrowserFolder: true,
      }),
      'browser-fs-picker'
    );

    assert.equal(
      resolveOpenStrategy({
        hasDesktopBridge: false,
        hasOpenPicker: false,
        isInIframe: false,
        hasBrowserFolder: true,
      }),
      'fallback-input'
    );

    assert.equal(
      resolveOpenStrategy({
        hasDesktopBridge: false,
        hasOpenPicker: true,
        isInIframe: true,
        hasBrowserFolder: true,
      }),
      'fallback-input'
    );
  });

  it('produces valid accept filters for pdf, note backups, and images', () => {
    assert.deepEqual(buildFilePickerTypes('pdf')[0].accept['application/pdf'], ['.pdf']);
    assert.deepEqual(buildFilePickerTypes('note')[0].accept['application/json'], ['.note', '.json']);
    assert.ok(buildFilePickerTypes('image')[0].accept['image/*'].includes('.png'));
  });
});
