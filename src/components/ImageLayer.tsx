import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Crop,
  Lock,
  Ratio,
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
  layerMode?: 'all' | 'content' | 'controls';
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
  layerMode = 'all',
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

  useEffect(() => {
    if (!croppingId) return;
    const target = images.find((i) => i.id === croppingId);
    if (!target || target.locked || selectedImageId !== croppingId) {
      setCroppingId(null);
    }
  }, [images, croppingId, selectedImageId]);

  const startTransform = (
    e: React.PointerEvent,
    img: PageImage,
    type: 'move' | 'resize' | 'rotate' | 'crop',
    handle?: string
  ) => {
    e.stopPropagation();
    e.preventDefault();
    onSelectImage(img.id);
    if (img.locked) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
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

  const showContent = layerMode === 'all' || layerMode === 'content';
  const showControls = layerMode === 'all' || layerMode === 'controls';

  return (
    <div className="absolute inset-0 pointer-events-none">
      {sorted.map((img) => {
        const isSelected = interactive && selectedImageId === img.id;
        if (!showContent && !isSelected) return null;
        const isLocked = Boolean(img.locked);
        const isCropping = isSelected && !isLocked && croppingId === img.id;
        const crop = img.crop ?? { x: 0, y: 0, w: 1, h: 1 };
        const showToolbarBelow = img.y < 58;

        return (
          <div
            key={img.id}
            data-testid={showContent ? `page-image-${img.id}` : `page-image-controls-${img.id}`}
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
              interactive && (showContent || isSelected)
                ? isLocked
                  ? 'pointer-events-auto cursor-default'
                  : 'pointer-events-auto cursor-move'
                : 'pointer-events-none'
            }`}
          >
            {/* Cropped inner viewport */}
            {showContent && (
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
            )}

            {showControls && isSelected && (
              <>
                <div
                  className={`absolute inset-0 rounded-[2px] pointer-events-none ${
                    isLocked
                      ? 'border-2 border-dashed border-amber-400/90 bg-amber-400/[0.03]'
                      : 'border-2 border-sky-500 shadow-[0_0_0_1px_rgba(255,255,255,0.4)]'
                  }`}
                />

                {isLocked && (
                  <div
                    className={`absolute ${
                      showToolbarBelow ? '-top-7' : '-bottom-7'
                    } left-0 flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-950/90 text-amber-300 border border-amber-400/40 font-mono text-[10px] font-medium whitespace-nowrap pointer-events-none shadow`}
                  >
                    <Lock className="w-2.5 h-2.5" />
                    <span>Locked</span>
                  </div>
                )}

                {/* Floating action toolbar above (or below if near top) */}
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`absolute ${
                    showToolbarBelow ? '-bottom-12' : '-top-11'
                  } left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-900/95 text-slate-100 border border-slate-700/80 shadow-xl backdrop-blur-md whitespace-nowrap z-50`}
                  style={{ transform: `translateX(-50%) scale(${1 / Math.max(0.6, Math.min(1.5, zoom))})` }}
                >
                  <button
                    type="button"
                    aria-label="Toggle crop mode"
                    disabled={isLocked}
                    onClick={() => setCroppingId(isCropping ? null : img.id)}
                    className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                      isCropping ? 'bg-sky-500 text-white' : 'hover:bg-slate-800'
                    }`}
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>{isCropping ? 'Done' : 'Crop'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="image-lock-btn"
                    aria-label={isLocked ? 'Unlock image' : 'Lock image'}
                    title={isLocked ? 'Unlock image (allow move, resize, crop, delete)' : 'Lock image (prevent move, resize, crop, delete)'}
                    onClick={() => onUpdateImage(img.id, { locked: !isLocked }, true)}
                    className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors ${
                      isLocked
                        ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50'
                        : 'hover:bg-slate-800'
                    }`}
                  >
                    {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>{isLocked ? 'Unlock' : 'Lock'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={img.aspectLocked ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                    disabled={isLocked}
                    onClick={() => onUpdateImage(img.id, { aspectLocked: !img.aspectLocked }, true)}
                    className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    title={img.aspectLocked ? 'Proportions locked' : 'Proportions unlocked'}
                  >
                    <Ratio className={`w-3.5 h-3.5 ${img.aspectLocked ? 'text-sky-400' : 'text-slate-400'}`} />
                  </button>
                  <button
                    type="button"
                    aria-label="Send backward"
                    disabled={isLocked}
                    onClick={() => onReorderImage(img.id, 'backward')}
                    className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    title="Send Backward"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Bring forward"
                    disabled={isLocked}
                    onClick={() => onReorderImage(img.id, 'forward')}
                    className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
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
                    data-testid="image-delete-btn"
                    aria-label="Delete image"
                    disabled={isLocked}
                    onClick={() => onDeleteImage(img.id)}
                    className="p-1.5 rounded-lg hover:bg-rose-600/80 text-rose-400 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    title={isLocked ? 'Unlock image to delete' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Rotation Handle */}
                {!isLocked && !isCropping && (
                  <div
                    onPointerDown={(e) => startTransform(e, img, 'rotate')}
                    title="Drag to rotate"
                    className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white border-2 border-sky-500 shadow flex items-center justify-center cursor-grab active:cursor-grabbing"
                  >
                    <RotateCw className="w-3 h-3 text-slate-800" />
                  </div>
                )}

                {/* Corner Resize Handles or Edge Crop Handles */}
                {!isLocked && (!isCropping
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
                    }))}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};
