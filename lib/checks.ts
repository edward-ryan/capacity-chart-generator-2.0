import { ChartSettings, CheckIssue } from '../types';
import { getCanvasDimensions } from './chartTypes';
import { cleanNumber, formatPlain } from './format';
import { drawChart } from './draw';
import { createMockP5, TextRecord } from './draw/mockP5';
import { short } from './draw/common';
import { assessCurrent, STACKED_ROUNDING_MAX } from './chartFit';
import { chartInfo } from './chartTypes';
import { isMultiSeries, seriesCount, seriesValue } from './series';

type Pt = [number, number];

/** Label given to a row added by a one-click fix, until the person names it. */
export const PLACEHOLDER_LABEL = 'EDIT LABEL HERE';

/** How far two convex shapes overlap (0 if they don't). Separating axis test. */
const penetration = (a: Pt[], b: Pt[]): number => {
  let min = Infinity;
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % poly.length];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ax = -(y2 - y1) / len, ay = (x2 - x1) / len;
      const proj = (pts: Pt[]) => pts.map(([x, y]) => x * ax + y * ay);
      const pa = proj(a), pb = proj(b);
      const o = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
      if (o <= 0) return 0;
      min = Math.min(min, o);
    }
  }
  return min;
};

const rectQuad = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

/** Checks the data itself: totals, empty rows, values the chart can't show. */
const dataChecks = (s: ChartSettings): CheckIssue[] => {
  const issues: CheckIssue[] = [];
  const data = s.data || [];
  if (!data.length) {
    issues.push({ id: 'no-data', severity: 'error', message: 'There’s no data yet.', fix: 'Add rows, paste from a spreadsheet or import a CSV.', step: 'data' });
    return issues;
  }
  if (data.some(d => d.value < 0 || (isMultiSeries(s.chartType) && (d.more || []).some(v => v < 0)))) {
    issues.push({ id: 'negative', severity: 'error', message: 'Some values are negative. This chart can’t show negative values, so they’re drawn as 0.', fix: 'Check the values in the data step.', step: 'data' });
  }
  if (data.some(d => d.label.trim() === PLACEHOLDER_LABEL)) {
    issues.push({ id: 'placeholder-label', severity: 'warning', message: `A row is still labelled “${PLACEHOLDER_LABEL}”.`, fix: 'Rename it in the data step.', step: 'data' });
  }
  if (data.some(d => !d.label.trim())) {
    issues.push({ id: 'empty-label', severity: 'warning', message: 'Some rows have no label.', fix: 'Add a label to every row.', step: 'data' });
  }
  if (s.chartType === 'stacked') {
    const total = cleanNumber(data.reduce((a, d) => a + Math.max(0, d.value), 0));
    if (total > STACKED_ROUNDING_MAX + 0.0001) {
      issues.push({ id: 'over-100', severity: 'error', message: `Values add up to ${formatPlain(total)}%. A horizontal stacked bar chart can only show up to 100%.`, fix: 'Check the values, or use a varied width bar to compare them.', step: 'data' });
    } else if (total > 100.0001) {
      issues.push({ id: 'rounding-100', severity: 'adjusted', message: `Values add up to ${formatPlain(total)}%, probably from rounding, so the bar is scaled to fit.`, fix: 'If the shares should add up to exactly 100%, check the values.', step: 'data' });
    } else if (total < 99.9999 && total > 0) {
      issues.push({ id: 'under-100', severity: 'warning', message: `Values add up to ${formatPlain(total)}%, so ${formatPlain(cleanNumber(100 - total))}% of the bar is left empty.`, fix: 'Add the missing share as its own row, such as “Other”.', step: 'data' });
    } else if (total === 0) {
      issues.push({ id: 'all-zero', severity: 'error', message: 'All values are 0, so there’s nothing to draw.', step: 'data' });
    }
    if (data.length > 10) issues.push({ id: 'too-many', severity: 'warning', message: `${data.length} segments is a lot for one bar. Small shares get hard to read.`, fix: 'Group the smallest shares into “Other”.', step: 'data' });
  }
  if (s.chartType === 'donut') {
    const v = data[0].value;
    if (v > 100 || v < 0) issues.push({ id: 'donut-range', severity: 'error', message: `A donut shows a value out of 100%, but this one is ${formatPlain(v)}%.`, fix: 'Check the value.', step: 'data' });
    if (data.length > 1) issues.push({ id: 'donut-rows', severity: 'warning', message: `A donut shows only the first row. The other ${data.length - 1} are kept in case you switch chart type.`, step: 'data' });
  }
  if (s.chartType === 'bullet' || s.chartType === 'grouped') {
    const count = s.chartType === 'bullet' ? 2 : Math.min(3, seriesCount(s));
    if (data.every(d => Array.from({ length: count }, (_, j) => seriesValue(d, j)).every(v => v === 0))) issues.push({ id: 'all-zero', severity: 'warning', message: 'All values are 0.', step: 'data' });
  }
  if (s.chartType === 'bar') {
    if (data.every(d => d.value === 0)) issues.push({ id: 'all-zero', severity: 'warning', message: 'All values are 0.', step: 'data' });
    if (data.length > 16) issues.push({ id: 'too-many', severity: 'warning', message: `${data.length} bars is a lot. Labels get small and hard to read.`, fix: 'Try a wider canvas, or show fewer categories.', step: 'data' });
  }
  return issues;
};

