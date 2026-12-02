import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Crop,
  Lock,
  RotateCw,
  Trash2,
  Unlock,
} from 'lucide-react';
import { ImageCrop, PageImage } from '../types/notebook';

interface ImageLayerProps {
  images: PageImage[];
  selectedImageId: string | null;
  interactive: boolean;
  zoom: number;
  onSelectImage: (id: string | null) => void;
  onUpdateImage: (id: string, patch: Partial<PageImage>, commit?: boolean) => void;
  onDeleteImage: (id: string) => void;
  onDuplicateImage: (id: string) => void;
  onReorderImage: (id: string, dir: 'forward' | 'backward') => void;
}

export const ImageLayer: React.FC<ImageLayerProps> = ({
  images,
  selectedImageId,
  interactive,
  zoom,
  onSelectImage,
  onUpdateImage,
  onDeleteImage,
  onDuplicateImage,
  onReorderImage,
}) => {
  const [croppingId, setCroppingId] = useState<string | null>(null);
  const dragRef = useRef<{
    type: 'move' | 'resize' | 'rotate' | 'crop';
    handle?: string;
    img: PageImage;
    startX: number;
    startY: number;
  } | null>(null);

  const sorted = [...images].sort((a, b) => a.zIndex - b.zIndex);

  const startTransform = (
    e: React.PointerEvent,
    img: PageImage,
    type: 'move' | 'resize' | 'rotate' | 'crop',
    handle?: string
  ) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onSelectImage(img.id);
    dragRef.current = {
      type,
      handle,
      img: { ...img, crop: img.crop ? { ...img.crop } : { x: 0, y: 0, w: 1, h: 1 } },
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
    const orig = state.img;

    if (state.type === 'move') {
      onUpdateImage(orig.id, { x: orig.x + dx, y: orig.y + dy }, false);
      return;
    }

    if (state.type === 'rotate') {
      const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const angle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90;
      onUpdateImage(orig.id, { rotation: Math.round(angle) }, false);
      return;
    }

    if (state.type === 'resize') {
      const h = state.handle || 'se';
      let nextX = orig.x;
      let nextY = orig.y;
      let nextW = orig.width;
      let nextH = orig.height;

      if (h.includes('e')) nextW = Math.max(36, orig.width + dx);
      if (h.includes('s')) nextH = Math.max(36, orig.height + dy);
      if (h.includes('w')) {
        const w = Math.max(36, orig.width - dx);
        nextX = orig.x + (orig.width - w);
        nextW = w;
      }
      if (h.includes('n')) {
        const height = Math.max(36, orig.height - dy);
        nextY = orig.y + (orig.height - height);
        nextH = height;
      }

      if (orig.aspectLocked && !e.shiftKey) {
        const ratio = orig.width / Math.max(1, orig.height);
        if (Math.abs(dx) >= Math.abs(dy)) {
          nextH = Math.max(36, nextW / ratio);
          if (h.includes('n')) nextY = orig.y + (orig.height - nextH);
        } else {
          nextW = Math.max(36, nextH * ratio);
          if (h.includes('w')) nextX = orig.x + (orig.width - nextW);
        }
      }

      onUpdateImage(orig.id, { x: nextX, y: nextY, width: nextW, height: nextH }, false);
      return;
    }

    if (state.type === 'crop') {
      const prevCrop: ImageCrop = orig.crop ?? { x: 0, y: 0, w: 1, h: 1 };
      let { x, y, w, h } = prevCrop;
      const relDx = (dx / Math.max(1, orig.width)) * prevCrop.w;
      const relDy = (dy / Math.max(1, orig.height)) * prevCrop.h;
      const handle = state.handle || 'e';

      if (handle === 'w') {
        const nx = Math.max(0, Math.min(x + w - 0.12, x + relDx));
        w = w - (nx - x);
        x = nx;
      } else if (handle === 'e') {
        w = Math.max(0.12, Math.min(1 - x, w + relDx));
      } else if (handle === 'n') {
        const ny = Math.max(0, Math.min(y + h - 0.12, y + relDy));
        h = h - (ny - y);
        y = ny;
      } else if (handle === 's') {
        h = Math.max(0.12, Math.min(1 - y, h + relDy));
      }

      onUpdateImage(orig.id, { crop: { x, y, w, h } }, false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    const id = dragRef.current.img.id;
    dragRef.current = null;
    // Commit current position to undo history
    onUpdateImage(id, {}, true);
  };

  return (
    <div className="absolute inset-0 pointer-events-none">
      {sorted.map((img) => {
        const isSelected = interactive && selectedImageId === img.id;
        const isCropping = isSelected && croppingId === img.id;
        const crop = img.crop ?? { x: 0, y: 0, w: 1, h: 1 };

        return (
          <div
            key={img.id}
            data-testid={`page-image-${img.id}`}
            onPointerDown={(e) => {
              if (!interactive) return;
              startTransform(e, img, 'move');
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            style={{
              left: `${img.x}px`,
              top: `${img.y}px`,
              width: `${img.width}px`,
              height: `${img.height}px`,
              transform: `rotate(${img.rotation}deg)`,
              zIndex: img.zIndex,
            }}
            className={`absolute ${
              interactive ? 'pointer-events-auto cursor-move' : 'pointer-events-none'
            }`}
          >
            {/* Cropped inner viewport */}
            <div className="w-full h-full overflow-hidden relative rounded-[2px]">
              <img
                src={img.dataUrl}
                alt="Inserted page attachment"
                draggable={false}
                className="max-w-none select-none pointer-events-none"
                style={{
                  width: `${(1 / crop.w) * 100}%`,
                  height: `${(1 / crop.h) * 100}%`,
                  marginLeft: `${-(crop.x / crop.w) * 100}%`,
                  marginTop: `${-(crop.y / crop.h) * 100}%`,
                }}
              />
            </div>

            {isSelected && (
              <>
                <div className="absolute inset-0 border-2 border-sky-500 rounded-[2px] pointer-events-none shadow-[0_0_0_1px_rgba(255,255,255,0.4)]" />

                {/* Floating action toolbar above image */}
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute -top-11 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-900/95 text-slate-100 border border-slate-700/80 shadow-xl backdrop-blur-md whitespace-nowrap z-50"
                  style={{ transform: `translateX(-50%) scale(${1 / Math.max(0.6, Math.min(1.5, zoom))})` }}
                >
                  <button
                    type="button"
                    aria-label="Toggle crop mode"
                    onClick={() => setCroppingId(isCropping ? null : img.id)}
                    className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors ${
                      isCropping ? 'bg-sky-500 text-white' : 'hover:bg-slate-800'
                    }`}
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>{isCropping ? 'Done' : 'Crop'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={img.aspectLocked ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                    onClick={() => onUpdateImage(img.id, { aspectLocked: !img.aspectLocked }, true)}
                    className="p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                    title={img.aspectLocked ? 'Aspect ratio locked' : 'Aspect ratio unlocked'}
                  >
                    {img.aspectLocked ? <Lock className="w-3.5 h-3.5 text-sky-400" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Send backward"
                    onClick={() => onReorderImage(img.id, 'backward')}
                    className="p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                    title="Send Backward"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Bring forward"
                    onClick={() => onReorderImage(img.id, 'forward')}
                    className="p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                    title="Bring Forward"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Duplicate image"
                    onClick={() => onDuplicateImage(img.id)}
                    className="p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                    title="Duplicate"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete image"
                    onClick={() => onDeleteImage(img.id)}
                    className="p-1.5 rounded-lg hover:bg-rose-600/80 text-rose-400 hover:text-white transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Rotation Handle */}
                {!isCropping && (
                  <div
                    onPointerDown={(e) => startTransform(e, img, 'rotate')}
                    title="Drag to rotate"
                    className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white border-2 border-sky-500 shadow flex items-center justify-center cursor-grab active:cursor-grabbing"
                  >
                    <RotateCw className="w-3 h-3 text-slate-800" />
                  </div>
                )}

                {/* Corner Resize Handles or Edge Crop Handles */}
                {!isCropping
                  ? (['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                      const pos =
                        corner === 'nw'
                          ? '-top-2 -left-2 cursor-nwse-resize'
                          : corner === 'ne'
                            ? '-top-2 -right-2 cursor-nesw-resize'
                            : corner === 'sw'
                              ? '-bottom-2 -left-2 cursor-nesw-resize'
                              : '-bottom-2 -right-2 cursor-nwse-resize';
                      return (
                        <div
                          key={corner}
                          onPointerDown={(e) => startTransform(e, img, 'resize', corner)}
                          className={`absolute w-4 h-4 rounded-full bg-white border-2 border-sky-500 shadow ${pos}`}
                        />
                      );
                    })
                  : (['n', 's', 'e', 'w'] as const).map((edge) => {
                      const pos =
                        edge === 'n'
                          ? '-top-1.5 left-1/2 -translate-x-1/2 w-8 h-3 cursor-ns-resize'
                          : edge === 's'
                            ? '-bottom-1.5 left-1/2 -translate-x-1/2 w-8 h-3 cursor-ns-resize'
                            : edge === 'w'
                              ? 'top-1/2 -left-1.5 -translate-y-1/2 w-3 h-8 cursor-ew-resize'
                              : 'top-1/2 -right-1.5 -translate-y-1/2 w-3 h-8 cursor-ew-resize';
                      return (
                        <div
                          key={edge}
                          onPointerDown={(e) => startTransform(e, img, 'crop', edge)}
                          className={`absolute rounded-full bg-amber-400 border border-slate-900 shadow ${pos}`}
                        />
                      );
                    })}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};
