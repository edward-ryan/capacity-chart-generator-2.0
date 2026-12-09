import { cleanNumber, formatValue } from '../format';
import { highlightColor, maxSeriesFor, seriesCount, seriesName, seriesValue } from '../series';
import { DrawCtx, setFont, wrapText, ellipsize, maxWidth, short, widestWord } from './common';
import { drawMeta } from './meta';
import { niceStep } from './bar';

const BLACK = '#000000';

export interface BarStyle { color: string; hatched: boolean }

/**
 * Grouped bar styles, in order: the starred series in the highlight color,
 * then hatched black, then solid black.
 */
export const groupedStyles = (count: number, highlighted: number, hi: string): BarStyle[] => {
  const pool: BarStyle[] = [{ color: BLACK, hatched: true }, { color: BLACK, hatched: false }];
  const out: BarStyle[] = [];
  let next = 0;
  for (let j = 0; j < count; j++) out.push(j === highlighted ? { color: hi, hatched: false } : pool[next++ % pool.length]);
  return out;
};

/** Bullet styles: the main measure is a solid bar, the comparison is hatched. */
export const bulletStyles = (): BarStyle[] => [{ color: BLACK, hatched: false }, { color: BLACK, hatched: true }];

/** Vertical tick marks from x0 to x1, ending exactly on x1. */
const hatch = (p: any, x0: number, x1: number, cy: number, h: number, spacing: number, weight: number, color: string) => {
  const len = x1 - x0;
  if (len <= weight) return;
  const count = Math.max(1, Math.round(len / spacing));
  const sp = len / count;
  p.push();
  p.stroke(color); p.strokeWeight(weight); p.strokeCap(p.SQUARE);
  for (let j = 1; j <= count; j++) {
    const x = x0 + j * sp - weight / 2;
    p.line(x, cy - h / 2, x, cy + h / 2);
  }
  p.pop();
};

/**
 * Bullet chart and grouped bar chart. Both are horizontal bars with
 * categories on the left and the value axis along the bottom, and use the
 * same title, caption, source, margins and axis type as the other charts.
 * Always on white; only the highlight color can change.
 */
