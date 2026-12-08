import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, GripHorizontal, StickyNote as StickyIcon, Trash2 } from 'lucide-react';
import { StickyNote, StickyNoteColor } from '../types/notebook';

interface StickyNoteLayerProps {
  stickyNotes: StickyNote[];
  selectedStickyId: string | null;
  interactive: boolean;
  zoom: number;
  onSelectSticky: (id: string | null) => void;
  onUpdateSticky: (id: string, patch: Partial<StickyNote>, commit?: boolean) => void;
  onDeleteSticky: (id: string) => void;
}

export const STICKY_COLOR_STYLES: Record<
  StickyNoteColor,
  {
    bg: string;
    headerBg: string;
    border: string;
    text: string;
    muted: string;
    swatch: string;
  }
> = {
  amber: {
    bg: '#fef3c7',
    headerBg: '#fde68a',
    border: 'rgba(217, 119, 6, 0.45)',
    text: '#451a03',
    muted: '#92400e',
    swatch: '#fbbf24',
  },
  coral: {
    bg: '#ffe4e6',
    headerBg: '#fecdd3',
    border: 'rgba(225, 29, 72, 0.4)',
    text: '#4c0519',
    muted: '#9f1239',
    swatch: '#fb7185',
  },
  sage: {
    bg: '#dcfce7',
    headerBg: '#bbf7d0',
    border: 'rgba(22, 163, 74, 0.4)',
    text: '#052e16',
    muted: '#166534',
    swatch: '#4ade80',
  },
  sky: {
    bg: '#e0f2fe',
    headerBg: '#bae6fd',
    border: 'rgba(2, 132, 199, 0.4)',
    text: '#082f49',
    muted: '#075985',
    swatch: '#38bdf8',
  },
  lavender: {
    bg: '#ede9fe',
    headerBg: '#ddd6fe',
    border: 'rgba(124, 58, 237, 0.4)',
    text: '#2e1065',
    muted: '#5b21b6',
    swatch: '#a78bfa',
  },
};

const COLOR_ORDER: StickyNoteColor[] = ['amber', 'coral', 'sage', 'sky', 'lavender'];

