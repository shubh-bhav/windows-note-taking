export type ExportKind = 'pdf' | 'note';
export type OpenDocumentKind = 'pdf' | 'note' | 'image';

export interface FilePickerAcceptType {
  description: string;
  accept: Record<string, string[]>;
}

export type ExportStrategy = 'electron-dialog' | 'browser-fs-picker' | 'browser-download';
export type OpenStrategy = 'electron-dialog' | 'browser-fs-picker' | 'fallback-input';

export function sanitizeExportFilename(rawName: string, expectedExt: '.pdf' | '.note'): string {
  const withoutExt = rawName
    .trim()
    .toLowerCase()
    .endsWith(expectedExt)
    ? rawName.trim().slice(0, rawName.trim().length - expectedExt.length)
    : rawName.trim();

  const cleaned = withoutExt
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 120);

  const stem = cleaned || (expectedExt === '.pdf' ? 'vellum-note' : 'notebook');
  return `${stem}${expectedExt}`;
}

export function buildFilePickerTypes(kind: OpenDocumentKind): FilePickerAcceptType[] {
  if (kind === 'pdf') {
    return [
      {
        description: 'PDF Document',
        accept: { 'application/pdf': ['.pdf'] },
      },
    ];
  }
  if (kind === 'note') {
    return [
      {
        description: 'Vellum Note Backup',
        accept: { 'application/json': ['.note', '.json'] },
      },
    ];
  }
  return [
    {
      description: 'Images',
      accept: {
        'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
      },
    },
  ];
}

export function resolveExportStrategy(env: {
  hasDesktopBridge: boolean;
  hasSavePicker: boolean;
  isInIframe: boolean;
  hasBrowserFolder: boolean;
}): ExportStrategy {
  if (env.hasDesktopBridge) return 'electron-dialog';
  if (!env.isInIframe && env.hasSavePicker && env.hasBrowserFolder) {
    return 'browser-fs-picker';
  }
  return 'browser-download';
}

export function resolveOpenStrategy(env: {
  hasDesktopBridge: boolean;
  hasOpenPicker: boolean;
  isInIframe: boolean;
  hasBrowserFolder: boolean;
}): OpenStrategy {
  if (env.hasDesktopBridge) return 'electron-dialog';
  if (!env.isInIframe && env.hasOpenPicker && env.hasBrowserFolder) {
    return 'browser-fs-picker';
  }
  return 'fallback-input';
}
