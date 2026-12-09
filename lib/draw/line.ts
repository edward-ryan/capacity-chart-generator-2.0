import { cleanNumber, formatValue } from '../format';
import { LINE_HIGHLIGHTS, seriesCount, seriesName, seriesValue } from '../series';
import { DrawCtx, setFont, wrapText, ellipsize, short } from './common';
import { drawMeta } from './meta';
import { niceStep } from './bar';

const BLACK = '#000000';
const GREY = '#767676'; // 4.5:1 on white
const GRID = '#D9D9D9';

export interface LineStyle { color: string; dashed: boolean }

/**
 * Series styles, in order: the highlighted series in the highlight color,
 * then black, then grey, then dashed highlight, then dashed black.
 * Every line uses the same weight.
 */
export const lineStyles = (count: number, highlighted: number, hi: string): LineStyle[] => {
  const pool: LineStyle[] = [
    { color: BLACK, dashed: false },
    { color: GREY, dashed: false },
    { color: hi, dashed: true },
    { color: BLACK, dashed: true },
  ];
  const out: LineStyle[] = [];
  let next = 0;
  for (let j = 0; j < count; j++) out.push(j === highlighted ? { color: hi, dashed: false } : pool[next++]);
  return out;
};

/**
 * Time series line chart. Uses the same title, caption, source, margins and
 * Y-axis treatment as the other charts. Always on white; only the
 * highlighted line's color can change.
 */