export const drawHorizontal = (ctx: DrawCtx) => {
  const { p, s, W, k, m, note } = ctx;
  const fg = BLACK;
  const meta = drawMeta({ ...ctx, fg });
  const data = s.data || [];
  const n = data.length;
  if (!n) return;

  const isBullet = s.chartType === 'bullet';
  const count = isBullet ? 2 : Math.min(seriesCount(s), maxSeriesFor('grouped'));
  const hi = highlightColor(s);
  const highRow = isBullet ? s.highlightedIndex ?? -1 : -1;
  const highSeries = isBullet ? -1 : Math.min(Math.max(0, s.highlightedIndex ?? 0), count - 1);
  const styles = isBullet ? bulletStyles() : groupedStyles(count, highSeries, hi);
  const unitType = s.unitType ?? 'none';
  const fmt = (v: number) => formatValue(v, unitType, s.abbreviateNumbers !== false);
  const hatchWeight = Math.max(2, 3 * k);

  // ── Legend: left-aligned rows above the plot ───────────────────────────
  let plotTop = meta.top;
  const legendSize = 30 * k;
  {
    setFont(p, 'Basel Grotesk Mono', legendSize);
    const sw = legendSize * 0.9, swGap = 16 * k, itemGap = 56 * k;
    const maxW = W - 2 * m;
    const items = styles.map((st, j) => {
      const name = ellipsize(p, seriesName(s, j).toUpperCase(), maxW * 0.6);
      return { st, name, w: sw + swGap + p.textWidth(name) };
    });
    const rows: (typeof items)[] = [[]];
    let rowW = 0;
    items.forEach(it => {
      const add = (rows[rows.length - 1].length ? itemGap : 0) + it.w;
      if (rowW + add > maxW && rows[rows.length - 1].length) { rows.push([it]); rowW = it.w; }
      else { rows[rows.length - 1].push(it); rowW += add; }
    });
    const rowH = legendSize * 1.6;
    rows.forEach((row, r) => {
      let x = m;
      const cy = plotTop + r * rowH + legendSize * 0.5;
      row.forEach(it => {
        if (it.st.hatched) hatch(p, x - sw / 6, x + sw, cy, sw, sw / 3.5, hatchWeight, it.st.color);
        else { p.noStroke(); p.fill(it.st.color); p.rect(x, cy - sw / 2, sw, sw); }
        p.noStroke(); p.fill(fg); setFont(p, 'Basel Grotesk Mono', legendSize); p.textAlign(p.LEFT, p.CENTER);
        p.text(it.name, x + sw + swGap, cy);
        x += it.w + itemGap;
      });
    });
    plotTop += rows.length * rowH + 48 * k;
  }

  // ── Value scale (starts at 0, like the other charts) ───────────────────
  const allValues = data.flatMap(r => Array.from({ length: count }, (_, j) => seriesValue(r, j)));
  const rawMax = Math.max(0, ...allValues) || 1;
  const step = niceStep(rawMax, s.yAxisDensity);
  let steps = Math.ceil(rawMax / step - 1e-9);
  if (steps % 2 !== 0) steps += 1;
  let roundedMax = cleanNumber(steps * step);
  // Shares of respondents read best on a full 0–100% scale, as in the guidelines.
  if (unitType === 'percent' && rawMax <= 100 && (roundedMax > 100 || rawMax >= 50)) {
    steps = Math.round(100 / step);
    // An even number of steps, so "every other" labelling still ends on 100%.
    if (steps % 2 !== 0) steps *= 2;
    roundedMax = 100;
  }
  const stepNow = roundedMax / steps;
  const tickValue = (i: number) => cleanNumber(i * stepNow);

  // ── Bottom: X title, axis numbers, ticks ───────────────────────────────
  let bottom = meta.bottom;
  const hasXTitle = s.showXAxisLabel && s.xAxisLabel.trim() !== '';
  const xTitleSize = 30 * k;
  const numSize = 30 * k;
  const majorLen = 36 * k;
  const minorLen = 20 * k;
  let xTitleLines: string[] = [];
  let xTitleY = 0;
  if (hasXTitle) {
    setFont(p, 'Basel Grotesk Mono', xTitleSize);
    // Wrapped to the full width now, re-wrapped to the plot width once it's known.
    xTitleLines = wrapText(p, s.xAxisLabel.toUpperCase(), W - 2 * m, 2).lines;
    xTitleY = bottom - xTitleLines.length * xTitleSize * 1.2;
    bottom = xTitleY - 30 * k;
  }
  const numTop = bottom - (s.showYAxisLabels ? numSize * 1.2 : 0);
  const axisY = numTop - (s.showYAxisLabels ? 14 * k : 0) - majorLen;
  const regionTop = plotTop;
  const regionBottom = axisY - 24 * k;
  const regionH = Math.max(1, regionBottom - regionTop);
  const pitch = regionH / n;

  // ── Bar sizes ──────────────────────────────────────────────────────────
  let barT: number, bandH: number, gapT = 0;
  if (isBullet) {
    barT = Math.min(pitch * 0.24, 40 * k);
    bandH = Math.min(pitch * 0.72, barT * 3.2);
  } else {
    barT = Math.min((pitch * 0.66) / (count + (count - 1) * 0.6), 40 * k);
    gapT = barT * 0.6;
    bandH = count * barT + (count - 1) * gapT;
  }
  const hatchSpacing = Math.max(hatchWeight * 2.8, Math.min(14 * k, Math.max(8 * k, barT * 0.5)));

  // ── Category labels: sized to the row, shrunk before breaking words ────
  const labelColMax = (W - 2 * m) * 0.32;
  const rowRoom = isBullet ? pitch * 0.92 : Math.max(bandH, pitch * 0.8);
  const minSize = Math.max(11, 16 * k);
  let labelSize = 34 * k;
  let labelLines: string[][] = [];
  for (let iter = 0; iter < 20; iter++) {
    setFont(p, 'Basel Grotesk', labelSize);
    let bad = false;
    labelLines = data.map(d => {
      const w = wrapText(p, d.label.replace(/\s+/g, ' ').trim(), labelColMax, 2);
      if (w.truncated || widestWord(p, d.label) > labelColMax || w.lines.length * labelSize * 1.1 > rowRoom) bad = true;
      return w.lines;
    });
    if (!bad || labelSize <= minSize) break;
    labelSize = Math.max(minSize, labelSize * 0.92);
  }
  if (minSize * 1.1 > rowRoom) {
    note(`The ${isBullet ? 'rows' : 'groups'} are too close together for their labels to fit.`,
      { severity: 'error', step: 'data', fix: `Use fewer ${isBullet ? 'rows' : 'groups'}, or try a taller canvas.`, key: 'rows-tight' });
  }
  // At the smallest size, keep only the lines that fit the row.
  const maxLines = Math.max(1, Math.min(2, Math.floor(rowRoom / (labelSize * 1.1))));
  const truncated: string[] = [];
  setFont(p, 'Basel Grotesk', labelSize);
  labelLines = data.map(d => {
    const w = wrapText(p, d.label.replace(/\s+/g, ' ').trim(), labelColMax, maxLines);
    if (w.truncated) truncated.push(d.label);
    return w.lines;
  });
  if (truncated.length) {
    note(`${truncated.length} label${truncated.length > 1 ? 's were' : ' was'} shortened to fit (“${short(truncated[0])}”${truncated.length > 1 ? ' and more' : ''}).`,
      { step: 'data', fix: 'Shorten long labels, use fewer rows, or try a taller canvas.', key: 'ylabel-trunc' });
  }
  const labelColW = Math.max(0, ...labelLines.map(l => maxWidth(p, l)));
  const plotLeft = m + labelColW + 28 * k;

  // ── Axis numbers: every other tick, or start and end ───────────────────
  setFont(p, 'Basel Grotesk Mono', numSize);
  const lastW = s.showYAxisLabels ? p.textWidth(fmt(roundedMax)) : 0;
  const plotRight = W - m - lastW / 2;
  const xAt = (v: number) => plotLeft + (Math.max(0, v) / roundedMax) * (plotRight - plotLeft);
  const tickX = (i: number) => xAt(tickValue(i));
  let labelled = Array.from({ length: steps + 1 }, (_, i) => i).filter(i =>
    s.yAxisLabelMode === 'startEnd' ? i === 0 || i === steps : i % 2 === 0);
  const fitsNums = (idx: number[]) => idx.every((i, a) => a === 0 ||
    tickX(i) - p.textWidth(fmt(tickValue(i))) / 2 >= tickX(idx[a - 1]) + p.textWidth(fmt(tickValue(idx[a - 1]))) / 2 + 20 * k);
  if (s.showYAxisLabels && !fitsNums(labelled)) {
    labelled = [0, steps];
    note('Some axis numbers are hidden so they don’t overlap.', { step: 'style', key: 'xnums-thinned' });
  }

  // ── Ticks, axis line and numbers ───────────────────────────────────────
  p.stroke(fg); p.strokeWeight(2);
  for (let i = 1; i <= steps; i++) {
    const major = labelled.includes(i);
    p.line(tickX(i), axisY, tickX(i), axisY + (major ? majorLen : minorLen));
  }
  p.line(plotLeft, regionTop - 10 * k, plotLeft, axisY + majorLen);
  if (s.showYAxisLabels) {
    p.noStroke(); p.fill(fg); setFont(p, 'Basel Grotesk Mono', numSize); p.textAlign(p.CENTER, p.TOP);
    labelled.forEach(i => p.text(fmt(tickValue(i)), tickX(i), numTop));
  }

  // ── Rows ───────────────────────────────────────────────────────────────
  data.forEach((row, i) => {
    const cy = regionTop + pitch * (i + 0.5);
    const rowHi = i === highRow;
    const labelColor = rowHi ? hi : fg;

    if (isBullet) {
      const color = rowHi ? hi : fg;
      // Comparison first, so the main bar sits on top of its ticks.
      hatch(p, plotLeft, xAt(seriesValue(row, 1)), cy, bandH, hatchSpacing, hatchWeight, color);
      const x1 = xAt(seriesValue(row, 0));
      if (x1 > plotLeft) { p.noStroke(); p.fill(color); p.rect(plotLeft, cy - barT / 2, x1 - plotLeft, barT); }
    } else {
      const top = cy - bandH / 2;
      styles.forEach((st, j) => {
        const by = top + j * (barT + gapT) + barT / 2;
        const x1 = xAt(seriesValue(row, j));
        if (st.hatched) hatch(p, plotLeft, x1, by, barT, hatchSpacing, hatchWeight, st.color);
        else if (x1 > plotLeft) { p.noStroke(); p.fill(st.color); p.rect(plotLeft, by - barT / 2, x1 - plotLeft, barT); }
      });
    }

    const lines = labelLines[i];
    const lead = labelSize * 1.1;
    p.noStroke(); p.fill(labelColor); setFont(p, 'Basel Grotesk', labelSize); p.textAlign(p.RIGHT, p.CENTER);
    lines.forEach((line, j) => p.text(line, plotLeft - 28 * k, cy + (j - (lines.length - 1) / 2) * lead));
  });

  if (hasXTitle) {
    p.noStroke(); p.fill(fg);
    setFont(p, 'Basel Grotesk Mono', xTitleSize);
    const w = wrapText(p, s.xAxisLabel.toUpperCase(), W - m - plotLeft, xTitleLines.length);
    if (w.truncated) note('The X-axis title was shortened to fit.', { step: 'text', key: 'xtitle' });
    p.textAlign(p.LEFT, p.TOP);
    w.lines.forEach((line, j) => p.text(line, plotLeft, xTitleY + j * xTitleSize * 1.2));
  }
};
