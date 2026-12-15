import React, { useEffect, useRef } from 'react';
import { NotePage } from '../types/notebook';
import { getPagePalette } from '../utils/pageColor';
import { getCornellLayout } from '../utils/pageSizes';
import {
  getDiaryLayout,
  getEngineeringLayout,
  getHabitLayout,
  getJournalLayout,
  getJournalPlannerLayout,
  getMeetingLayout,
  getMindfulnessLayout,
  getPlannerLayout,
  getStudyLayout,
  getWeeklyLayout,
  resolvePageMarginPx,
  resolvePageSpacingPx,
} from '../utils/pageTemplates';
import { formatDisplayDateLabel } from '../utils/journalVault';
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
              {(page.template === 'dotted' || page.template === 'mindfulness') && (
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

            {page.template === 'weekly' &&
              (() => {
                const wk = getWeeklyLayout(page.width, page.height, spacingPx);
                return (
                  <>
                    <line
                      x1={wk.pad}
                      y1={wk.headerY}
                      x2={page.width - wk.pad}
                      y2={wk.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.4}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={wk.pad}
                          y={wk.headerY - 14}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={700}
                          letterSpacing="0.09em"
                        >
                          WEEKLY PLANNER
                        </text>
                        <text
                          x={page.width - wk.pad - 170}
                          y={wk.headerY - 14}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          WEEK OF
                        </text>
                      </>
                    )}
                    {wk.cells.map((cell, idx) => {
                      const lineStartY = cell.y + 30;
                      const lineCount = Math.max(
                        1,
                        Math.floor((cell.y + cell.h - 10 - lineStartY) / wk.lineStep)
                      );
                      return (
                        <g key={`wk-${idx}`}>
                          <rect
                            x={cell.x}
                            y={cell.y}
                            width={cell.w}
                            height={cell.h}
                            rx={6}
                            fill="none"
                            stroke={idx === 7 ? palette.margin : palette.line}
                            strokeWidth={idx === 7 ? 1.2 : 1}
                          />
                          <line
                            x1={cell.x}
                            y1={cell.y + 24}
                            x2={cell.x + cell.w}
                            y2={cell.y + 24}
                            stroke={palette.line}
                            strokeWidth={0.85}
                          />
                          {!isThumbnail && (
                            <text
                              x={cell.x + 10}
                              y={cell.y + 16}
                              fill={palette.text}
                              fontSize={9.5}
                              fontWeight={700}
                              letterSpacing="0.08em"
                            >
                              {cell.label}
                            </text>
                          )}
                          {Array.from({ length: lineCount }, (_, li) => {
                            const ly = lineStartY + (li + 1) * wk.lineStep * 0.88;
                            if (ly >= cell.y + cell.h - 6) return null;
                            return (
                              <line
                                key={`wk-l-${idx}-${li}`}
                                x1={cell.x + 10}
                                y1={ly}
                                x2={cell.x + cell.w - 10}
                                y2={ly}
                                stroke={palette.line}
                                strokeOpacity={0.75}
                                strokeWidth={0.75}
                              />
                            );
                          })}
                        </g>
                      );
                    })}
                  </>
                );
              })()}

            {page.template === 'journal' &&
              (() => {
                const jrn = getJournalLayout(page.width, page.height, spacingPx);
                const innerW = page.width - jrn.pad * 2;
                const cardGap = 14;
                const leftCardW = (innerW - cardGap) * 0.5;
                const rightCardX = jrn.pad + leftCardW + cardGap;
                const promptTop = jrn.headerY + 14;
                const promptH = Math.max(80, jrn.promptBottomY - promptTop);
                const promptLineCount = Math.max(2, Math.floor((promptH - 32) / jrn.lineStep));
                const reflStart = jrn.reflectionTopY + 34;
                const reflCount = Math.max(
                  2,
                  Math.floor((jrn.reflectionBottomY - reflStart - 8) / jrn.lineStep)
                );
                const eveStart = jrn.eveningTopY + 34;
                const eveCount = Math.max(
                  1,
                  Math.floor((page.height - jrn.pad - eveStart - 6) / jrn.lineStep)
                );
                return (
                  <>
                    <line
                      x1={jrn.pad}
                      y1={jrn.headerY}
                      x2={page.width - jrn.pad}
                      y2={jrn.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.35}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={jrn.pad}
                          y={jrn.headerY - 14}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={700}
                          letterSpacing="0.09em"
                        >
                          DAILY JOURNAL
                        </text>
                        <text
                          x={jrn.splitX - 30}
                          y={jrn.headerY - 14}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          {page.entryDate ? formatDisplayDateLabel(page.entryDate).toUpperCase() : 'DATE'}
                        </text>
                        <text
                          x={page.width - jrn.pad - 122}
                          y={jrn.headerY - 14}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          MOOD
                        </text>
                      </>
                    )}
                    {[0, 1, 2, 3, 4].map((m) => (
                      <circle
                        key={`mood-${m}`}
                        cx={page.width - jrn.pad - 72 + m * 16}
                        cy={jrn.headerY - 18}
                        r={5}
                        fill="none"
                        stroke={palette.line}
                        strokeWidth={1}
                      />
                    ))}

                    {/* Morning Intentions & Gratitude Cards */}
                    <rect
                      x={jrn.pad}
                      y={promptTop}
                      width={leftCardW}
                      height={promptH}
                      rx={8}
                      fill="none"
                      stroke={palette.line}
                      strokeWidth={1}
                    />
                    <rect
                      x={rightCardX}
                      y={promptTop}
                      width={leftCardW}
                      height={promptH}
                      rx={8}
                      fill="none"
                      stroke={palette.line}
                      strokeWidth={1}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={jrn.pad + 12}
                          y={promptTop + 20}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          MORNING INTENTIONS
                        </text>
                        <text
                          x={rightCardX + 12}
                          y={promptTop + 20}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          THREE GRATITUDES
                        </text>
                      </>
                    )}
                    {Array.from({ length: promptLineCount }, (_, i) => {
                      const y = promptTop + 42 + i * jrn.lineStep;
                      if (y >= jrn.promptBottomY - 6) return null;
                      return (
                        <g key={`jrn-p-${i}`}>
                          <line
                            x1={jrn.pad + 12}
                            y1={y}
                            x2={jrn.pad + leftCardW - 12}
                            y2={y}
                            stroke={palette.line}
                            strokeOpacity={0.8}
                            strokeWidth={0.8}
                          />
                          <circle
                            cx={rightCardX + 16}
                            cy={y - 4}
                            r={2}
                            fill={palette.margin}
                          />
                          <line
                            x1={rightCardX + 26}
                            y1={y}
                            x2={rightCardX + leftCardW - 12}
                            y2={y}
                            stroke={palette.line}
                            strokeOpacity={0.8}
                            strokeWidth={0.8}
                          />
                        </g>
                      );
                    })}

                    {/* Main Reflection Ruled Section */}
                    {!isThumbnail && (
                      <text
                        x={jrn.pad}
                        y={jrn.reflectionTopY + 14}
                        fill={palette.text}
                        fontSize={10}
                        fontWeight={700}
                        letterSpacing="0.08em"
                      >
                        REFLECTION &amp; THOUGHTS
                      </text>
                    )}
                    {Array.from({ length: reflCount }, (_, i) => {
                      const y = reflStart + i * jrn.lineStep;
                      return (
                        <line
                          key={`jrn-r-${i}`}
                          x1={jrn.pad}
                          y1={y}
                          x2={page.width - jrn.pad}
                          y2={y}
                          stroke={palette.line}
                          strokeWidth={0.9}
                        />
                      );
                    })}

                    {/* Evening Wins Strip */}
                    <rect
                      x={jrn.pad}
                      y={jrn.eveningTopY}
                      width={innerW}
                      height={Math.max(40, page.height - jrn.pad - jrn.eveningTopY)}
                      rx={8}
                      fill="none"
                      stroke={palette.margin}
                      strokeOpacity={0.75}
                      strokeWidth={1.1}
                    />
                    {!isThumbnail && (
                      <text
                        x={jrn.pad + 12}
                        y={jrn.eveningTopY + 20}
                        fill={palette.text}
                        fontSize={9.5}
                        fontWeight={700}
                        letterSpacing="0.08em"
                      >
                        EVENING WINS &amp; TAKEAWAYS
                      </text>
                    )}
                    {Array.from({ length: eveCount }, (_, i) => {
                      const y = eveStart + i * jrn.lineStep;
                      return (
                        <line
                          key={`jrn-e-${i}`}
                          x1={jrn.pad + 12}
                          y1={y}
                          x2={page.width - jrn.pad - 12}
                          y2={y}
                          stroke={palette.line}
                          strokeOpacity={0.85}
                          strokeWidth={0.85}
                        />
                      );
                    })}
                  </>
                );
              })()}

            {page.template === 'journal-planner' &&
              (() => {
                const jp = getJournalPlannerLayout(page.width, page.height, spacingPx);
                const innerW = page.width - jp.pad * 2;
                const leftW = Math.max(80, jp.splitX - jp.pad - 12);
                const rightX = jp.splitX + 12;
                const rightW = Math.max(80, page.width - jp.pad - rightX);
                const bodyTop = jp.highlightBottomY + 14;
                const schedStart = bodyTop + 32;
                const maxRows = Math.min(
                  jp.scheduleHours.length,
                  Math.max(4, Math.floor((page.height - jp.pad - schedStart) / jp.lineStep))
                );
                const prioRows = 3;
                const prioGap = Math.max(
                  22,
                  Math.floor((jp.prioritiesBottomY - (bodyTop + 30)) / prioRows)
                );
                const habitRows = 4;
                const habitGap = Math.max(
                  20,
                  Math.floor((jp.habitsBottomY - (jp.prioritiesBottomY + 34)) / habitRows)
                );
                const notesStart = jp.habitsBottomY + 34;
                const notesRows = Math.max(
                  1,
                  Math.floor((page.height - jp.pad - notesStart) / jp.lineStep)
                );
                const dateLabel = page.entryDate
                  ? formatDisplayDateLabel(page.entryDate).toUpperCase()
                  : 'DATE';
                return (
                  <>
                    <line
                      x1={jp.pad}
                      y1={jp.headerY}
                      x2={page.width - jp.pad}
                      y2={jp.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.35}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={jp.pad}
                          y={jp.headerY - 14}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={700}
                          letterSpacing="0.09em"
                        >
                          DAILY TIME-BLOCK &amp; HABITS
                        </text>
                        <text
                          x={page.width - jp.pad}
                          y={jp.headerY - 14}
                          textAnchor="end"
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          {dateLabel}
                        </text>
                      </>
                    )}
                    {/* Daily Highlight Box */}
                    <rect
                      x={jp.pad}
                      y={jp.headerY + 10}
                      width={innerW}
                      height={jp.highlightBottomY - (jp.headerY + 10)}
                      rx={7}
                      fill="none"
                      stroke={palette.margin}
                      strokeOpacity={0.75}
                      strokeWidth={1}
                    />
                    {!isThumbnail && (
                      <text
                        x={jp.pad + 12}
                        y={jp.headerY + 26}
                        fill={palette.text}
                        fontSize={9}
                        fontWeight={700}
                        letterSpacing="0.08em"
                      >
                        TODAY&apos;S HIGHLIGHT / FOCUS
                      </text>
                    )}
                    {/* Column Divider */}
                    <line
                      x1={jp.splitX}
                      y1={bodyTop}
                      x2={jp.splitX}
                      y2={page.height - jp.pad}
                      stroke={palette.line}
                      strokeWidth={1.1}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={jp.pad}
                          y={bodyTop + 14}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          HOURLY SCHEDULE
                        </text>
                        <text
                          x={rightX}
                          y={bodyTop + 14}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          TOP 3 PRIORITIES
                        </text>
                      </>
                    )}
                    {Array.from({ length: maxRows }, (_, i) => {
                      const y = schedStart + i * jp.lineStep;
                      return (
                        <g key={`jp-h-${i}`}>
                          <line
                            x1={jp.pad}
                            y1={y}
                            x2={jp.pad + leftW}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.85}
                          />
                          {!isThumbnail && (
                            <text
                              x={jp.pad + 2}
                              y={y - 5}
                              fill={palette.text}
                              fontSize={9}
                              fontWeight={600}
                            >
                              {jp.scheduleHours[i]}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    {Array.from({ length: prioRows }, (_, i) => {
                      const y = bodyTop + 38 + i * prioGap;
                      return (
                        <g key={`jp-p-${i}`}>
                          <rect
                            x={rightX}
                            y={y - 12}
                            width={11}
                            height={11}
                            rx={2.5}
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
                            strokeWidth={0.85}
                          />
                        </g>
                      );
                    })}
                    <line
                      x1={rightX}
                      y1={jp.prioritiesBottomY + 8}
                      x2={rightX + rightW}
                      y2={jp.prioritiesBottomY + 8}
                      stroke={palette.margin}
                      strokeWidth={1}
                    />
                    {!isThumbnail && (
                      <text
                        x={rightX}
                        y={jp.prioritiesBottomY + 26}
                        fill={palette.text}
                        fontSize={9.5}
                        fontWeight={700}
                        letterSpacing="0.08em"
                      >
                        HABITS &amp; HYDRATION
                      </text>
                    )}
                    {Array.from({ length: habitRows }, (_, i) => {
                      const y = jp.prioritiesBottomY + 46 + i * habitGap;
                      if (y >= jp.habitsBottomY - 12) return null;
                      return (
                        <g key={`jp-hb-${i}`}>
                          <circle
                            cx={rightX + 5.5}
                            cy={y - 4.5}
                            r={5}
                            fill="none"
                            stroke={palette.margin}
                            strokeWidth={0.95}
                          />
                          <line
                            x1={rightX + 16}
                            y1={y}
                            x2={rightX + rightW}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.85}
                          />
                        </g>
                      );
                    })}
                    {/* Hydration 8 drops */}
                    {Array.from({ length: 8 }, (_, w) => (
                      <circle
                        key={`jp-w-${w}`}
                        cx={rightX + 8 + w * 18}
                        cy={jp.habitsBottomY - 6}
                        r={4.5}
                        fill="none"
                        stroke={palette.line}
                        strokeWidth={1}
                      />
                    ))}
                    <line
                      x1={rightX}
                      y1={jp.habitsBottomY + 8}
                      x2={rightX + rightW}
                      y2={jp.habitsBottomY + 8}
                      stroke={palette.margin}
                      strokeWidth={1}
                    />
                    {!isThumbnail && (
                      <text
                        x={rightX}
                        y={jp.habitsBottomY + 24}
                        fill={palette.text}
                        fontSize={9.5}
                        fontWeight={700}
                        letterSpacing="0.08em"
                      >
                        NOTES &amp; EVENING CHECK
                      </text>
                    )}
                    {Array.from({ length: notesRows }, (_, i) => {
                      const y = notesStart + i * jp.lineStep;
                      return (
                        <line
                          key={`jp-n-${i}`}
                          x1={rightX}
                          y1={y}
                          x2={rightX + rightW}
                          y2={y}
                          stroke={palette.line}
                          strokeWidth={0.85}
                        />
                      );
                    })}
                  </>
                );
              })()}

            {page.template === 'diary' &&
              (() => {
                const dry = getDiaryLayout(page.width, page.height, spacingPx);
                const innerW = page.width - dry.pad * 2;
                const firstLineY = dry.metaBottomY + dry.lineStep;
                const ruledCount = Math.max(
                  3,
                  Math.floor((dry.footerTopY - 12 - firstLineY) / dry.lineStep)
                );
                const dateLabel = page.entryDate
                  ? formatDisplayDateLabel(page.entryDate).toUpperCase()
                  : 'DATE / DAY';
                return (
                  <>
                    <line
                      x1={dry.pad}
                      y1={dry.headerY}
                      x2={page.width - dry.pad}
                      y2={dry.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.35}
                    />
                    <line
                      x1={dry.pad}
                      y1={dry.metaBottomY}
                      x2={page.width - dry.pad}
                      y2={dry.metaBottomY}
                      stroke={palette.line}
                      strokeWidth={0.95}
                    />
                    {marginLeftPx > 0 && marginLeftPx < page.width - 24 && (
                      <line
                        x1={marginLeftPx}
                        y1={dry.metaBottomY}
                        x2={marginLeftPx}
                        y2={dry.footerTopY - 12}
                        stroke={palette.margin}
                        strokeOpacity={0.7}
                        strokeWidth={1.1}
                      />
                    )}
                    {!isThumbnail && (
                      <>
                        <text
                          x={dry.pad}
                          y={dry.headerY - 14}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={700}
                          letterSpacing="0.09em"
                        >
                          CLASSIC DIARY
                        </text>
                        <text
                          x={page.width - dry.pad}
                          y={dry.headerY - 14}
                          textAnchor="end"
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          {dateLabel}
                        </text>
                        <text
                          x={dry.pad + 4}
                          y={dry.metaBottomY - 11}
                          fill={palette.text}
                          fontSize={9}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          WEATHER / PLACE
                        </text>
                        <text
                          x={page.width - dry.pad - 128}
                          y={dry.metaBottomY - 11}
                          fill={palette.text}
                          fontSize={9}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          MOOD
                        </text>
                      </>
                    )}
                    {[0, 1, 2, 3, 4].map((m) => (
                      <circle
                        key={`dry-m-${m}`}
                        cx={page.width - dry.pad - 76 + m * 16}
                        cy={dry.metaBottomY - 15}
                        r={5}
                        fill="none"
                        stroke={palette.line}
                        strokeWidth={1}
                      />
                    ))}
                    {Array.from({ length: ruledCount }, (_, i) => {
                      const y = firstLineY + i * dry.lineStep;
                      return (
                        <line
                          key={`dry-l-${i}`}
                          x1={dry.pad}
                          y1={y}
                          x2={page.width - dry.pad}
                          y2={y}
                          stroke={palette.line}
                          strokeWidth={0.9}
                        />
                      );
                    })}
                    <rect
                      x={dry.pad}
                      y={dry.footerTopY}
                      width={innerW}
                      height={Math.max(38, page.height - dry.pad - dry.footerTopY)}
                      rx={7}
                      fill="none"
                      stroke={palette.margin}
                      strokeOpacity={0.75}
                      strokeWidth={1}
                    />
                    {!isThumbnail && (
                      <text
                        x={dry.pad + 12}
                        y={dry.footerTopY + 20}
                        fill={palette.text}
                        fontSize={9}
                        fontWeight={700}
                        letterSpacing="0.08em"
                      >
                        ONE-LINE MEMORY OF TODAY
                      </text>
                    )}
                  </>
                );
              })()}

            {page.template === 'mindfulness' &&
              (() => {
                const mf = getMindfulnessLayout(page.width, page.height, spacingPx);
                const innerW = page.width - mf.pad * 2;
                const cardGap = 14;
                const cardW = (innerW - cardGap) * 0.5;
                const rightX = mf.pad + cardW + cardGap;
                const cardTop = mf.headerY + 12;
                const cardH = Math.max(76, mf.cardsBottomY - cardTop);
                const cardLines = Math.max(2, Math.floor((cardH - 32) / mf.lineStep));
                const dumpH = Math.max(100, mf.dumpBottomY - mf.dumpTopY);
                const reframeH = Math.max(76, page.height - mf.pad - mf.reframeTopY);
                const reframeLines = Math.max(2, Math.floor((reframeH - 34) / mf.lineStep));
                const dateLabel = page.entryDate
                  ? formatDisplayDateLabel(page.entryDate).toUpperCase()
                  : 'DATE';
                return (
                  <>
                    <line
                      x1={mf.pad}
                      y1={mf.headerY}
                      x2={page.width - mf.pad}
                      y2={mf.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.35}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={mf.pad}
                          y={mf.headerY - 14}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={700}
                          letterSpacing="0.09em"
                        >
                          MINDFULNESS CHECK-IN
                        </text>
                        <text
                          x={mf.splitX - 36}
                          y={mf.headerY - 14}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={600}
                          letterSpacing="0.06em"
                        >
                          {dateLabel}
                        </text>
                        <text
                          x={page.width - mf.pad - 126}
                          y={mf.headerY - 14}
                          fill={palette.text}
                          fontSize={9}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          ENERGY
                        </text>
                      </>
                    )}
                    {[0, 1, 2, 3, 4].map((e) => (
                      <circle
                        key={`mf-en-${e}`}
                        cx={page.width - mf.pad - 74 + e * 16}
                        cy={mf.headerY - 18}
                        r={5}
                        fill="none"
                        stroke={palette.margin}
                        strokeWidth={1}
                      />
                    ))}
                    <rect
                      x={mf.pad}
                      y={cardTop}
                      width={cardW}
                      height={cardH}
                      rx={8}
                      fill="none"
                      stroke={palette.line}
                      strokeWidth={1}
                    />
                    <rect
                      x={rightX}
                      y={cardTop}
                      width={cardW}
                      height={cardH}
                      rx={8}
                      fill="none"
                      stroke={palette.line}
                      strokeWidth={1}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={mf.pad + 12}
                          y={cardTop + 20}
                          fill={palette.text}
                          fontSize={9}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          HOW I FEEL RIGHT NOW
                        </text>
                        <text
                          x={rightX + 12}
                          y={cardTop + 20}
                          fill={palette.text}
                          fontSize={9}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          WHAT I CAN CONTROL TODAY
                        </text>
                      </>
                    )}
                    {Array.from({ length: cardLines }, (_, i) => {
                      const y = cardTop + 40 + i * mf.lineStep;
                      if (y >= mf.cardsBottomY - 6) return null;
                      return (
                        <g key={`mf-c-${i}`}>
                          <line
                            x1={mf.pad + 12}
                            y1={y}
                            x2={mf.pad + cardW - 12}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.8}
                          />
                          <line
                            x1={rightX + 12}
                            y1={y}
                            x2={rightX + cardW - 12}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.8}
                          />
                        </g>
                      );
                    })}
                    {/* Brain Dump Dot-Grid Canvas */}
                    <rect
                      x={mf.pad}
                      y={mf.dumpTopY}
                      width={innerW}
                      height={dumpH}
                      rx={8}
                      fill={`url(#${patternId})`}
                      stroke={palette.line}
                      strokeWidth={1}
                    />
                    {!isThumbnail && (
                      <text
                        x={mf.pad + 12}
                        y={mf.dumpTopY + 20}
                        fill={palette.text}
                        fontSize={9.5}
                        fontWeight={700}
                        letterSpacing="0.08em"
                      >
                        BRAIN DUMP &amp; MENTAL CLARITY
                      </text>
                    )}
                    {/* Evening Reframe Box */}
                    <rect
                      x={mf.pad}
                      y={mf.reframeTopY}
                      width={innerW}
                      height={reframeH}
                      rx={8}
                      fill="none"
                      stroke={palette.margin}
                      strokeOpacity={0.75}
                      strokeWidth={1.1}
                    />
                    {!isThumbnail && (
                      <text
                        x={mf.pad + 12}
                        y={mf.reframeTopY + 20}
                        fill={palette.text}
                        fontSize={9.5}
                        fontWeight={700}
                        letterSpacing="0.08em"
                      >
                        STOIC REFRAME &amp; EVENING LESSON
                      </text>
                    )}
                    {Array.from({ length: reframeLines }, (_, i) => {
                      const y = mf.reframeTopY + 38 + i * mf.lineStep;
                      return (
                        <line
                          key={`mf-rf-${i}`}
                          x1={mf.pad + 12}
                          y1={y}
                          x2={page.width - mf.pad - 12}
                          y2={y}
                          stroke={palette.line}
                          strokeWidth={0.85}
                        />
                      );
                    })}
                  </>
                );
              })()}

            {page.template === 'habit' &&
              (() => {
                const hab = getHabitLayout(page.width, page.height, spacingPx);
                const gridW = page.width - hab.pad * 2;
                const gridH = hab.gridBottomY - hab.gridTopY;
                const dayStartX = hab.pad + hab.habitColW;
                const bottomH = Math.max(60, page.height - hab.pad - hab.notesTopY);
                const leftBottomW = Math.max(80, hab.notesSplitX - hab.pad - 14);
                const rightBottomX = hab.notesSplitX + 14;
                const rightBottomW = Math.max(80, page.width - hab.pad - rightBottomX);
                const noteLines = Math.max(
                  1,
                  Math.floor((bottomH - 36) / hab.lineStep)
                );
                return (
                  <>
                    <line
                      x1={hab.pad}
                      y1={hab.headerY}
                      x2={page.width - hab.pad}
                      y2={hab.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.35}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={hab.pad}
                          y={hab.headerY - 14}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={700}
                          letterSpacing="0.09em"
                        >
                          HABIT &amp; WELLNESS TRACKER
                        </text>
                        <text
                          x={page.width - hab.pad - 130}
                          y={hab.headerY - 14}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          MONTH / YEAR
                        </text>
                        <text
                          x={hab.pad + 8}
                          y={hab.gridTopY - 9}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          DAILY HABIT
                        </text>
                      </>
                    )}

                    {/* Outer Grid Frame */}
                    <rect
                      x={hab.pad}
                      y={hab.gridTopY}
                      width={gridW}
                      height={gridH}
                      rx={4}
                      fill="none"
                      stroke={palette.margin}
                      strokeWidth={1.2}
                    />
                    <line
                      x1={dayStartX}
                      y1={hab.gridTopY}
                      x2={dayStartX}
                      y2={hab.gridBottomY}
                      stroke={palette.margin}
                      strokeWidth={1.1}
                    />

                    {/* Horizontal Habit Rows */}
                    {Array.from({ length: hab.rowCount - 1 }, (_, r) => {
                      const y = hab.gridTopY + (r + 1) * hab.rowH;
                      return (
                        <line
                          key={`hab-r-${r}`}
                          x1={hab.pad}
                          y1={y}
                          x2={page.width - hab.pad}
                          y2={y}
                          stroke={palette.line}
                          strokeWidth={0.85}
                        />
                      );
                    })}

                    {/* 31 Day Columns + Numbers */}
                    {Array.from({ length: hab.days }, (_, d) => {
                      const x = dayStartX + d * hab.dayColW;
                      const isWeekMark = d > 0 && d % 7 === 0;
                      return (
                        <g key={`hab-d-${d}`}>
                          {d > 0 && (
                            <line
                              x1={x}
                              y1={hab.gridTopY}
                              x2={x}
                              y2={hab.gridBottomY}
                              stroke={isWeekMark ? palette.margin : palette.line}
                              strokeOpacity={isWeekMark ? 0.55 : 0.75}
                              strokeWidth={isWeekMark ? 1 : 0.65}
                            />
                          )}
                          {!isThumbnail && (
                            <text
                              x={x + hab.dayColW * 0.5}
                              y={hab.gridTopY - 8}
                              textAnchor="middle"
                              fill={palette.text}
                              fontSize={7.5}
                              fontWeight={600}
                            >
                              {d + 1}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* Bottom Trackers */}
                    <rect
                      x={hab.pad}
                      y={hab.notesTopY}
                      width={leftBottomW}
                      height={bottomH}
                      rx={6}
                      fill="none"
                      stroke={palette.line}
                      strokeWidth={1}
                    />
                    <rect
                      x={rightBottomX}
                      y={hab.notesTopY}
                      width={rightBottomW}
                      height={bottomH}
                      rx={6}
                      fill="none"
                      stroke={palette.line}
                      strokeWidth={1}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={hab.pad + 12}
                          y={hab.notesTopY + 20}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          SLEEP, WATER &amp; ENERGY
                        </text>
                        <text
                          x={rightBottomX + 12}
                          y={hab.notesTopY + 20}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          MONTHLY NOTES &amp; MILESTONES
                        </text>
                      </>
                    )}
                    {Array.from({ length: noteLines }, (_, i) => {
                      const y = hab.notesTopY + 42 + i * hab.lineStep;
                      if (y >= page.height - hab.pad - 6) return null;
                      return (
                        <g key={`hab-n-${i}`}>
                          <line
                            x1={hab.pad + 12}
                            y1={y}
                            x2={hab.pad + leftBottomW - 12}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.8}
                          />
                          <line
                            x1={rightBottomX + 12}
                            y1={y}
                            x2={rightBottomX + rightBottomW - 12}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.8}
                          />
                        </g>
                      );
                    })}
                  </>
                );
              })()}

            {page.template === 'meeting' &&
              (() => {
                const mtg = getMeetingLayout(page.width, page.height, spacingPx);
                const innerW = page.width - mtg.pad * 2;
                const agendaLines = Math.max(
                  2,
                  Math.floor((mtg.agendaBottomY - (mtg.metaBottomY + 34)) / mtg.lineStep)
                );
                const noteLines = Math.max(
                  2,
                  Math.floor((mtg.actionsTopY - 12 - (mtg.notesTopY + 28)) / mtg.lineStep)
                );
                const actionStart = mtg.actionsTopY + 36;
                const actionRows = Math.max(
                  2,
                  Math.floor((page.height - mtg.pad - actionStart) / mtg.lineStep)
                );
                return (
                  <>
                    <line
                      x1={mtg.pad}
                      y1={mtg.headerY}
                      x2={page.width - mtg.pad}
                      y2={mtg.headerY}
                      stroke={palette.margin}
                      strokeWidth={1.35}
                    />
                    <line
                      x1={mtg.pad}
                      y1={mtg.metaBottomY}
                      x2={page.width - mtg.pad}
                      y2={mtg.metaBottomY}
                      stroke={palette.line}
                      strokeWidth={1}
                    />
                    <line
                      x1={Math.round(mtg.pad + innerW * 0.38)}
                      y1={mtg.headerY}
                      x2={Math.round(mtg.pad + innerW * 0.38)}
                      y2={mtg.metaBottomY}
                      stroke={palette.line}
                      strokeWidth={0.9}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={mtg.pad}
                          y={mtg.headerY - 14}
                          fill={palette.text}
                          fontSize={11}
                          fontWeight={700}
                          letterSpacing="0.09em"
                        >
                          MEETING NOTES
                        </text>
                        <text
                          x={page.width - mtg.pad - 140}
                          y={mtg.headerY - 14}
                          fill={palette.text}
                          fontSize={10}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          PROJECT / TOPIC
                        </text>
                        <text
                          x={mtg.pad + 4}
                          y={mtg.headerY + 17}
                          fill={palette.text}
                          fontSize={9}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          DATE &amp; TIME
                        </text>
                        <text
                          x={Math.round(mtg.pad + innerW * 0.38) + 12}
                          y={mtg.headerY + 17}
                          fill={palette.text}
                          fontSize={9}
                          fontWeight={600}
                          letterSpacing="0.07em"
                        >
                          ATTENDEES
                        </text>
                        <text
                          x={mtg.pad}
                          y={mtg.metaBottomY + 20}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          AGENDA &amp; OBJECTIVES
                        </text>
                      </>
                    )}

                    {Array.from({ length: agendaLines }, (_, i) => {
                      const y = mtg.metaBottomY + 40 + i * mtg.lineStep;
                      return (
                        <g key={`mtg-ag-${i}`}>
                          <circle cx={mtg.pad + 6} cy={y - 4} r={2} fill={palette.margin} />
                          <line
                            x1={mtg.pad + 16}
                            y1={y}
                            x2={page.width - mtg.pad}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.85}
                          />
                        </g>
                      );
                    })}

                    <line
                      x1={mtg.pad}
                      y1={mtg.agendaBottomY}
                      x2={page.width - mtg.pad}
                      y2={mtg.agendaBottomY}
                      stroke={palette.margin}
                      strokeWidth={1.1}
                    />
                    {!isThumbnail && (
                      <text
                        x={mtg.pad}
                        y={mtg.notesTopY + 14}
                        fill={palette.text}
                        fontSize={9.5}
                        fontWeight={700}
                        letterSpacing="0.08em"
                      >
                        KEY DISCUSSION &amp; DECISIONS
                      </text>
                    )}
                    {Array.from({ length: noteLines }, (_, i) => {
                      const y = mtg.notesTopY + 34 + i * mtg.lineStep;
                      return (
                        <line
                          key={`mtg-n-${i}`}
                          x1={mtg.pad}
                          y1={y}
                          x2={page.width - mtg.pad}
                          y2={y}
                          stroke={palette.line}
                          strokeWidth={0.85}
                        />
                      );
                    })}

                    {/* Action Items Box */}
                    <rect
                      x={mtg.pad}
                      y={mtg.actionsTopY}
                      width={innerW}
                      height={Math.max(60, page.height - mtg.pad - mtg.actionsTopY)}
                      rx={6}
                      fill="none"
                      stroke={palette.margin}
                      strokeWidth={1.2}
                    />
                    <line
                      x1={mtg.ownerColX}
                      y1={mtg.actionsTopY}
                      x2={mtg.ownerColX}
                      y2={page.height - mtg.pad}
                      stroke={palette.line}
                      strokeWidth={0.85}
                    />
                    <line
                      x1={mtg.dueColX}
                      y1={mtg.actionsTopY}
                      x2={mtg.dueColX}
                      y2={page.height - mtg.pad}
                      stroke={palette.line}
                      strokeWidth={0.85}
                    />
                    {!isThumbnail && (
                      <>
                        <text
                          x={mtg.pad + 12}
                          y={mtg.actionsTopY + 18}
                          fill={palette.text}
                          fontSize={9.5}
                          fontWeight={700}
                          letterSpacing="0.08em"
                        >
                          ACTION ITEMS
                        </text>
                        <text
                          x={mtg.ownerColX + 10}
                          y={mtg.actionsTopY + 18}
                          fill={palette.text}
                          fontSize={9}
                          fontWeight={700}
                          letterSpacing="0.07em"
                        >
                          OWNER
                        </text>
                        <text
                          x={mtg.dueColX + 10}
                          y={mtg.actionsTopY + 18}
                          fill={palette.text}
                          fontSize={9}
                          fontWeight={700}
                          letterSpacing="0.07em"
                        >
                          DUE
                        </text>
                      </>
                    )}
                    {Array.from({ length: actionRows }, (_, i) => {
                      const y = actionStart + i * mtg.lineStep;
                      return (
                        <g key={`mtg-act-${i}`}>
                          <rect
                            x={mtg.pad + 12}
                            y={y - 12}
                            width={10}
                            height={10}
                            rx={2}
                            fill="none"
                            stroke={palette.margin}
                            strokeWidth={0.95}
                          />
                          <line
                            x1={mtg.pad + 28}
                            y1={y}
                            x2={page.width - mtg.pad - 8}
                            y2={y}
                            stroke={palette.line}
                            strokeWidth={0.8}
                          />
                        </g>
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
