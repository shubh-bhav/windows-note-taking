import { clamp, drawStrokeOnCanvas } from '../engine/inkEngine';
import { NotePage, PageImage, PageText, StickyNote, StickyNoteColor } from '../types/notebook';
import { getPagePalette, isDarkPageTheme } from './pageColor';
import { getCornellLayout } from './pageSizes';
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
} from './pageTemplates';

export interface SnapshotCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapshotCaptureResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  logicalWidth: number;
  logicalHeight: number;
  crop: SnapshotCropRect;
}

export const MIN_SNAPSHOT_CROP_SIZE = 12;

export function clampSnapshotCropRect(
  rect: SnapshotCropRect,
  pageWidth: number,
  pageHeight: number
): SnapshotCropRect {
  const safePageW = Math.max(1, pageWidth);
  const safePageH = Math.max(1, pageHeight);
  const x1 = clamp(rect.x, 0, safePageW);
  const y1 = clamp(rect.y, 0, safePageH);
  const x2 = clamp(rect.x + rect.width, 0, safePageW);
  const y2 = clamp(rect.y + rect.height, 0, safePageH);
  const left = Math.min(x1, x2);
  const top = Math.min(y1, y2);
  return {
    x: left,
    y: top,
    width: Math.max(0, x2 - left),
    height: Math.max(0, y2 - top),
  };
}

export function normalizeDragCropRect(
  start: { x: number; y: number },
  end: { x: number; y: number },
  pageWidth: number,
  pageHeight: number
): SnapshotCropRect {
  const left = Math.min(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);
  return clampSnapshotCropRect({ x: left, y: top, width, height }, pageWidth, pageHeight);
}

export function isValidSnapshotCrop(
  rect: SnapshotCropRect,
  minSize = MIN_SNAPSHOT_CROP_SIZE
): boolean {
  return rect.width >= minSize && rect.height >= minSize;
}

export function computeSnapshotOutputSize(
  crop: SnapshotCropRect,
  desiredDensity = 2,
  maxDimPx = 3200
): { width: number; height: number; scale: number } {
  const safeW = Math.max(1, crop.width);
  const safeH = Math.max(1, crop.height);
  const maxCropDim = Math.max(safeW, safeH);
  const scale = Math.min(desiredDensity, maxDimPx / maxCropDim);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
    scale,
  };
}

export function formatSnapshotDimensions(rect: SnapshotCropRect): string {
  return `${Math.round(rect.width)} × ${Math.round(rect.height)} px`;
}

const STICKY_CANVAS_COLORS: Record<
  StickyNoteColor,
  { bg: string; headerBg: string; border: string; text: string }
> = {
  amber: { bg: '#fef3c7', headerBg: '#fde68a', border: 'rgba(217, 119, 6, 0.45)', text: '#451a03' },
  coral: { bg: '#ffe4e6', headerBg: '#fecdd3', border: 'rgba(225, 29, 72, 0.4)', text: '#4c0519' },
  sage: { bg: '#dcfce7', headerBg: '#bbf7d0', border: 'rgba(22, 163, 74, 0.4)', text: '#052e16' },
  sky: { bg: '#e0f2fe', headerBg: '#bae6fd', border: 'rgba(2, 132, 199, 0.4)', text: '#082f49' },
  lavender: { bg: '#ede9fe', headerBg: '#ddd6fe', border: 'rgba(124, 58, 237, 0.4)', text: '#2e1065' },
};

