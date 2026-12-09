import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Edit3,
  FilePlus2,
  FileUp,
  ImagePlus,
  Layers,
  Maximize2,
  MousePointer,
  Scissors,
  StickyNote,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { PageImage, PageText } from '../types/notebook';

export interface ContextMenuState {
  clientX: number;
  clientY: number;
  pageId: string;
  pageX: number;
  pageY: number;
  hitTextId: string | null;
  hitImageId: string | null;
}

interface CanvasContextMenuProps {
  menu: ContextMenuState | null;
  hitText: PageText | null;
  hitImage: PageImage | null;
  hasSelection: boolean;
  hasSelectionClipboard: boolean;
  onClose: () => void;
  onPasteAtCursor: () => void;
  onPasteSelectionAtCursor: () => void;
  onOpenQuickPaste: () => void;
  onAddTextBox: () => void;
  onAddStickyNote: () => void;
  onToggleBookmark: () => void;
  isPageBookmarked: boolean;
  onTriggerInsertImage: () => void;
  onTriggerImportPdf: () => void;
  onEditText: (textId: string) => void;
  onCopyText: (text: PageText) => void;
  onDuplicateText: (textId: string) => void;
  onDeleteText: (textId: string) => void;
  onSelectImage: (imageId: string) => void;
  onCopyImage: (img: PageImage) => void;
  onDuplicateImage: (imageId: string) => void;
  onDeleteImage: (imageId: string) => void;
  onCutSelection: () => void;
  onCopySelection: () => void;
  onDuplicateSelection: () => void;
  onDeleteSelection: () => void;
  onAddBlankPage: () => void;
  onOpenTemplatePicker: (info: { clientX: number; clientY: number; pageId: string }) => void;
  onFitWidth: () => void;
}

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({
  menu,
  hitText,
  hitImage,
  hasSelection,
  hasSelectionClipboard,
  onClose,
  onPasteAtCursor,
  onPasteSelectionAtCursor,
  onOpenQuickPaste,
  onAddTextBox,
  onAddStickyNote,
  onToggleBookmark,
  isPageBookmarked,
  onTriggerInsertImage,
  onTriggerImportPdf,
  onEditText,
  onCopyText,
  onDuplicateText,
  onDeleteText,
  onSelectImage,
  onCopyImage,
  onDuplicateImage,
  onDeleteImage,
  onCutSelection,
  onCopySelection,
  onDuplicateSelection,
  onDeleteSelection,
  onAddBlankPage,
  onOpenTemplatePicker,
  onFitWidth,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!menu) return;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const w = menuRef.current?.offsetWidth ?? 232;
    const h = menuRef.current?.offsetHeight ?? 320;
    const left = Math.max(8, Math.min(menu.clientX, vw - w - 10));
    const top = Math.max(8, Math.min(menu.clientY, vh - h - 10));
    setPos({ left, top });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const itemClass =
    'w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.07] transition-colors';
  const dangerItemClass =
    'w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors';

  return (
    <div
      ref={menuRef}
      role="menu"
      data-testid="canvas-context-menu"
      style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 w-[232px] rounded-xl bg-white dark:bg-[#151922] border border-zinc-200/90 dark:border-white/[0.1] shadow-[0_18px_42px_-10px_rgba(0,0,0,0.5)] py-1.5 select-none"
    >
      {/* Clipboard & Paste Group */}
      <button
        type="button"
        role="menuitem"
        data-testid="ctx-paste"
        onClick={() => {
          onPasteAtCursor();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <ClipboardPaste className="w-3.5 h-3.5 text-sky-500" />
          <span>{hasSelectionClipboard ? 'Paste Selection' : 'Paste'}</span>
        </span>
        <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">Ctrl+V</span>
      </button>

      {hasSelectionClipboard && (
        <button
          type="button"
          role="menuitem"
          data-testid="ctx-paste-lasso-explicit"
          onClick={() => {
            onPasteSelectionAtCursor();
            onClose();
          }}
          className={itemClass}
        >
          <span className="flex items-center gap-2">
            <ClipboardPaste className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            <span>Paste Copied Strokes</span>
          </span>
        </button>
      )}

      <button
        type="button"
        role="menuitem"
        data-testid="ctx-paste-box"
        onClick={() => {
          onOpenQuickPaste();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <Type className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <span>Paste Text or Image...</span>
        </span>
      </button>

      <div className="my-1 border-t border-zinc-200/80 dark:border-white/[0.07]" />

      {/* Insert Group */}
      <button
        type="button"
        role="menuitem"
        data-testid="ctx-add-text"
        onClick={() => {
          onAddTextBox();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <Edit3 className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <span>Add Text Box</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        data-testid="ctx-add-sticky"
        onClick={() => {
          onAddStickyNote();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <StickyNote className="w-3.5 h-3.5 text-amber-500" />
          <span>Add Sticky Note</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        data-testid="ctx-toggle-bookmark"
        onClick={() => {
          onToggleBookmark();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <Bookmark className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
          <span>{isPageBookmarked ? 'Remove Bookmark' : 'Bookmark Page'}</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        data-testid="ctx-insert-image"
        onClick={() => {
          onTriggerInsertImage();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <ImagePlus className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <span>Insert Image...</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        data-testid="ctx-import-pdf"
        onClick={() => {
          onTriggerImportPdf();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <FileUp className="w-3.5 h-3.5 text-sky-500" />
          <span>Import PDF...</span>
        </span>
      </button>

      {/* Contextual Target: Pasted Text Box */}
      {hitText && (
        <>
          <div className="my-1 border-t border-zinc-200/80 dark:border-white/[0.07]" />
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-edit-text"
            onClick={() => {
              onEditText(hitText.id);
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <Edit3 className="w-3.5 h-3.5 text-sky-500" />
              <span>Edit Text</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-copy-text"
            onClick={() => {
              onCopyText(hitText);
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <ClipboardCopy className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Copy Text</span>
            </span>
            <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">Ctrl+C</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDuplicateText(hitText.id);
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <Copy className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Duplicate Text</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-delete-text"
            onClick={() => {
              onDeleteText(hitText.id);
              onClose();
            }}
            className={dangerItemClass}
          >
            <span className="flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Text</span>
            </span>
          </button>
        </>
      )}

      {/* Contextual Target: Placed Image */}
      {!hitText && hitImage && (
        <>
          <div className="my-1 border-t border-zinc-200/80 dark:border-white/[0.07]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSelectImage(hitImage.id);
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <MousePointer className="w-3.5 h-3.5 text-sky-500" />
              <span>Select &amp; Resize Image</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyImage(hitImage);
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <ClipboardCopy className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Copy Image</span>
            </span>
            <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">Ctrl+C</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDuplicateImage(hitImage.id);
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <Copy className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Duplicate Image</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteImage(hitImage.id);
              onClose();
            }}
            className={dangerItemClass}
          >
            <span className="flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Image</span>
            </span>
          </button>
        </>
      )}

      {/* Contextual Target: Lasso Selection */}
      {hasSelection && !hitText && !hitImage && (
        <>
          <div className="my-1 border-t border-zinc-200/80 dark:border-white/[0.07]" />
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-cut-selection"
            onClick={() => {
              onCutSelection();
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <Scissors className="w-3.5 h-3.5 text-sky-500" />
              <span>Cut Selection</span>
            </span>
            <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">Ctrl+X</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-copy-selection"
            onClick={() => {
              onCopySelection();
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <ClipboardCopy className="w-3.5 h-3.5 text-sky-500" />
              <span>Copy Selection</span>
            </span>
            <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">Ctrl+C</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-duplicate-selection"
            onClick={() => {
              onDuplicateSelection();
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <Copy className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Duplicate Selection</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-delete-selection"
            onClick={() => {
              onDeleteSelection();
              onClose();
            }}
            className={dangerItemClass}
          >
            <span className="flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Selection</span>
            </span>
            <span className="text-[11px] font-mono text-rose-400/80">Del</span>
          </button>
        </>
      )}

      <div className="my-1 border-t border-zinc-200/80 dark:border-white/[0.07]" />

      {/* Page Utilities */}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onAddBlankPage();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <FilePlus2 className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <span>Add Blank Page</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        data-testid="ctx-insert-template"
        onClick={() => {
          onOpenTemplatePicker({
            clientX: menu.clientX,
            clientY: menu.clientY,
            pageId: menu.pageId,
          });
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
          <span>Insert Template or Kit...</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onFitWidth();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <Maximize2 className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <span>Fit Page Width</span>
        </span>
      </button>
    </div>
  );
};

interface QuickPasteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitText: (text: string, asCard: boolean) => void;
  onPasteImageFile: (file: File) => void;
}

export const QuickPasteDialog: React.FC<QuickPasteDialogProps> = ({
  isOpen,
  onClose,
  onSubmitText,
  onPasteImageFile,
}) => {
  const [text, setText] = useState('');
  const [asCard, setAsCard] = useState(true);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setText('');
      window.setTimeout(() => areaRef.current?.focus(), 20);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-paste-title"
      data-testid="quick-paste-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141821] border border-zinc-200 dark:border-white/[0.09] shadow-2xl p-5 space-y-3.5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="quick-paste-title"
              className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Paste Text or Image
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Press Ctrl+V here to paste text or a screenshot copied from any PDF or webpage.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close paste dialog"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <textarea
          ref={areaRef}
          data-testid="quick-paste-textarea"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const items = e.clipboardData?.items;
            if (items) {
              for (const item of Array.from(items)) {
                if (item.type.startsWith('image/')) {
                  const file = item.getAsFile();
                  if (file) {
                    e.preventDefault();
                    onPasteImageFile(file);
                    onClose();
                    return;
                  }
                }
              }
            }
          }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && text.trim()) {
              e.preventDefault();
              onSubmitText(text.trim(), asCard);
              onClose();
            } else if (e.key === 'Escape') {
              onClose();
            }
          }}
          placeholder="Press Ctrl+V or type your note here..."
          className="w-full px-3 py-2.5 rounded-xl text-sm bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-sky-500/70 resize-y"
        />

        <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={asCard}
              onChange={(e) => setAsCard(e.target.checked)}
              className="rounded accent-sky-500"
            />
            <span>Add subtle note card backing</span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="quick-paste-submit"
              disabled={!text.trim()}
              onClick={() => {
                if (!text.trim()) return;
                onSubmitText(text.trim(), asCard);
                onClose();
              }}
              className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-40 text-xs font-semibold transition-colors"
            >
              Place on Page
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
