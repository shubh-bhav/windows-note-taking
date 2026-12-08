import React, { useEffect, useRef } from 'react';
import { NotePage } from '../types/notebook';
import { getPagePalette } from '../utils/pageColor';
import { getCornellLayout } from '../utils/pageSizes';
import { computePdfRenderDensity } from '../utils/pdfCache';
import { cancelPdfCanvasRender, renderPdfPageToCanvas } from '../utils/pdfService';

export { getPagePalette };

interface PageBackgroundProps {
  page: NotePage;
  zoom: number;
  isThumbnail?: boolean;
  isNearViewport?: boolean;
  idPrefix?: string;
}

export const PageBackground: React.FC<PageBackgroundProps> = React.memo(
  ({ page, zoom, isThumbnail = false, isNearViewport = true, idPrefix = 'main' }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const palette = getPagePalette(page.theme, page.customBgColor);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!page.pdfRef || !canvas) return;
      if (!isNearViewport) {
        cancelPdfCanvasRender(canvas, true);
        return;
      }

      let disposed = false;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const density = computePdfRenderDensity(
        page.width,
        page.height,
        zoom,
        dpr,
        isThumbnail
      );

      renderPdfPageToCanvas(
        page.pdfRef.pdfAssetId,
        page.pdfRef.pageIndex,
        canvas,
        page.width,
        density,
        page.height
      ).catch(() => {
        // Ignore transient cancellation or missing asset errors gracefully
      });

      return () => {
        if (!disposed) {
          disposed = true;
          cancelPdfCanvasRender(canvas, false);
        }
      };
    }, [page.pdfRef, page.width, page.height, zoom, isThumbnail, isNearViewport]);

    if (page.pdfRef) {
      return (
        <div
          className="absolute inset-0 pointer-events-none select-none overflow-hidden"
          style={{ backgroundColor: '#ffffff' }}
        >
          <canvas
            ref={canvasRef}
            className="w-full h-full"
            style={{ display: isNearViewport ? 'block' : 'none' }}
            aria-label={`PDF page ${page.pdfRef.pageIndex + 1}`}
          />
        </div>
      );
    }

    const colorSlug = (page.customBgColor ?? '').replace(/[^a-zA-Z0-9]/g, '');
    const patternId = `tpl-${idPrefix}-${page.template}-${page.theme}-${colorSlug}-${page.id}`;

    return (
      <div
        className="absolute inset-0 pointer-events-none select-none overflow-hidden"
        style={{ backgroundColor: palette.bg }}
      >
        {page.template !== 'blank' && (
          <svg
            viewBox={`0 0 ${page.width} ${page.height}`}
            className="w-full h-full block"
            preserveAspectRatio="none"
          >
            <defs>
              {page.template === 'ruled' && (
                <pattern id={patternId} width={page.width} height={32} patternUnits="userSpaceOnUse">
                  <line x1={0} y1={31.5} x2={page.width} y2={31.5} stroke={palette.line} strokeWidth={1} />
                </pattern>
              )}
              {page.template === 'grid' && (
                <pattern id={patternId} width={28} height={28} patternUnits="userSpaceOnUse">
                  <path
                    d="M 28 0 L 0 0 0 28"
                    fill="none"
                    stroke={palette.line}
                    strokeWidth={0.9}
                  />
                </pattern>
              )}
              {page.template === 'dotted' && (
                <pattern id={patternId} width={26} height={26} patternUnits="userSpaceOnUse">
                  <circle cx={13} cy={13} r={1.25} fill={palette.dot} />
                </pattern>
              )}
            </defs>

            {page.template === 'ruled' && (
              <>
                <rect x={0} y={84} width={page.width} height={page.height - 108} fill={`url(#${patternId})`} />
                <line x1={76} y1={0} x2={76} y2={page.height} stroke={palette.margin} strokeWidth={1.2} />
              </>
            )}

            {(page.template === 'grid' || page.template === 'dotted') && (
              <rect x={0} y={0} width={page.width} height={page.height} fill={`url(#${patternId})`} />
            )}

            {page.template === 'cornell' &&
              (() => {
                const { headerY, cueX, summaryY, lineStep } = getCornellLayout(page.width, page.height);
                const lineCount = Math.max(0, Math.floor((summaryY - (headerY + lineStep)) / lineStep));
                return (
                  <>
                    {Array.from({ length: lineCount }, (_, i) => {
                      const y = headerY + lineStep + i * lineStep;
                      return (
                        <line
                          key={i}
                          x1={cueX}
                          y1={y}
                          x2={page.width}
                          y2={y}
                          stroke={palette.line}
                          strokeWidth={0.9}
                        />
                      );
                    })}
                    <line x1={0} y1={headerY} x2={page.width} y2={headerY} stroke={palette.margin} strokeWidth={1.4} />
                    <line x1={cueX} y1={headerY} x2={cueX} y2={summaryY} stroke={palette.margin} strokeWidth={1.4} />
                    <line
                      x1={0}
                      y1={summaryY}
                      x2={page.width}
                      y2={summaryY}
                      stroke={palette.margin}
                      strokeWidth={1.4}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={24}
                          y={headerY + 24}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          CUES & QUESTIONS
                        </text>
                        <text
                          x={cueX + 22}
                          y={headerY + 24}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          NOTES
                        </text>
                        <text
                          x={24}
                          y={summaryY + 24}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          SUMMARY
                        </text>
                      </>
                    )}
                  </>
                );
              })()}
          </svg>
        )}
      </div>
    );
  }
);
