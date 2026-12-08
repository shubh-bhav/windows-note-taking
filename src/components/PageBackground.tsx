import React, { useEffect, useRef } from 'react';
import { NotePage } from '../types/notebook';
import { getPagePalette } from '../utils/pageColor';
import { getCornellLayout } from '../utils/pageSizes';
import {
  getEngineeringLayout,
  getPlannerLayout,
  getStudyLayout,
  resolvePageMarginPx,
  resolvePageSpacingPx,
} from '../utils/pageTemplates';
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

    const spacingPx = resolvePageSpacingPx(page);
    const marginLeftPx = resolvePageMarginPx(page);
    const colorSlug = (page.customBgColor ?? '').replace(/[^a-zA-Z0-9]/g, '');
    const patternId = `tpl-${idPrefix}-${page.template}-${page.theme}-${colorSlug}-${spacingPx}-${marginLeftPx}-${page.id}`;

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
                <pattern
                  id={patternId}
                  width={page.width}
                  height={spacingPx}
                  patternUnits="userSpaceOnUse"
                >
                  <line
                    x1={0}
                    y1={spacingPx - 0.5}
                    x2={page.width}
                    y2={spacingPx - 0.5}
                    stroke={palette.line}
                    strokeWidth={1}
                  />
                </pattern>
              )}
              {page.template === 'grid' && (
                <pattern
                  id={patternId}
                  width={spacingPx}
                  height={spacingPx}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M ${spacingPx} 0 L 0 0 0 ${spacingPx}`}
                    fill="none"
                    stroke={palette.line}
                    strokeWidth={0.9}
                  />
                </pattern>
              )}
              {page.template === 'dotted' && (
                <pattern
                  id={patternId}
                  width={spacingPx}
                  height={spacingPx}
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx={spacingPx / 2} cy={spacingPx / 2} r={1.25} fill={palette.dot} />
                </pattern>
              )}
              {page.template === 'engineering' &&
                (() => {
                  const eng = getEngineeringLayout(page.width, page.height, spacingPx);
                  return (
                    <pattern
                      id={patternId}
                      width={eng.majorStep}
                      height={eng.majorStep}
                      patternUnits="userSpaceOnUse"
                    >
                      {Array.from({ length: 4 }, (_, idx) => {
                        const offset = (idx + 1) * eng.minorStep;
                        return (
                          <g key={idx}>
                            <line
                              x1={offset}
                              y1={0}
                              x2={offset}
                              y2={eng.majorStep}
                              stroke={palette.line}
                              strokeOpacity={0.55}
                              strokeWidth={0.6}
                            />
                            <line
                              x1={0}
                              y1={offset}
                              x2={eng.majorStep}
                              y2={offset}
                              stroke={palette.line}
                              strokeOpacity={0.55}
                              strokeWidth={0.6}
                            />
                          </g>
                        );
                      })}
                      <path
                        d={`M ${eng.majorStep} 0 L 0 0 0 ${eng.majorStep}`}
                        fill="none"
                        stroke={palette.line}
                        strokeWidth={1.15}
                      />
                    </pattern>
                  );
                })()}
            </defs>

            {page.template === 'ruled' && (
              <>
                <rect x={0} y={84} width={page.width} height={Math.max(0, page.height - 108)} fill={`url(#${patternId})`} />
                {marginLeftPx > 0 && marginLeftPx < page.width - 24 && (
                  <line
                    x1={marginLeftPx}
                    y1={0}
                    x2={marginLeftPx}
                    y2={page.height}
                    stroke={palette.margin}
                    strokeWidth={1.2}
                  />
                )}
              </>
            )}

            {page.template === 'grid' && (
              <>
                <rect x={0} y={0} width={page.width} height={page.height} fill={`url(#${patternId})`} />
                {marginLeftPx > 0 && marginLeftPx < page.width - 24 && (
                  <line
                    x1={marginLeftPx}
                    y1={0}
                    x2={marginLeftPx}
                    y2={page.height}
                    stroke={palette.margin}
                    strokeWidth={1.1}
                  />
                )}
              </>
            )}

            {page.template === 'dotted' && (
              <rect x={0} y={0} width={page.width} height={page.height} fill={`url(#${patternId})`} />
            )}

            {page.template === 'engineering' &&
              (() => {
                const eng = getEngineeringLayout(page.width, page.height, spacingPx);
                const innerW = Math.max(0, page.width - eng.frameInset * 2);
                const innerH = Math.max(0, page.height - eng.headerY - eng.frameInset);
                return (
                  <>
                    <rect
                      x={eng.frameInset}
                      y={eng.headerY}
                      width={innerW}
                      height={innerH}
                      fill={`url(#${patternId})`}
                    />
                    <rect
                      x={eng.frameInset}
                      y={eng.frameInset}
                      width={innerW}
                      height={Math.max(0, page.height - eng.frameInset * 2)}
                      fill="none"
                      stroke={palette.margin}
                      strokeWidth={1.3}
                    />
                    <line
                      x1={eng.frameInset}
                      y1={eng.headerY}
                      x2={page.width - eng.frameInset}
                      y2={eng.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.3}
                    />
                    <line
                      x1={page.width - eng.frameInset - Math.min(200, Math.round(innerW * 0.28))}
                      y1={eng.frameInset}
                      x2={page.width - eng.frameInset - Math.min(200, Math.round(innerW * 0.28))}
                      y2={eng.headerY}
                      stroke={palette.line}
                      strokeWidth={1}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={eng.frameInset + 12}
                          y={eng.headerY - 12}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.08em"
                        >
                          ENGINEERING / TITLE
                        </text>
                        <text
                          x={page.width - eng.frameInset - Math.min(188, Math.round(innerW * 0.28) - 12)}
                          y={eng.headerY - 12}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.08em"
                        >
                          DATE / SCALE
                        </text>
                      </>
                    )}
                  </>
                );
              })()}

            {page.template === 'planner' &&
              (() => {
                const plan = getPlannerLayout(page.width, page.height, spacingPx);
                const leftW = Math.max(0, plan.splitX - plan.pad - 12);
                const rightX = plan.splitX + 14;
                const rightW = Math.max(0, page.width - rightX - plan.pad);
                const maxScheduleRows = Math.min(
                  plan.scheduleHours.length,
                  Math.max(4, Math.floor((page.height - plan.pad - (plan.headerY + 34)) / plan.lineStep))
                );
                const priorityRows = 3;
                const priorityGap = Math.max(
                  plan.lineStep,
                  Math.floor((plan.prioritiesBottomY - (plan.headerY + 34)) / priorityRows)
                );
                const notesStartY = plan.prioritiesBottomY + 42;
                const notesRows = Math.max(
                  0,
                  Math.floor((page.height - plan.pad - notesStartY) / plan.lineStep)
                );
                return (
                  <>
                    <line
                      x1={plan.pad}
                      y1={plan.headerY}
                      x2={page.width - plan.pad}
                      y2={plan.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.4}
                    />
                    <line
                      x1={plan.splitX}
                      y1={plan.headerY + 8}
                      x2={plan.splitX}
                      y2={page.height - plan.pad}
                      stroke={palette.line}
                      strokeWidth={1.1}
                    />
                    <line
                      x1={rightX}
                      y1={plan.prioritiesBottomY}
                      x2={page.width - plan.pad}
                      y2={plan.prioritiesBottomY}
                      stroke={palette.margin}
                      strokeWidth={1.2}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={plan.pad}
                          y={plan.headerY - 14}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={700}
                          letterSpacing="0.09em"
                        >
                          DAILY PLANNER
                        </text>
                        <text
                          x={rightX}
                          y={plan.headerY - 14}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.08em"
                        >
                          DATE / FOCUS
                        </text>
                        <text
                          x={plan.pad}
                          y={plan.headerY + 22}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          SCHEDULE
                        </text>
                        <text
                          x={rightX}
                          y={plan.headerY + 22}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          TOP 3 PRIORITIES
                        </text>
                        <text
                          x={rightX}
                          y={plan.prioritiesBottomY + 22}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          NOTES &amp; ACTION ITEMS
                        </text>
                      </>
                    )}
                    {Array.from({ length: maxScheduleRows }, (_, i) => {
                      const y = plan.headerY + 38 + i * plan.lineStep;
                      return (
                        <g key={`sched-${i}`}>
                          <line
                            x1={plan.pad}
                            y1={y}
                            x2={plan.pad + leftW}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.9}
                          />
                          {!isThumbnail && (
                            <text
                              x={plan.pad + 2}
                              y={y - 6}
                              fill={palette.text}
                              fontSize={9.5}
                              fontWeight={500}
                            >
                              {plan.scheduleHours[i]}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    {Array.from({ length: priorityRows }, (_, i) => {
                      const y = plan.headerY + 42 + i * priorityGap;
                      return (
                        <g key={`prio-${i}`}>
                          <rect
                            x={rightX}
                            y={y - 13}
                            width={11}
                            height={11}
                            rx={2}
                            fill="none"
                            stroke={palette.margin}
                            strokeWidth={1}
                          />
                          <line
                            x1={rightX + 18}
                            y1={y}
                            x2={rightX + rightW}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.9}
                          />
                        </g>
                      );
                    })}
                    {Array.from({ length: notesRows }, (_, i) => {
                      const y = notesStartY + i * plan.lineStep;
                      return (
                        <line
                          key={`note-${i}`}
                          x1={rightX}
                          y1={y}
                          x2={rightX + rightW}
                          y2={y}
                          stroke={palette.line}
                          strokeWidth={0.9}
                        />
                      );
                    })}
                  </>
                );
              })()}

            {page.template === 'study' &&
              (() => {
                const study = getStudyLayout(page.width, page.height, spacingPx);
                const lineCount = Math.max(
                  0,
                  Math.floor((study.summaryY - (study.headerY + study.lineStep)) / study.lineStep)
                );
                return (
                  <>
                    {Array.from({ length: lineCount }, (_, i) => {
                      const y = study.headerY + study.lineStep + i * study.lineStep;
                      return (
                        <g key={`study-${i}`}>
                          <line
                            x1={24}
                            y1={y}
                            x2={study.cueX - 12}
                            y2={y}
                            stroke={palette.line}
                            strokeOpacity={0.65}
                            strokeWidth={0.8}
                          />
                          <line
                            x1={study.cueX + 12}
                            y1={y}
                            x2={page.width - 24}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.9}
                          />
                        </g>
                      );
                    })}
                    <line
                      x1={0}
                      y1={study.headerY}
                      x2={page.width}
                      y2={study.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.35}
                    />
                    <line
                      x1={study.cueX}
                      y1={study.headerY}
                      x2={study.cueX}
                      y2={study.summaryY}
                      stroke={palette.margin}
                      strokeWidth={1.35}
                    />
                    <line
                      x1={0}
                      y1={study.summaryY}
                      x2={page.width}
                      y2={study.summaryY}
                      stroke={palette.margin}
                      strokeWidth={1.35}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={24}
                          y={study.headerY - 14}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          ACTIVE RECALL SHEET
                        </text>
                        <text
                          x={24}
                          y={study.headerY + 22}
                          fill={palette.text}
                          fontSize={10.5}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          PROMPT / QUESTION
                        </text>
                        <text
                          x={study.cueX + 18}
                          y={study.headerY + 22}
                          fill={palette.text}
                          fontSize={10.5}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          RECALL ANSWER &amp; PROOF
                        </text>
                        <text
                          x={24}
                          y={study.summaryY + 22}
                          fill={palette.text}
                          fontSize={10.5}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          KEY FORMULA / SELF-TEST SCORE
                        </text>
                      </>
                    )}
                  </>
                );
              })()}

            {page.template === 'cornell' &&
              (() => {
                const { headerY, cueX, summaryY } = getCornellLayout(page.width, page.height);
                const lineCount = Math.max(0, Math.floor((summaryY - (headerY + spacingPx)) / spacingPx));
                return (
                  <>
                    {Array.from({ length: lineCount }, (_, i) => {
                      const y = headerY + spacingPx + i * spacingPx;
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
                          CUES &amp; QUESTIONS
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
