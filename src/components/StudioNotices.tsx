import React from 'react';
import {
  Check,
  Eye,
  FilePlus2,
  FileUp,
  FolderCheck,
  FolderPlus,
  X,
} from 'lucide-react';
import { DockAnchor, PenToolKind } from '../types/notebook';
import { PenQuickInks, QuickInkSlotIndex, getInkColorName } from '../utils/penPresets';

export interface ClipboardNoticeState {
  message: string;
  detail?: string;
  previewDataUrl?: string;
}

export interface InkCycleHudState {
  pen: PenToolKind;
  slotIndex: QuickInkSlotIndex;
  color: string;
  slots: PenQuickInks;
}

interface FocusRevealControlsProps {
  visible: boolean;
  onReveal: () => void;
}

export const FocusRevealControls: React.FC<FocusRevealControlsProps> = React.memo(
  ({ visible, onReveal }) => {
    if (!visible) return null;
    return (
      <>
        <div
          aria-hidden="true"
          onPointerMove={(e) => {
            if (e.pointerType !== 'touch') onReveal();
          }}
          className="fixed top-0 inset-x-0 h-2.5 z-40"
        />
        <div
          aria-hidden="true"
          onPointerMove={(e) => {
            if (e.pointerType !== 'touch') onReveal();
          }}
          className="fixed bottom-0 inset-x-0 h-2.5 z-40"
        />
        <button
          type="button"
          data-testid="focus-reveal-controls"
          aria-label="Show studio controls"
          onClick={onReveal}
          className="studio-sheet-enter fixed top-2.5 right-3 z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--studio-popover-bg)] backdrop-blur-md border border-[var(--studio-border)] text-xs font-medium text-zinc-700 dark:text-zinc-200 shadow-lg hover:opacity-95 transition-opacity"
        >
          <Eye className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
          <span>Controls</span>
        </button>
      </>
    );
  }
);

interface PdfImportChoiceDialogProps {
  file: File | null;
  onCancel: () => void;
  onAppendToCurrent: (file: File) => void;
  onImportAsNew: (file: File) => void;
}

export const PdfImportChoiceDialog: React.FC<PdfImportChoiceDialogProps> = React.memo(
  ({ file, onCancel, onAppendToCurrent, onImportAsNew }) => {
    if (!file) return null;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-import-dialog-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      >
        <div className="w-full max-w-md rounded-2xl bg-[var(--studio-popover-bg)] border border-[var(--studio-border)] shadow-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="pdf-import-dialog-title"
                className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Import PDF Document
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-[320px] tabular-nums">
                {file.name} · {Math.max(1, Math.round(file.size / 1024))} KB
              </p>
            </div>
            <button
              type="button"
              aria-label="Cancel PDF import"
              onClick={onCancel}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="pdf-choice-append"
              onClick={() => onAppendToCurrent(file)}
              className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Append to Current</span>
            </button>

            <button
              type="button"
              data-testid="pdf-choice-new"
              onClick={() => onImportAsNew(file)}
              className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--studio-elevated)] hover:opacity-90 border border-[var(--studio-border)] text-zinc-800 dark:text-zinc-100 text-xs font-medium transition-colors"
            >
              <FolderPlus className="w-4 h-4 text-[var(--studio-accent-text)]" />
              <span>New Notebook</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
);

interface StudioNoticesProps {
  dockAnchor: DockAnchor;
  drawerOpen: boolean;
  isFullscreen: boolean;
  isImportingPdf: boolean;
  importNotice: string | null;
  exportNotice: string | null;
  clipboardNotice: ClipboardNoticeState | null;
  inkCycleHud: InkCycleHudState | null;
  onDismissImportNotice: () => void;
  onDismissExportNotice: () => void;
  onDismissClipboardNotice: () => void;
}