export const drawLine = (ctx: DrawCtx) => {
  const { p, s, W, k, m, note } = ctx;
  const fg = BLACK;
  const meta = drawMeta({ ...ctx, fg });
  const data = s.data || [];
  const n = data.length;
  if (!n) return;

  const count = seriesCount(s);
  const highlighted = Math.min(Math.max(0, s.highlightedIndex ?? 0), count - 1);
  const hi = LINE_HIGHLIGHTS.some(c => c.hex === s.lineHighlightColor) ? s.lineHighlightColor! : LINE_HIGHLIGHTS[0].hex;
  const styles = lineStyles(count, highlighted, hi);
  const unitType = s.unitType ?? 'none';
  const fmt = (v: number) => formatValue(v, unitType, s.abbreviateNumbers !== false);
  const weight = 6 * k;
  const dash = [18 * k, 12 * k];

  // ── Legend: right-aligned rows above the plot ──────────────────────────
  let plotTop = meta.top;
  const legendSize = 30 * k;
  if (count > 1) {
    setFont(p, 'Basel Grotesk', legendSize);
    const swatchW = 60 * k, swatchGap = 14 * k, itemGap = 48 * k;
    const maxW = W - 2 * m;
    const items = styles.map((st, j) => {
      const name = ellipsize(p, seriesName(s, j), maxW * 0.5);
      return { st, name, w: swatchW + swatchGap + p.textWidth(name) };
    });
    const rows: (typeof items)[] = [[]];
    let rowW = 0;
    items.forEach(it => {
      const add = (rows[rows.length - 1].length ? itemGap : 0) + it.w;
      if (rowW + add > maxW && rows[rows.length - 1].length) { rows.push([it]); rowW = it.w; }
      else { rows[rows.length - 1].push(it); rowW += add; }
    });
    const rowH = legendSize * 1.5;
    rows.forEach((row, r) => {
      const total = row.reduce((a, it, i) => a + it.w + (i ? itemGap : 0), 0);
      let x = W - m - total;
      const cy = plotTop + r * rowH + legendSize * 0.5;
      row.forEach(it => {
        p.push();
        p.stroke(it.st.color); p.strokeWeight(weight); p.strokeCap(p.SQUARE);
        p.drawingContext?.setLineDash?.(it.st.dashed ? [dash[0] * 0.6, dash[1] * 0.6] : []);
        p.line(x, cy, x + swatchW, cy);
        p.pop();
        p.noStroke(); p.fill(fg); setFont(p, 'Basel Grotesk', legendSize); p.textAlign(p.LEFT, p.CENTER);
        p.text(it.name, x + swatchW + swatchGap, cy);
        x += it.w + itemGap;
      });
    });
    plotTop += rows.length * rowH + 40 * k;
  }

  // ── Y scale (starts at 0, like the other charts) ───────────────────────
  const allValues = data.flatMap(r => Array.from({ length: count }, (_, j) => seriesValue(r, j)));
  const rawMax = Math.max(0, ...allValues) || 1;
  const yStep = niceStep(rawMax, s.yAxisDensity);
  const steps = Math.max(1, Math.ceil(rawMax / yStep - 1e-9));
  const roundedMax = cleanNumber(steps * yStep);
  const tickValue = (i: number) => cleanNumber(i * yStep);

  const yLabelSize = 30 * k;
  setFont(p, 'Basel Grotesk Mono', yLabelSize);
  let maxTickW = 0;
  if (s.showYAxisLabels) for (let i = 0; i <= steps; i++) maxTickW = Math.max(maxTickW, p.textWidth(fmt(tickValue(i))));
  const hasYTitle = s.showYAxisTitle && s.yAxisTitle.trim() !== '';
  const yTitleBand = hasYTitle ? yLabelSize * 1.8 : 0;
  const labelRightEdgeX = m + yTitleBand + maxTickW;
  const plotLeft = labelRightEdgeX + (maxTickW ? 25 * k : 0);
  const plotRight = W - m;

  // ── X title and labels at the bottom ───────────────────────────────────
  let bottom = meta.bottom;
  const hasXTitle = s.showXAxisLabel && s.xAxisLabel.trim() !== '';
  const xTitleSize = 30 * k;
  let xTitleLines: string[] = [];
  let xTitleY = 0;
  if (hasXTitle) {
    setFont(p, 'Basel Grotesk Mono', xTitleSize);
    const w = wrapText(p, s.xAxisLabel.toUpperCase(), plotRight - plotLeft, 2);
    if (w.truncated) note('The X-axis title was shortened to fit.', { step: 'text', key: 'xtitle' });
    xTitleLines = w.lines;
    xTitleY = bottom - xTitleLines.length * xTitleSize * 1.2;
    bottom = xTitleY - 30 * k;
  }
  const xLabelSize = 32 * k;
  const axisY = bottom - xLabelSize * 1.2 - 20 * k;
  const plotH = Math.max(1, axisY - plotTop);
  const xAt = (i: number) => (n === 1 ? (plotLeft + plotRight) / 2 : plotLeft + (i * (plotRight - plotLeft)) / (n - 1));
  const yAt = (v: number) => axisY - (Math.max(0, v) / roundedMax) * plotH;

  // ── Y title ────────────────────────────────────────────────────────────
  if (hasYTitle) {
    p.push();
    p.fill(fg); p.noStroke();
    setFont(p, 'Basel Grotesk Mono', yLabelSize);
    const t = ellipsize(p, s.yAxisTitle.toUpperCase(), plotH);
    if (t !== s.yAxisTitle.toUpperCase()) note('The Y-axis title was shortened to fit.', { step: 'text', key: 'ytitle' });
    p.textAlign(p.CENTER, p.CENTER);
    p.translate(m + yLabelSize * 0.6, (axisY + plotTop) / 2);
    p.rotate(-p.HALF_PI);
    p.text(t, 0, 0);
    p.pop();
  }

  // ── Rule lines and Y labels (thinned on short charts) ──────────────────
  const stepGap = plotH / steps;
  const divisors = Array.from({ length: steps }, (_, d) => d + 1).filter(d => steps % d === 0);
  const stride = divisors.find(d => stepGap * d >= yLabelSize * 1.6) ?? steps;
  setFont(p, 'Basel Grotesk Mono', yLabelSize);
  for (let i = 0; i <= steps; i += stride) {
    const y = yAt(tickValue(i));
    if (i > 0) { p.stroke(GRID); p.strokeWeight(2); p.line(plotLeft, y, plotRight, y); }
    if (s.showYAxisLabels) { p.noStroke(); p.fill(fg); p.textAlign(p.RIGHT, p.CENTER); p.text(fmt(tickValue(i)), labelRightEdgeX, y - 1); }
  }
  p.stroke(fg); p.strokeWeight(2);
  p.line(plotLeft, axisY, plotRight, axisY);

  // ── X labels: as many as fit, always first and last ────────────────────
  setFont(p, 'Basel Grotesk', xLabelSize);
  const labels = data.map(d => d.label.replace(/\s+/g, ' ').trim());
  const widths = labels.map(l => p.textWidth(l));
  const gap = 28 * k;
  const placeAt = (i: number) => {
    const half = widths[i] / 2;
    return Math.min(Math.max(xAt(i), m + half), W - m - half);
  };
  const fits = (idx: number[]) => idx.every((i, a) => a === 0 || placeAt(i) - widths[i] / 2 >= placeAt(idx[a - 1]) + widths[idx[a - 1]] / 2 + gap);
  let shown: number[] = [];
  for (let stride = 1; stride <= n; stride++) {
    const idx: number[] = [];
    for (let i = 0; i < n; i += stride) idx.push(i);
    if (idx[idx.length - 1] !== n - 1) {
      // Make room for the last label by dropping the one before it if needed.
      if (n > 1 && !fits([...idx, n - 1])) idx.pop();
      idx.push(n - 1);
    }
    if (fits(idx) || stride === n) { shown = idx; break; }
  }
  if (shown.length < n) note(`Some X labels are hidden so they don’t overlap (${shown.length} of ${n} shown).`, { step: 'data', key: 'xlabels-thinned' });
  p.noStroke(); p.fill(fg); p.textAlign(p.CENTER, p.TOP);
  shown.forEach(i => p.text(labels[i], placeAt(i), axisY + 20 * k));

  // ── Lines: others first, highlighted on top ────────────────────────────
  const order = Array.from({ length: count }, (_, j) => j).filter(j => j !== highlighted).concat([highlighted]);
  for (const j of order) {
    const st = styles[j];
    p.push();
    p.noFill(); p.stroke(st.color); p.strokeWeight(weight);
    p.strokeJoin(p.ROUND); p.strokeCap(p.ROUND);
    p.drawingContext?.setLineDash?.(st.dashed ? dash : []);
    if (n === 1) {
      p.line(xAt(0) - 8 * k, yAt(seriesValue(data[0], j)), xAt(0) + 8 * k, yAt(seriesValue(data[0], j)));
    } else {
      p.beginShape();
      data.forEach((row, i) => p.vertex(xAt(i), yAt(seriesValue(row, j))));
      p.endShape();
    }
    p.pop();
  }

  if (hasXTitle) {
    p.noStroke(); p.fill(fg);
    setFont(p, 'Basel Grotesk Mono', xTitleSize);
    p.textAlign(p.LEFT, p.TOP);
    xTitleLines.forEach((line, j) => p.text(line, plotLeft, xTitleY + j * xTitleSize * 1.2));
  }
  void short;
};