function drawPaperTemplate(ctx: CanvasRenderingContext2D, page: NotePage): void {
  const palette = getPagePalette(page.theme, page.customBgColor);
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, page.width, page.height);

  if (page.template === 'blank') return;

  const spacingPx = resolvePageSpacingPx(page);
  const marginLeftPx = resolvePageMarginPx(page);

  if (page.template === 'ruled') {
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    for (let y = 84 + spacingPx - 0.5; y < page.height - 24; y += spacingPx) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(page.width, y);
      ctx.stroke();
    }
    if (marginLeftPx > 0 && marginLeftPx < page.width - 24) {
      ctx.strokeStyle = palette.margin;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(marginLeftPx, 0);
      ctx.lineTo(marginLeftPx, page.height);
      ctx.stroke();
    }
  } else if (page.template === 'grid') {
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 0.9;
    for (let x = 0; x <= page.width; x += spacingPx) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, page.height);
      ctx.stroke();
    }
    for (let y = 0; y <= page.height; y += spacingPx) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(page.width, y);
      ctx.stroke();
    }
    if (marginLeftPx > 0 && marginLeftPx < page.width - 24) {
      ctx.strokeStyle = palette.margin;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(marginLeftPx, 0);
      ctx.lineTo(marginLeftPx, page.height);
      ctx.stroke();
    }
  } else if (page.template === 'dotted') {
    ctx.fillStyle = palette.dot;
    for (let x = spacingPx / 2; x < page.width; x += spacingPx) {
      for (let y = spacingPx / 2; y < page.height; y += spacingPx) {
        ctx.beginPath();
        ctx.arc(x, y, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (page.template === 'engineering') {
    const eng = getEngineeringLayout(page.width, page.height, spacingPx);
    const innerW = Math.max(0, page.width - eng.frameInset * 2);
    const innerH = Math.max(0, page.height - eng.headerY - eng.frameInset);

    ctx.save();
    ctx.beginPath();
    ctx.rect(eng.frameInset, eng.headerY, innerW, innerH);
    ctx.clip();

    for (let x = eng.frameInset; x <= page.width - eng.frameInset; x += eng.minorStep) {
      const idx = Math.round((x - eng.frameInset) / eng.minorStep);
      const isMajor = idx % 5 === 0;
      ctx.strokeStyle = palette.line;
      ctx.globalAlpha = isMajor ? 1 : 0.55;
      ctx.lineWidth = isMajor ? 1.15 : 0.6;
      ctx.beginPath();
      ctx.moveTo(x, eng.headerY);
      ctx.lineTo(x, page.height - eng.frameInset);
      ctx.stroke();
    }
    for (let y = eng.headerY; y <= page.height - eng.frameInset; y += eng.minorStep) {
      const idx = Math.round((y - eng.headerY) / eng.minorStep);
      const isMajor = idx % 5 === 0;
      ctx.strokeStyle = palette.line;
      ctx.globalAlpha = isMajor ? 1 : 0.55;
      ctx.lineWidth = isMajor ? 1.15 : 0.6;
      ctx.beginPath();
      ctx.moveTo(eng.frameInset, y);
      ctx.lineTo(page.width - eng.frameInset, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(
      eng.frameInset,
      eng.frameInset,
      innerW,
      Math.max(0, page.height - eng.frameInset * 2)
    );
    ctx.beginPath();
    ctx.moveTo(eng.frameInset, eng.headerY);
    ctx.lineTo(page.width - eng.frameInset, eng.headerY);
    ctx.stroke();

    const splitX = page.width - eng.frameInset - Math.min(200, Math.round(innerW * 0.28));
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, eng.frameInset);
    ctx.lineTo(splitX, eng.headerY);
    ctx.stroke();

    ctx.fillStyle = palette.text;
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('ENGINEERING / TITLE', eng.frameInset + 12, eng.headerY - 12);
    ctx.fillText(
      'DATE / SCALE',
      page.width - eng.frameInset - Math.min(188, Math.round(innerW * 0.28) - 12),
      eng.headerY - 12
    );
  } else if (page.template === 'planner') {
    const plan = getPlannerLayout(page.width, page.height, spacingPx);
    const leftW = Math.max(0, plan.splitX - plan.pad - 12);
    const rightX = plan.splitX + 14;
    const rightW = Math.max(0, page.width - rightX - plan.pad);

    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(plan.pad, plan.headerY);
    ctx.lineTo(page.width - plan.pad, plan.headerY);
    ctx.stroke();

    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(plan.splitX, plan.headerY + 8);
    ctx.lineTo(plan.splitX, page.height - plan.pad);
    ctx.stroke();

    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rightX, plan.prioritiesBottomY);
    ctx.lineTo(page.width - plan.pad, plan.prioritiesBottomY);
    ctx.stroke();

    ctx.fillStyle = palette.text;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('DAILY PLANNER', plan.pad, plan.headerY - 14);
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('DATE / FOCUS', rightX, plan.headerY - 14);
    ctx.fillText('SCHEDULE', plan.pad, plan.headerY + 22);
    ctx.fillText('TOP 3 PRIORITIES', rightX, plan.headerY + 22);
    ctx.fillText('NOTES & ACTION ITEMS', rightX, plan.prioritiesBottomY + 22);

    const maxRows = Math.min(
      plan.scheduleHours.length,
      Math.max(4, Math.floor((page.height - plan.pad - (plan.headerY + 34)) / plan.lineStep))
    );
    for (let i = 0; i < maxRows; i++) {
      const y = plan.headerY + 38 + i * plan.lineStep;
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(plan.pad, y);
      ctx.lineTo(plan.pad + leftW, y);
      ctx.stroke();
      ctx.fillStyle = palette.text;
      ctx.font = '500 9.5px system-ui, sans-serif';
      ctx.fillText(plan.scheduleHours[i], plan.pad + 2, y - 6);
    }

    const priorityGap = Math.max(
      plan.lineStep,
      Math.floor((plan.prioritiesBottomY - (plan.headerY + 34)) / 3)
    );
    for (let i = 0; i < 3; i++) {
      const y = plan.headerY + 42 + i * priorityGap;
      ctx.strokeStyle = palette.margin;
      ctx.lineWidth = 1;
      ctx.strokeRect(rightX, y - 13, 11, 11);
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(rightX + 18, y);
      ctx.lineTo(rightX + rightW, y);
      ctx.stroke();
    }

    const notesStartY = plan.prioritiesBottomY + 42;
    const notesRows = Math.max(0, Math.floor((page.height - plan.pad - notesStartY) / plan.lineStep));
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 0.9;
    for (let i = 0; i < notesRows; i++) {
      const y = notesStartY + i * plan.lineStep;
      ctx.beginPath();
      ctx.moveTo(rightX, y);
      ctx.lineTo(rightX + rightW, y);
      ctx.stroke();
    }
  } else if (page.template === 'weekly') {
    const wk = getWeeklyLayout(page.width, page.height, spacingPx);
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(wk.pad, wk.headerY);
    ctx.lineTo(page.width - wk.pad, wk.headerY);
    ctx.stroke();
    ctx.fillStyle = palette.text;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('WEEKLY PLANNER', wk.pad, wk.headerY - 14);
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('WEEK OF', page.width - wk.pad - 170, wk.headerY - 14);
    wk.cells.forEach((cell, idx) => {
      ctx.strokeStyle = idx === 7 ? palette.margin : palette.line;
      ctx.lineWidth = idx === 7 ? 1.2 : 1;
      ctx.strokeRect(cell.x, cell.y, cell.w, cell.h);
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(cell.x, cell.y + 24);
      ctx.lineTo(cell.x + cell.w, cell.y + 24);
      ctx.stroke();
      ctx.fillStyle = palette.text;
      ctx.font = '700 9.5px system-ui, sans-serif';
      ctx.fillText(cell.label, cell.x + 10, cell.y + 16);
      const lineStartY = cell.y + 30;
      const lineCount = Math.max(1, Math.floor((cell.y + cell.h - 10 - lineStartY) / wk.lineStep));
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 0.75;
      for (let li = 0; li < lineCount; li++) {
        const ly = lineStartY + (li + 1) * wk.lineStep * 0.88;
        if (ly >= cell.y + cell.h - 6) break;
        ctx.beginPath();
        ctx.moveTo(cell.x + 10, ly);
        ctx.lineTo(cell.x + cell.w - 10, ly);
        ctx.stroke();
      }
    });
  } else if (page.template === 'journal') {
    const jrn = getJournalLayout(page.width, page.height, spacingPx);
    const innerW = page.width - jrn.pad * 2;
    const leftCardW = (innerW - 14) * 0.5;
    const rightCardX = jrn.pad + leftCardW + 14;
    const promptTop = jrn.headerY + 14;
    const promptH = Math.max(80, jrn.promptBottomY - promptTop);
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(jrn.pad, jrn.headerY);
    ctx.lineTo(page.width - jrn.pad, jrn.headerY);
    ctx.stroke();
    ctx.fillStyle = palette.text;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('DAILY JOURNAL', jrn.pad, jrn.headerY - 14);
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('DATE', jrn.splitX - 30, jrn.headerY - 14);
    ctx.fillText('MOOD', page.width - jrn.pad - 122, jrn.headerY - 14);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    for (let m = 0; m < 5; m++) {
      ctx.beginPath();
      ctx.arc(page.width - jrn.pad - 72 + m * 16, jrn.headerY - 18, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeRect(jrn.pad, promptTop, leftCardW, promptH);
    ctx.strokeRect(rightCardX, promptTop, leftCardW, promptH);
    ctx.fillText('MORNING INTENTIONS', jrn.pad + 12, promptTop + 20);
    ctx.fillText('THREE GRATITUDES', rightCardX + 12, promptTop + 20);
    const promptLineCount = Math.max(2, Math.floor((promptH - 32) / jrn.lineStep));
    for (let i = 0; i < promptLineCount; i++) {
      const y = promptTop + 42 + i * jrn.lineStep;
      if (y >= jrn.promptBottomY - 6) break;
      ctx.beginPath();
      ctx.moveTo(jrn.pad + 12, y);
      ctx.lineTo(jrn.pad + leftCardW - 12, y);
      ctx.moveTo(rightCardX + 26, y);
      ctx.lineTo(rightCardX + leftCardW - 12, y);
      ctx.stroke();
    }
    ctx.fillText('REFLECTION & THOUGHTS', jrn.pad, jrn.reflectionTopY + 14);
    const reflStart = jrn.reflectionTopY + 34;
    const reflCount = Math.max(2, Math.floor((jrn.reflectionBottomY - reflStart - 8) / jrn.lineStep));
    for (let i = 0; i < reflCount; i++) {
      const y = reflStart + i * jrn.lineStep;
      ctx.beginPath();
      ctx.moveTo(jrn.pad, y);
      ctx.lineTo(page.width - jrn.pad, y);
      ctx.stroke();
    }
    ctx.strokeStyle = palette.margin;
    ctx.strokeRect(jrn.pad, jrn.eveningTopY, innerW, Math.max(40, page.height - jrn.pad - jrn.eveningTopY));
    ctx.fillText('EVENING WINS & TAKEAWAYS', jrn.pad + 12, jrn.eveningTopY + 20);
    const eveStart = jrn.eveningTopY + 34;
    const eveCount = Math.max(1, Math.floor((page.height - jrn.pad - eveStart - 6) / jrn.lineStep));
    ctx.strokeStyle = palette.line;
    for (let i = 0; i < eveCount; i++) {
      const y = eveStart + i * jrn.lineStep;
      ctx.beginPath();
      ctx.moveTo(jrn.pad + 12, y);
      ctx.lineTo(page.width - jrn.pad - 12, y);
      ctx.stroke();
    }
  } else if (page.template === 'journal-planner') {
    const jp = getJournalPlannerLayout(page.width, page.height, spacingPx);
    const innerW = page.width - jp.pad * 2;
    const bodyTop = jp.highlightBottomY + 14;
    const rightX = jp.splitX + 12;
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(jp.pad, jp.headerY);
    ctx.lineTo(page.width - jp.pad, jp.headerY);
    ctx.stroke();
    ctx.strokeRect(jp.pad, jp.headerY + 10, innerW, jp.highlightBottomY - (jp.headerY + 10));
    ctx.strokeStyle = palette.line;
    ctx.beginPath();
    ctx.moveTo(jp.splitX, bodyTop);
    ctx.lineTo(jp.splitX, page.height - jp.pad);
    ctx.stroke();
    ctx.fillStyle = palette.text;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('DAILY TIME-BLOCK & HABITS', jp.pad, jp.headerY - 14);
    const schedStart = bodyTop + 32;
    const maxRows = Math.min(
      jp.scheduleHours.length,
      Math.max(4, Math.floor((page.height - jp.pad - schedStart) / jp.lineStep))
    );
    for (let i = 0; i < maxRows; i++) {
      const y = schedStart + i * jp.lineStep;
      ctx.beginPath();
      ctx.moveTo(jp.pad, y);
      ctx.lineTo(jp.splitX - 12, y);
      ctx.stroke();
    }
    for (let y = jp.habitsBottomY + 34; y < page.height - jp.pad; y += jp.lineStep) {
      ctx.beginPath();
      ctx.moveTo(rightX, y);
      ctx.lineTo(page.width - jp.pad, y);
      ctx.stroke();
    }
  } else if (page.template === 'diary') {
    const dry = getDiaryLayout(page.width, page.height, spacingPx);
    const innerW = page.width - dry.pad * 2;
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(dry.pad, dry.headerY);
    ctx.lineTo(page.width - dry.pad, dry.headerY);
    ctx.stroke();
    ctx.strokeStyle = palette.line;
    ctx.beginPath();
    ctx.moveTo(dry.pad, dry.metaBottomY);
    ctx.lineTo(page.width - dry.pad, dry.metaBottomY);
    ctx.stroke();
    ctx.fillStyle = palette.text;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('CLASSIC DIARY', dry.pad, dry.headerY - 14);
    for (let y = dry.metaBottomY + dry.lineStep; y < dry.footerTopY - 12; y += dry.lineStep) {
      ctx.beginPath();
      ctx.moveTo(dry.pad, y);
      ctx.lineTo(page.width - dry.pad, y);
      ctx.stroke();
    }
    ctx.strokeStyle = palette.margin;
    ctx.strokeRect(dry.pad, dry.footerTopY, innerW, Math.max(38, page.height - dry.pad - dry.footerTopY));
  } else if (page.template === 'mindfulness') {
    const mf = getMindfulnessLayout(page.width, page.height, spacingPx);
    const innerW = page.width - mf.pad * 2;
    const cardW = (innerW - 14) * 0.5;
    const cardTop = mf.headerY + 12;
    const cardH = Math.max(76, mf.cardsBottomY - cardTop);
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(mf.pad, mf.headerY);
    ctx.lineTo(page.width - mf.pad, mf.headerY);
    ctx.stroke();
    ctx.fillStyle = palette.text;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('MINDFULNESS CHECK-IN', mf.pad, mf.headerY - 14);
    ctx.strokeStyle = palette.line;
    ctx.strokeRect(mf.pad, cardTop, cardW, cardH);
    ctx.strokeRect(mf.pad + cardW + 14, cardTop, cardW, cardH);
    ctx.strokeRect(mf.pad, mf.dumpTopY, innerW, Math.max(100, mf.dumpBottomY - mf.dumpTopY));
    ctx.strokeStyle = palette.margin;
    ctx.strokeRect(mf.pad, mf.reframeTopY, innerW, Math.max(76, page.height - mf.pad - mf.reframeTopY));
  } else if (page.template === 'habit') {
    const hab = getHabitLayout(page.width, page.height, spacingPx);
    const gridW = page.width - hab.pad * 2;
    const gridH = hab.gridBottomY - hab.gridTopY;
    const dayStartX = hab.pad + hab.habitColW;
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(hab.pad, hab.headerY);
    ctx.lineTo(page.width - hab.pad, hab.headerY);
    ctx.stroke();
    ctx.strokeRect(hab.pad, hab.gridTopY, gridW, gridH);
    ctx.beginPath();
    ctx.moveTo(dayStartX, hab.gridTopY);
    ctx.lineTo(dayStartX, hab.gridBottomY);
    ctx.stroke();
    ctx.fillStyle = palette.text;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('HABIT & WELLNESS TRACKER', hab.pad, hab.headerY - 14);
    ctx.font = '600 9.5px system-ui, sans-serif';
    ctx.fillText('DAILY HABIT', hab.pad + 8, hab.gridTopY - 9);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 0.8;
    for (let r = 0; r < hab.rowCount - 1; r++) {
      const y = hab.gridTopY + (r + 1) * hab.rowH;
      ctx.beginPath();
      ctx.moveTo(hab.pad, y);
      ctx.lineTo(page.width - hab.pad, y);
      ctx.stroke();
    }
    for (let d = 1; d < hab.days; d++) {
      const x = dayStartX + d * hab.dayColW;
      ctx.beginPath();
      ctx.moveTo(x, hab.gridTopY);
      ctx.lineTo(x, hab.gridBottomY);
      ctx.stroke();
    }
    const bottomH = Math.max(60, page.height - hab.pad - hab.notesTopY);
    const leftBottomW = Math.max(80, hab.notesSplitX - hab.pad - 14);
    const rightBottomX = hab.notesSplitX + 14;
    const rightBottomW = Math.max(80, page.width - hab.pad - rightBottomX);
    ctx.strokeRect(hab.pad, hab.notesTopY, leftBottomW, bottomH);
    ctx.strokeRect(rightBottomX, hab.notesTopY, rightBottomW, bottomH);
  } else if (page.template === 'meeting') {
    const mtg = getMeetingLayout(page.width, page.height, spacingPx);
    const innerW = page.width - mtg.pad * 2;
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(mtg.pad, mtg.headerY);
    ctx.lineTo(page.width - mtg.pad, mtg.headerY);
    ctx.moveTo(mtg.pad, mtg.agendaBottomY);
    ctx.lineTo(page.width - mtg.pad, mtg.agendaBottomY);
    ctx.stroke();
    ctx.fillStyle = palette.text;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('MEETING NOTES', mtg.pad, mtg.headerY - 14);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(mtg.pad, mtg.metaBottomY);
    ctx.lineTo(page.width - mtg.pad, mtg.metaBottomY);
    ctx.stroke();
    const noteLines = Math.max(2, Math.floor((mtg.actionsTopY - 12 - (mtg.notesTopY + 28)) / mtg.lineStep));
    for (let i = 0; i < noteLines; i++) {
      const y = mtg.notesTopY + 34 + i * mtg.lineStep;
      ctx.beginPath();
      ctx.moveTo(mtg.pad, y);
      ctx.lineTo(page.width - mtg.pad, y);
      ctx.stroke();
    }
    ctx.strokeStyle = palette.margin;
    ctx.strokeRect(mtg.pad, mtg.actionsTopY, innerW, Math.max(60, page.height - mtg.pad - mtg.actionsTopY));
    ctx.fillText('ACTION ITEMS', mtg.pad + 12, mtg.actionsTopY + 18);
  } else if (page.template === 'study') {
    const study = getStudyLayout(page.width, page.height, spacingPx);
    const lineCount = Math.max(
      0,
      Math.floor((study.summaryY - (study.headerY + study.lineStep)) / study.lineStep)
    );
    for (let i = 0; i < lineCount; i++) {
      const y = study.headerY + study.lineStep + i * study.lineStep;
      ctx.strokeStyle = palette.line;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(study.cueX - 12, y);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(study.cueX + 12, y);
      ctx.lineTo(page.width - 24, y);
      ctx.stroke();
    }
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(0, study.headerY);
    ctx.lineTo(page.width, study.headerY);
    ctx.moveTo(study.cueX, study.headerY);
    ctx.lineTo(study.cueX, study.summaryY);
    ctx.moveTo(0, study.summaryY);
    ctx.lineTo(page.width, study.summaryY);
    ctx.stroke();

    ctx.fillStyle = palette.text;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('ACTIVE RECALL SHEET', 24, study.headerY - 14);
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText('PROMPT / QUESTION', 24, study.headerY + 22);
    ctx.fillText('RECALL ANSWER & PROOF', study.cueX + 18, study.headerY + 22);
    ctx.fillText('KEY FORMULA / SELF-TEST SCORE', 24, study.summaryY + 22);
  } else if (page.template === 'cornell') {
    const { headerY, cueX, summaryY } = getCornellLayout(page.width, page.height);
    const lineCount = Math.max(0, Math.floor((summaryY - (headerY + spacingPx)) / spacingPx));
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 0.9;
    for (let i = 0; i < lineCount; i++) {
      const y = headerY + spacingPx + i * spacingPx;
      ctx.beginPath();
      ctx.moveTo(cueX, y);
      ctx.lineTo(page.width, y);
      ctx.stroke();
    }
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, headerY);
    ctx.lineTo(page.width, headerY);
    ctx.moveTo(cueX, headerY);
    ctx.lineTo(cueX, summaryY);
    ctx.moveTo(0, summaryY);
    ctx.lineTo(page.width, summaryY);
    ctx.stroke();

    ctx.fillStyle = palette.text;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('CUES & QUESTIONS', 24, headerY + 24);
    ctx.fillText('NOTES', cueX + 22, headerY + 24);
    ctx.fillText('SUMMARY', 24, summaryY + 24);
  }
}

function wrapCanvasTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(/(\s+)/);
    let current = '';
    for (const token of words) {
      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current.trimEnd());
        current = token.trimStart();
      }
    }
    if (current) lines.push(current.trimEnd());
  }
  return lines;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export async function drawPlacedImages(
  ctx: CanvasRenderingContext2D,
  images: PageImage[]
): Promise<void> {
  const sorted = [...images].sort((a, b) => a.zIndex - b.zIndex);
  for (const img of sorted) {
    try {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        el.onload = () => resolve();
        el.onerror = () => reject(new Error('Image load failed'));
        el.src = img.dataUrl;
      });
      const crop = img.crop ?? { x: 0, y: 0, w: 1, h: 1 };
      const sx = crop.x * el.naturalWidth;
      const sy = crop.y * el.naturalHeight;
      const sw = Math.max(1, crop.w * el.naturalWidth);
      const sh = Math.max(1, crop.h * el.naturalHeight);

      ctx.save();
      const cx = img.x + img.width * 0.5;
      const cy = img.y + img.height * 0.5;
      ctx.translate(cx, cy);
      if (img.rotation) {
        ctx.rotate((img.rotation * Math.PI) / 180);
      }
      ctx.drawImage(el, sx, sy, sw, sh, -img.width * 0.5, -img.height * 0.5, img.width, img.height);
      ctx.restore();
    } catch {
      // Ignore broken image gracefully
    }
  }
}

