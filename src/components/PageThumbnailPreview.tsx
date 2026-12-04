import React, { useEffect, useState } from 'react';
import { NotePage } from '../types/notebook';
import { getPagePalette } from '../utils/pageColor';
import {
  getCachedPageThumbnail,
  subscribeThumbnailSnapshot,
} from '../utils/thumbnailCache';
import { PageBackground } from './PageBackground';

interface PageThumbnailPreviewProps {
  page: NotePage;
  widthPx: number;
  heightPx: number;
  isVisible: boolean;
  idPrefix: string;
}

export const PageThumbnailPreview: React.FC<PageThumbnailPreviewProps> = React.memo(
  ({ page, widthPx, heightPx, isVisible, idPrefix }) => {
    const palette = getPagePalette(page.theme, page.customBgColor);
    const [snapshotUrl, setSnapshotUrl] = useState<string | null>(() =>
      getCachedPageThumbnail(page)
    );

    useEffect(() => {
      return subscribeThumbnailSnapshot(page, isVisible, (url) => {
        setSnapshotUrl(url);
      });
    }, [page, isVisible]);

    const scaleRatio = widthPx / Math.max(1, page.width);

    return (
      <div
        className="relative overflow-hidden select-none"
        style={{
          width: `${widthPx}px`,
          height: `${heightPx}px`,
          backgroundColor: palette.bg,
        }}
      >
        {isVisible && (
          <>
            <PageBackground
              page={page}
              zoom={scaleRatio}
              isThumbnail
              isNearViewport={isVisible}
              idPrefix={idPrefix}
            />
            {page.images.map((img) => (
              <img
                key={img.id}
                src={img.dataUrl}
                alt=""
                draggable={false}
                className="absolute pointer-events-none object-cover"
                style={{
                  left: `${(img.x / page.width) * 100}%`,
                  top: `${(img.y / page.height) * 100}%`,
                  width: `${(img.width / page.width) * 100}%`,
                  height: `${(img.height / page.height) * 100}%`,
                  transform: `rotate(${img.rotation}deg)`,
                }}
              />
            ))}
            {(page.texts ?? []).map((txt) => (
              <div
                key={txt.id}
                className="absolute pointer-events-none overflow-hidden whitespace-pre-wrap leading-tight"
                style={{
                  left: `${(txt.x / page.width) * 100}%`,
                  top: `${(txt.y / page.height) * 100}%`,
                  width: `${(txt.width / page.width) * 100}%`,
                  color: txt.color,
                  fontSize: `${Math.max(3, txt.fontSize * scaleRatio * 0.9)}px`,
                }}
              >
                {txt.content}
              </div>
            ))}
          </>
        )}

        {snapshotUrl && (
          <img
            src={snapshotUrl}
            alt=""
            draggable={false}
            data-testid={`thumbnail-snapshot-${page.id}`}
            className="absolute inset-0 w-full h-full pointer-events-none object-contain transition-opacity duration-150 opacity-100"
          />
        )}
      </div>
    );
  }
);