export const StickyNoteLayer: React.FC<StickyNoteLayerProps> = ({
  stickyNotes,
  selectedStickyId,
  interactive,
  zoom,
  onSelectSticky,
  onUpdateSticky,
  onDeleteSticky,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const dragRef = useRef<{
    type: 'move' | 'resize';
    note: StickyNote;
    startX: number;
    startY: number;
  } | null>(null);

  useEffect(() => {
    if (editingId && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [editingId]);

  const sorted = [...stickyNotes].sort((a, b) => a.zIndex - b.zIndex);

  const startDrag = (e: React.PointerEvent, note: StickyNote, type: 'move' | 'resize') => {
    e.stopPropagation();
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    onSelectSticky(note.id);
    dragRef.current = {
      type,
      note: { ...note },
      startX: e.clientX,
      startY: e.clientY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const state = dragRef.current;
    if (!state) return;
    e.stopPropagation();
    const dx = (e.clientX - state.startX) / zoom;
    const dy = (e.clientY - state.startY) / zoom;

    if (state.type === 'move') {
      onUpdateSticky(
        state.note.id,
        {
          x: Math.max(8, Math.round(state.note.x + dx)),
          y: Math.max(8, Math.round(state.note.y + dy)),
        },
        false
      );
    } else {
      onUpdateSticky(
        state.note.id,
        {
          width: Math.max(150, Math.min(460, Math.round(state.note.width + dx))),
          height: Math.max(110, Math.min(420, Math.round(state.note.height + dy))),
        },
        false
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const state = dragRef.current;
    if (!state) return;
    e.stopPropagation();
    dragRef.current = null;
    onUpdateSticky(state.note.id, {}, true);
  };

  return (
    <div className="absolute inset-0 pointer-events-none">
      {sorted.map((note) => {
        const theme = STICKY_COLOR_STYLES[note.color] ?? STICKY_COLOR_STYLES.amber;
        const isSelected = selectedStickyId === note.id || editingId === note.id;
        const canInteract = interactive || isSelected || Boolean(note.collapsed);

        if (note.collapsed) {
          return (
            <div
              key={note.id}
              data-sticky-id={note.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectSticky(note.id);
              }}
              style={{
                left: `${note.x}px`,
                top: `${note.y}px`,
                backgroundColor: theme.headerBg,
                borderColor: theme.border,
                color: theme.text,
              }}
              className={`absolute pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border shadow-md cursor-pointer select-none ${
                isSelected ? 'ring-2 ring-sky-400' : ''
              }`}
            >
              <StickyIcon size={13} style={{ color: theme.muted }} />
              <span className="text-[11px] font-semibold max-w-[140px] truncate">
                {note.content.trim() || 'Sticky Note'}
              </span>
              <button
                type="button"
                title="Expand sticky note"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateSticky(note.id, { collapsed: false }, true);
                }}
                className="p-0.5 rounded hover:bg-black/10 transition-colors"
              >
                <ChevronDown size={13} />
              </button>
            </div>
          );
        }

        return (
          <div
            key={note.id}
            data-sticky-id={note.id}
            onPointerDown={(e) => {
              if (!canInteract && editingId !== note.id) return;
              e.stopPropagation();
              onSelectSticky(note.id);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onSelectSticky(note.id);
              setEditingId(note.id);
            }}
            style={{
              left: `${note.x}px`,
              top: `${note.y}px`,
              width: `${note.width}px`,
              height: `${note.height}px`,
              backgroundColor: theme.bg,
              borderColor: theme.border,
              color: theme.text,
              zIndex: isSelected ? 40 : 20,
            }}
            className={`absolute rounded-lg border shadow-[0_12px_28px_-10px_rgba(15,23,42,0.34)] flex flex-col overflow-hidden pointer-events-auto transition-shadow ${
              isSelected ? 'ring-2 ring-sky-400/90' : ''
            }`}
          >
            {/* Header Drag & Color Controls */}
            <div
              onPointerDown={(e) => startDrag(e, note, 'move')}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
              className="h-7 px-2 border-b flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing select-none shrink-0"
            >
              <div className="flex items-center gap-1">
                <GripHorizontal size={13} style={{ color: theme.muted }} />
                {isSelected && (
                  <div className="flex items-center gap-1 ml-1">
                    {COLOR_ORDER.map((c) => (
                      <button
                        key={c}
                        type="button"
                        title={`Switch to ${c}`}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateSticky(note.id, { color: c }, true);
                        }}
                        style={{ backgroundColor: STICKY_COLOR_STYLES[c].swatch }}
                        className={`w-3 h-3 rounded-full border border-black/20 transition-transform ${
                          note.color === c ? 'scale-125 ring-1 ring-black/40' : 'opacity-75 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  title="Collapse to pin"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingId(null);
                    onUpdateSticky(note.id, { collapsed: true }, true);
                  }}
                  className="p-1 rounded hover:bg-black/10 transition-colors"
                >
                  <ChevronUp size={12} />
                </button>
                <button
                  type="button"
                  title="Delete sticky note"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSticky(note.id);
                  }}
                  className="p-1 rounded hover:bg-rose-500/20 hover:text-rose-700 transition-colors"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>

            {/* Body */}
            <textarea
              ref={editingId === note.id ? textareaRef : undefined}
              value={note.content}
              placeholder="Write a quick note..."
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectSticky(note.id);
                setEditingId(note.id);
              }}
              onChange={(e) => onUpdateSticky(note.id, { content: e.target.value }, false)}
              onBlur={() => {
                setEditingId((curr) => (curr === note.id ? null : curr));
                onUpdateSticky(note.id, {}, true);
              }}
              style={{ color: theme.text }}
              className="flex-1 w-full p-2.5 bg-transparent resize-none border-none outline-none text-[13px] leading-relaxed font-medium placeholder:text-current placeholder:opacity-60"
            />

            {/* Corner Resize Handle */}
            <div
              title="Resize sticky note"
              onPointerDown={(e) => startDrag(e, note, 'resize')}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="absolute right-0.5 bottom-0.5 w-3.5 h-3.5 cursor-nwse-resize opacity-45 hover:opacity-100 flex items-end justify-end p-0.5"
            >
              <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                <path d="M7 1L1 7M7 4L4 7" stroke={theme.muted} strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        );
      })}
    </div>
  );
};