/**
 * Draws the chart off screen and measures the result: text off the canvas,
 * text on top of other text, and text on top of bars. Automatic
 * adjustments made while drawing are listed too.
 */
export const runChecks = (s: ChartSettings): CheckIssue[] => {
  let issues = dataChecks(s);
  const fit = assessCurrent(s);
  if (fit.level === 'blocked') {
    // One clear message replaces the overlapping data errors.
    issues = issues.filter(i => !['over-100', 'donut-range', 'donut-rows', 'negative'].includes(i.id));
    issues.unshift({
      id: 'fit', severity: 'error', step: 'chart',
      message: `This data doesn’t fit a ${chartInfo(s.chartType).name.toLowerCase()}. ${fit.reason}`,
      fix: fit.canConvert ? 'Convert the values to % of total, or switch chart type.' : 'Switch chart type, or change the data.',
    });
  }
  const { width: W, height: H } = getCanvasDimensions(s);
  const p = createMockP5(W, H);
  const notes = new Map<string, CheckIssue>();
  drawChart(p, s, (message, opts) => {
    const id = 'adj-' + (opts?.key || message);
    if (!notes.has(id)) notes.set(id, { id, severity: opts?.severity ?? 'adjusted', message, fix: opts?.fix, step: opts?.step });
  });

  const texts: TextRecord[] = p.records.texts;
  const rects = p.records.rects;
  const tol = 2;

  const offCanvas = texts.filter(t => t.quad.some(([x, y]) => x < -tol || y < -tol || x > W + tol || y > H + tol));
  offCanvas.slice(0, 3).forEach((t, i) => issues.push({
    id: `off-${i}`, severity: 'error', message: `“${short(t.str)}” runs off the canvas.`,
    fix: 'Shorten the text, or try a larger canvas.', step: 'text',
  }));

  const overlaps: string[] = [];
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (penetration(texts[i].quad, texts[j].quad) > tol) overlaps.push(`“${short(texts[i].str, 20)}” overlaps “${short(texts[j].str, 20)}”.`);
    }
  }
  overlaps.slice(0, 3).forEach((msg, i) => issues.push({ id: `overlap-${i}`, severity: 'error', message: msg, fix: 'Shorten labels, use fewer rows, or try a larger canvas.', step: 'data' }));
  if (overlaps.length > 3) issues.push({ id: 'overlap-more', severity: 'error', message: `${overlaps.length - 3} more pieces of text overlap.`, step: 'data' });

  const onBars: string[] = [];
  texts.forEach(t => {
    if (rects.some((r: any) => penetration(t.quad, rectQuad(r.x, r.y, r.w, r.h)) > tol)) onBars.push(t.str);
  });
  onBars.slice(0, 2).forEach((str, i) => issues.push({ id: `onbar-${i}`, severity: 'error', message: `“${short(str)}” sits on top of a bar.`, fix: 'Shorten the text, or try a larger canvas.', step: 'text' }));

  return [...issues, ...notes.values()];
};

export const summarize = (issues: CheckIssue[]) => ({
  errors: issues.filter(i => i.severity === 'error').length,
  warnings: issues.filter(i => i.severity === 'warning').length,
  adjusted: issues.filter(i => i.severity === 'adjusted').length,
});