export function drawTextBoxes(
  ctx: CanvasRenderingContext2D,
  texts: PageText[],
  isDarkPaper: boolean
): void {
  const sorted = [...texts].sort((a, b) => a.zIndex - b.zIndex);
  for (const txt of sorted) {
    if (!txt.content.trim()) continue;
    const padX = txt.cardStyle === 'tinted' ? 12 : 6;
    const padY = txt.cardStyle === 'tinted' ? 8 : 4;
    ctx.save();
    ctx.font = `${txt.fontSize}px 'DM Sans', system-ui, sans-serif`;
    const lines = wrapCanvasTextLines(ctx, txt.content, Math.max(24, txt.width - padX * 2));
    const lineHeight = txt.fontSize * 1.45;
    const boxH = Math.max(lineHeight + padY * 2, lines.length * lineHeight + padY * 2);

    if (txt.cardStyle === 'tinted') {
      drawRoundedRectPath(ctx, txt.x, txt.y, txt.width, boxH, 8);
      ctx.fillStyle = isDarkPaper ? 'rgba(15, 23, 42, 0.82)' : 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      ctx.strokeStyle = isDarkPaper ? 'rgba(255, 255, 255, 0.12)' : 'rgb(228, 228, 231)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.fillStyle = txt.color;
    ctx.textBaseline = 'top';
    lines.forEach((line, idx) => {
      if (!line) return;
      ctx.fillText(line, txt.x + padX, txt.y + padY + idx * lineHeight + txt.fontSize * 0.15);
    });
    ctx.restore();
  }
}

export function drawStickyNotes(ctx: CanvasRenderingContext2D, stickyNotes: StickyNote[]): void {
  const sorted = [...stickyNotes].sort((a, b) => a.zIndex - b.zIndex);
  for (const note of sorted) {
    const style = STICKY_CANVAS_COLORS[note.color] ?? STICKY_CANVAS_COLORS.amber;
    ctx.save();
    if (note.collapsed) {
      const label = note.content.trim() || 'Sticky Note';
      ctx.font = `600 11px 'DM Sans', system-ui, sans-serif`;
      const pillW = Math.min(180, Math.max(88, ctx.measureText(label).width + 28));
      drawRoundedRectPath(ctx, note.x, note.y, pillW, 28, 8);
      ctx.fillStyle = style.headerBg;
      ctx.fill();
      ctx.strokeStyle = style.border;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = style.text;
      ctx.textBaseline = 'middle';
      ctx.fillText(label, note.x + 12, note.y + 14, pillW - 24);
      ctx.restore();
      continue;
    }

    drawRoundedRectPath(ctx, note.x, note.y, note.width, note.height, 8);
    ctx.fillStyle = style.bg;
    ctx.fill();
    ctx.strokeStyle = style.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = style.headerBg;
    ctx.fillRect(note.x, note.y, note.width, 28);
    ctx.strokeStyle = style.border;
    ctx.beginPath();
    ctx.moveTo(note.x, note.y + 28);
    ctx.lineTo(note.x + note.width, note.y + 28);
    ctx.stroke();

    const bodyText = note.content.trim();
    if (bodyText) {
      ctx.font = `500 13px 'DM Sans', system-ui, sans-serif`;
      const lines = wrapCanvasTextLines(ctx, bodyText, Math.max(24, note.width - 20));
      const lineHeight = 13 * 1.6;
      ctx.fillStyle = style.text;
      ctx.textBaseline = 'top';
      lines.forEach((line, idx) => {
        const py = note.y + 38 + idx * lineHeight;
        if (py + lineHeight > note.y + note.height - 4) return;
        if (line) ctx.fillText(line, note.x + 10, py);
      });
    }
    ctx.restore();
    ctx.restore();
  }
}

export async function captureAnnotatedPageSnapshot(options: {
  page: NotePage;
  cropRect?: SnapshotCropRect;
  desiredDensity?: number;
  renderPdfBackground?: (
    pdfAssetId: string,
    pageIndex: number,
    canvas: HTMLCanvasElement,
    pageWidth: number,
    pixelDensity: number,
    pageHeight: number
  ) => Promise<void>;
}): Promise<SnapshotCaptureResult> {
  const { page, desiredDensity = 2, renderPdfBackground } = options;
  const rawCrop = options.cropRect ?? { x: 0, y: 0, width: page.width, height: page.height };
  const crop = clampSnapshotCropRect(rawCrop, page.width, page.height);
  if (!isValidSnapshotCrop(crop, 2)) {
    throw new Error('Snapshot selection is too small.');
  }

  const { width: outW, height: outH, scale } = computeSnapshotOutputSize(crop, desiredDensity);
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to create offscreen snapshot canvas.');
  }

  const isDarkPaper = page.pdfRef ? false : isDarkPageTheme(page.theme, page.customBgColor);

  // 1. Fill base & draw paper template or PDF page background
  if (page.pdfRef) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
    if (renderPdfBackground) {
      const pdfCanvas = document.createElement('canvas');
      await renderPdfBackground(
        page.pdfRef.pdfAssetId,
        page.pdfRef.pageIndex,
        pdfCanvas,
        page.width,
        scale,
        page.height
      );
      if (pdfCanvas.width > 0 && pdfCanvas.height > 0) {
        ctx.save();
        ctx.setTransform(scale, 0, 0, scale, -crop.x * scale, -crop.y * scale);
        ctx.drawImage(pdfCanvas, 0, 0, page.width, page.height);
        ctx.restore();
      }
    }
  } else {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, -crop.x * scale, -crop.y * scale);
    drawPaperTemplate(ctx, page);
    ctx.restore();
  }

  // 2. Draw placed images & text boxes in cropped page space
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, -crop.x * scale, -crop.y * scale);
  if (page.images.length > 0) {
    await drawPlacedImages(ctx, page.images);
  }
  if (page.texts?.length) {
    drawTextBoxes(ctx, page.texts, isDarkPaper);
  }
  ctx.restore();

  // 3. Draw highlighter strokes with multiply blend mode on light paper
  const highlighterStrokes = page.strokes.filter((s) => s.tool === 'highlighter');
  if (highlighterStrokes.length > 0) {
    const hlCanvas = document.createElement('canvas');
    hlCanvas.width = outW;
    hlCanvas.height = outH;
    const hlCtx = hlCanvas.getContext('2d');
    if (hlCtx) {
      hlCtx.save();
      hlCtx.setTransform(scale, 0, 0, scale, -crop.x * scale, -crop.y * scale);
      for (const stroke of highlighterStrokes) {
        drawStrokeOnCanvas(hlCtx, stroke, false);
      }
      hlCtx.restore();

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = isDarkPaper ? 'source-over' : 'multiply';
      ctx.drawImage(hlCanvas, 0, 0);
      ctx.restore();
    }
  }

  // 4. Draw fountain, ballpoint, and shape ink strokes
  const inkStrokes = page.strokes.filter((s) => s.tool !== 'highlighter');
  if (inkStrokes.length > 0) {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, -crop.x * scale, -crop.y * scale);
    for (const stroke of inkStrokes) {
      drawStrokeOnCanvas(ctx, stroke, false);
    }
    ctx.restore();
  }

  // 5. Draw sticky notes on top (matches PageCanvas layer stacking)
  if (page.stickyNotes?.length) {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, -crop.x * scale, -crop.y * scale);
    drawStickyNotes(ctx, page.stickyNotes);
    ctx.restore();
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode snapshot PNG.'))),
      'image/png'
    );
  });

  return {
    blob,
    dataUrl,
    width: outW,
    height: outH,
    logicalWidth: Math.round(crop.width),
    logicalHeight: Math.round(crop.height),
    crop,
  };
}
