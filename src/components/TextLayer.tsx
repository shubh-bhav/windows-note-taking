import React, { useEffect, useRef } from 'react';
import {
  Copy,
  Edit3,
  Layers,
  Minus,
  Plus,
  Trash2,
} from 'lucide-react';
import { PageText, PageTheme } from '../types/notebook';
import { isDarkPageTheme } from '../utils/pageColor';

interface TextLayerProps {
  texts: PageText[];
  pageTheme: PageTheme;
  customBgColor?: string;
  selectedTextId: string | null;
  editingTextId: string | null;
  interactive: boolean;
  zoom: number;
  layerMode?: 'all' | 'content' | 'controls';
  onSelectText: (id: string | null) => void;
  onStartEditText: (id: string) => void;
  onStopEditText: () => void;
  onUpdateText: (id: string, patch: Partial<PageText>, commit?: boolean) => void;
  onDeleteText: (id: string) => void;
  onDuplicateText: (id: string) => void;
}

const TEXT_COLORS = ['#f8fafc', '#fde047', '#22d3ee', '#f43f5e', '#4ade80', '#0f172a'];

export const TextLayer: React.FC<TextLayerProps> = ({
  texts,
  pageTheme,
  customBgColor,
  selectedTextId,
  editingTextId,
  interactive,
  zoom,
  layerMode = 'all',
  onSelectText,
  onStartEditText,
  onStopEditText,
  onUpdateText,
  onDeleteText,
  onDuplicateText,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const dragRef = useRef<{
    type: 'move' | 'resize';
    txt: PageText;
    startX: number;
    startY: number;
  } | null>(null);

  const isDarkPaper = isDarkPageTheme(pageTheme, customBgColor);
  const sorted = [...texts].sort((a, b) => a.zIndex - b.zIndex);

  useEffect(() => {
    if (layerMode !== 'content' && editingTextId && textareaRef.current) {
      const el = textareaRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
      el.style.height = 'auto';
      el.style.height = `${Math.max(40, el.scrollHeight)}px`;
    }
  }, [editingTextId, layerMode]);

  const startDrag = (e: React.PointerEvent, txt: PageText, type: 'move' | 'resize') => {
    if (editingTextId === txt.id) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onSelectText(txt.id);
    dragRef.current = {
      type,
      txt: { ...txt },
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
      onUpdateText(state.txt.id, { x: state.txt.x + dx, y: state.txt.y + dy }, false);
    } else {
      onUpdateText(
        state.txt.id,
        { width: Math.max(120, Math.min(760, Math.round(state.txt.width + dx))) },
        false
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    const id = dragRef.current.txt.id;
    dragRef.current = null;
    onUpdateText(id, {}, true);
  };

  const showContentLayer = layerMode === 'all' || layerMode === 'content';
  const showControlsLayer = layerMode === 'all' || layerMode === 'controls';

  return (
    <div className="absolute inset-0 pointer-events-none">
      {sorted.map((txt) => {
        const isEditing = editingTextId === txt.id;
        const isSelected = selectedTextId === txt.id || isEditing;
        if (layerMode === 'controls' && !isSelected) return null;

        const canPointerInteract = interactive || isSelected;
        const hasCard = txt.cardStyle === 'tinted';

        const boxClass =
          layerMode === 'controls'
            ? `${hasCard ? 'px-3 py-2' : 'px-1.5 py-1'} bg-transparent border border-transparent`
            : hasCard
              ? isDarkPaper
                ? 'bg-slate-900/80 border border-white/10 px-3 py-2 shadow-lg'
                : 'bg-white/92 border border-zinc-200 px-3 py-2 shadow-md'
              : 'px-1.5 py-1';

        return (
          <div
            key={txt.id}
            data-testid={showContentLayer ? `page-text-${txt.id}` : `page-text-controls-${txt.id}`}
            onPointerDown={(e) => {
              if (!canPointerInteract || isEditing) return;
              if (e.button !== 0) return;
              startDrag(e, txt, 'move');
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onSelectText(txt.id);
              onStartEditText(txt.id);
            }}
            style={{
              left: `${txt.x}px`,
              top: `${txt.y}px`,
              width: `${txt.width}px`,
              zIndex: txt.zIndex,
            }}
            className={`absolute rounded-lg transition-shadow ${
              canPointerInteract ? 'pointer-events-auto' : 'pointer-events-none'
            } ${!isEditing && canPointerInteract ? 'cursor-move' : ''} ${boxClass}`}
          >
            {isEditing && showControlsLayer ? (
              <textarea
                ref={textareaRef}
                aria-label="Edit pasted text"
                data-testid={`page-text-editor-${txt.id}`}
                value={txt.content}
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => {
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.max(40, e.target.scrollHeight)}px`;
                  onUpdateText(txt.id, { content: e.target.value }, false);
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
                    e.preventDefault();
                    onUpdateText(txt.id, {}, true);
                    onStopEditText();
                  }
                }}
                onBlur={() => {
                  onUpdateText(txt.id, {}, true);
                  onStopEditText();
                }}
                style={{
                  fontSize: `${txt.fontSize}px`,
                  color: txt.color,
                  lineHeight: 1.45,
                }}
                placeholder="Type or paste text..."
                className="w-full bg-transparent resize-none focus:outline-none whitespace-pre-wrap break-words font-sans"
              />
            ) : (
              <div
                style={{
                  fontSize: `${txt.fontSize}px`,
                  color: txt.color,
                  lineHeight: 1.45,
                }}
                className={`whitespace-pre-wrap break-words select-none font-sans ${
                  !showContentLayer || isEditing ? 'opacity-0 pointer-events-none' : ''
                }`}
              >
                {txt.content || 'Double-click to edit'}
              </div>
            )}

            {isSelected && showControlsLayer && (
              <>
                <div className="absolute inset-0 border border-sky-500 rounded-lg pointer-events-none" />

                {/* Floating Text Action Bar */}
                <div
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`absolute left-0 flex items-center gap-1 px-2 py-1 rounded-xl bg-[#151922] text-zinc-100 border border-white/10 shadow-xl whitespace-nowrap z-50 ${
                    txt.y < 54 ? 'top-full mt-2' : '-top-11'
                  }`}
                  style={{
                    transform: `scale(${1 / Math.max(0.6, Math.min(1.4, zoom))})`,
                    transformOrigin: txt.y < 54 ? 'top left' : 'bottom left',
                  }}
                >
                  <button
                    type="button"
                    aria-label="Edit text content"
                    onClick={() => (isEditing ? onStopEditText() : onStartEditText(txt.id))}
                    className={`px-1.5 py-1 rounded-lg text-[11px] flex items-center gap-1 transition-colors ${
                      isEditing ? 'bg-sky-500 text-slate-950 font-semibold' : 'hover:bg-white/10'
                    }`}
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{isEditing ? 'Done' : 'Edit'}</span>
                  </button>

                  <div className="h-3.5 w-px bg-white/10" />

                  <button
                    type="button"
                    aria-label="Decrease font size"
                    onClick={() =>
                      onUpdateText(txt.id, { fontSize: Math.max(11, txt.fontSize - 2) }, true)
                    }
                    className="p-1 rounded hover:bg-white/10"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-[11px] font-mono tabular-nums px-0.5">{txt.fontSize}</span>
                  <button
                    type="button"
                    aria-label="Increase font size"
                    onClick={() =>
                      onUpdateText(txt.id, { fontSize: Math.min(48, txt.fontSize + 2) }, true)
                    }
                    className="p-1 rounded hover:bg-white/10"
                  >
                    <Plus className="w-3 h-3" />
                  </button>

                  <div className="h-3.5 w-px bg-white/10" />

                  {TEXT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Set text color ${hex}`}
                      onClick={() => onUpdateText(txt.id, { color: hex }, true)}
                      style={{ backgroundColor: hex }}
                      className={`w-3.5 h-3.5 rounded-full border ${
                        txt.color.toLowerCase() === hex
                          ? 'ring-2 ring-sky-400 border-white'
                          : 'border-white/25'
                      }`}
                    />
                  ))}

                  <div className="h-3.5 w-px bg-white/10" />

                  <button
                    type="button"
                    aria-label="Toggle text card background"
                    title="Toggle background card"
                    onClick={() =>
                      onUpdateText(
                        txt.id,
                        { cardStyle: txt.cardStyle === 'tinted' ? 'none' : 'tinted' },
                        true
                      )
                    }
                    className={`p-1 rounded-lg transition-colors ${
                      txt.cardStyle === 'tinted' ? 'bg-sky-500/25 text-sky-400' : 'hover:bg-white/10'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    aria-label="Duplicate text box"
                    onClick={() => onDuplicateText(txt.id)}
                    className="p-1 rounded-lg hover:bg-white/10"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    aria-label="Delete text box"
                    onClick={() => onDeleteText(txt.id)}
                    className="p-1 rounded-lg hover:bg-rose-600/80 text-rose-400 hover:text-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Right-edge Width Resize Handle */}
                {!isEditing && (
                  <div
                    title="Drag to resize text box width"
                    onPointerDown={(e) => startDrag(e, txt, 'resize')}
                    className="absolute top-1/2 -right-2 -translate-y-1/2 w-3 h-7 rounded-full bg-white border-2 border-sky-500 shadow cursor-ew-resize"
                  />
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};