export const StudioNotices: React.FC<StudioNoticesProps> = React.memo(
  ({
    dockAnchor,
    drawerOpen,
    isFullscreen,
    isImportingPdf,
    importNotice,
    exportNotice,
    clipboardNotice,
    inkCycleHud,
    onDismissImportNotice,
    onDismissExportNotice,
    onDismissClipboardNotice,
  }) => {
    const bottomClass = dockAnchor === 'bottom' && !drawerOpen ? 'bottom-[68px]' : 'bottom-4';

    return (
      <>
        {importNotice && (
          <div
            role="alert"
            className={`fixed ${bottomClass} left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 px-4 py-2.5 rounded-xl bg-rose-950/95 text-rose-100 border border-rose-500/40 shadow-xl text-xs`}
          >
            <span>{importNotice}</span>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={onDismissImportNotice}
              className="p-0.5 rounded hover:bg-rose-800/60"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {exportNotice && !importNotice && !isImportingPdf && (
          <div
            role="status"
            data-testid="export-saved-notice"
            className={`fixed ${bottomClass} left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900/95 text-emerald-300 border border-emerald-500/40 shadow-xl text-xs font-medium max-w-[90vw]`}
          >
            <FolderCheck className="w-4 h-4 shrink-0 text-emerald-400" />
            <span className="truncate">{exportNotice}</span>
            <button
              type="button"
              aria-label="Dismiss save notice"
              onClick={onDismissExportNotice}
              className="p-0.5 rounded hover:bg-white/10 text-emerald-200 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isImportingPdf && (
          <div
            className={`fixed ${bottomClass} left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900/95 text-sky-300 border border-sky-500/40 shadow-xl text-xs font-medium`}
          >
            <FileUp className="w-3.5 h-3.5 animate-pulse" />
            <span>Importing PDF pages...</span>
          </div>
        )}

        {clipboardNotice && !importNotice && !isImportingPdf && (
          <div
            role="status"
            data-testid="clipboard-toast"
            className={`studio-sheet-enter fixed ${bottomClass} right-4 z-[60] flex items-center gap-3 px-3 py-2 rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-2xl max-w-[340px]`}
          >
            {clipboardNotice.previewDataUrl ? (
              <img
                src={clipboardNotice.previewDataUrl}
                alt="Copied snapshot preview"
                className="w-11 h-11 rounded-lg object-cover border border-[var(--studio-border)] bg-white shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-xl bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] flex items-center justify-center shrink-0">
                <Check className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {clipboardNotice.message}
              </div>
              {clipboardNotice.detail && (
                <div className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 truncate">
                  {clipboardNotice.detail}
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="Dismiss clipboard notification"
              onClick={onDismissClipboardNotice}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {inkCycleHud && (
          <div
            role="status"
            aria-live="polite"
            data-testid="ink-cycle-hud"
            className={`pointer-events-none fixed ${
              isFullscreen ? 'top-4' : 'top-[76px]'
            } left-1/2 -translate-x-1/2 z-[65] flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl bg-[var(--studio-popover-bg)] backdrop-blur-xl border border-[var(--studio-border)] shadow-xl text-xs`}
          >
            <span className="font-display font-semibold text-zinc-900 dark:text-zinc-100">
              {inkCycleHud.pen === 'fountain'
                ? 'Fountain'
                : inkCycleHud.pen === 'ballpoint'
                  ? 'Ballpoint'
                  : 'Highlighter'}
            </span>
            <span aria-hidden="true" className="text-zinc-400">
              ·
            </span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {inkCycleHud.slots.map((slotColor, idx) => (
                <span
                  key={`hud-slot-${idx}`}
                  style={{ backgroundColor: slotColor }}
                  className={`rounded-full border transition-transform ${
                    idx === inkCycleHud.slotIndex
                      ? 'w-3.5 h-3.5 ring-2 ring-[var(--studio-accent)] ring-offset-1 ring-offset-white dark:ring-offset-[#151b26] border-zinc-400 scale-110'
                      : 'w-2.5 h-2.5 border-black/20 dark:border-white/25 opacity-60'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-300">
              Ink {inkCycleHud.slotIndex + 1}/3 · {getInkColorName(inkCycleHud.color)}
            </span>
          </div>
        )}
      </>
    );
  }
);
