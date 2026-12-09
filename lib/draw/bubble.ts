import { formatValue } from '../format';
import { maxSeriesFor, seriesCount, seriesName, seriesValue } from '../series';
import { DrawCtx, setFont, wrapText, ellipsize, maxWidth, short, widestWord } from './common';
import { drawMeta } from './meta';

/**
 * Bubble matrix: rows down the left, columns along the top on angled leader
 * lines, and a bubble at each crossing sized by area. Uses the same title,
 * caption, source, margins and type as the other charts, and the full color
 * palette. One row or one column can be highlighted.
 */
export const drawBubble = (ctx: DrawCtx) => {
  const { p, s, W, k, m, fg, hi, note } = ctx;
  const bg = s.backgroundColor || '#FFFFFF';
  const meta = drawMeta(ctx);
  const data = s.data || [];
  const n = data.length;
  if (!n) return;

  const cols = Math.min(seriesCount(s), maxSeriesFor('bubble'));
  const highRow = s.highlightedIndex ?? -1;
  const highCol = s.highlightedColumn ?? -1;
  const unitType = s.unitType ?? 'none';
  const fmt = (v: number) => formatValue(v, unitType, s.abbreviateNumbers !== false);
  const values = data.map(r => Array.from({ length: cols }, (_, j) => Math.max(0, seriesValue(r, j))));
  const maxV = Math.max(0, ...values.flat()) || 1;
  const lineW = 2;

  // ── Left: Y title band and row labels ──────────────────────────────────
  const yTitleSize = 30 * k;
  const hasYTitle = s.showYAxisTitle && s.yAxisTitle.trim() !== '';
  const yTitleBand = hasYTitle ? yTitleSize * 1.8 : 0;
  const rowLabelMax = (W - 2 * m) * 0.24;

  // ── Top: column names on 45° leader lines ──────────────────────────────
  // Column spacing depends on the leader length, and the label size on the
  // spacing, so settle them together.
  const names = Array.from({ length: cols }, (_, j) => seriesName(s, j).replace(/\s+/g, ' ').trim());
  const maxColSize = 30 * k;
  const minSize = Math.max(11, 16 * k);
  const availH = meta.bottom - meta.top;
  let colSize = maxColSize;
  let rowSize = 34 * k;
  let rowLines: string[][] = [];
  let colNames = names;
  let d = 0, colPitch = 0, plotLeft = 0, rowLabelW = 0;
  const offset = 18 * k;
  for (let iter = 0; iter < 16; iter++) {
    // Row labels, measured at the current size.
    setFont(p, 'Basel Grotesk', rowSize);
    rowLines = data.map(r => wrapText(p, r.label.replace(/\s+/g, ' ').trim(), rowLabelMax, 2).lines);
    rowLabelW = Math.max(0, ...rowLines.map(l => maxWidth(p, l)));
    plotLeft = m + yTitleBand + rowLabelW + 16 * k;
    // Leaders are capped at a third of the chart height; longer names are shortened.
    setFont(p, 'Basel Grotesk', colSize);
    const maxText = Math.max(4 * colSize, (availH * 0.34) * Math.SQRT2 - offset);
    colNames = names.map(t => ellipsize(p, t, maxText));
    const textW = Math.max(0, ...colNames.map(t => p.textWidth(t)));
    d = (textW + offset) / Math.SQRT2;
    colPitch = (W - m - d - plotLeft) / Math.max(0.5, cols - 0.5);
    // Neighbouring labels sit colPitch / √2 apart, measured across the leaders.
    const fitSize = (colPitch / Math.SQRT2) / 1.35;
    if (fitSize >= colSize || colSize <= minSize) break;
    colSize = Math.max(minSize, fitSize);
  }
  if (colNames.some((t, j) => t !== names[j])) {
    note('Some column names were shortened to fit.', { step: 'data', fix: 'Use shorter column names, or try a taller canvas.', key: 'colnames-trunc' });
  }

  const columnTop = meta.top + d + colSize * 0.9;
  const rowPitch = Math.max(1, (meta.bottom - columnTop) / n);
  const rowY = (i: number) => columnTop + rowPitch * (i + 0.5);
  const colX = (j: number) => plotLeft + colPitch * (j + 0.5);
  const rMax = Math.max(2, 0.46 * Math.min(colPitch, rowPitch));
  const minDot = Math.min(rMax, 4.5 * k);
  const radius = (v: number) => (v <= 0 ? 0 : Math.max(minDot, rMax * Math.sqrt(v / maxV)));

  // Row labels must fit their row; shrink them before breaking words.
  for (let iter = 0; iter < 20; iter++) {
    setFont(p, 'Basel Grotesk', rowSize);
    const bad = data.some((r, i) => widestWord(p, r.label) > rowLabelMax || rowLines[i].length * rowSize * 1.1 > rowPitch * 0.95);
    if (!bad || rowSize <= minSize) break;
    rowSize = Math.max(minSize, rowSize * 0.92);
    rowLines = data.map(r => wrapText(p, r.label.replace(/\s+/g, ' ').trim(), rowLabelMax, 2).lines);
  }
  const maxLines = Math.max(1, Math.min(2, Math.floor((rowPitch * 0.95) / (rowSize * 1.1))));
  setFont(p, 'Basel Grotesk', rowSize);
  const truncated: string[] = [];
  rowLines = data.map(r => {
    const w = wrapText(p, r.label.replace(/\s+/g, ' ').trim(), rowLabelMax, maxLines);
    if (w.truncated) truncated.push(r.label);
    return w.lines;
  });
  if (truncated.length) {
    note(`${truncated.length} row label${truncated.length > 1 ? 's were' : ' was'} shortened to fit (“${short(truncated[0])}”${truncated.length > 1 ? ' and more' : ''}).`,
      { step: 'data', fix: 'Shorten long labels, use fewer rows, or try a taller canvas.', key: 'rowlabel-trunc' });
  }
  if (minSize * 1.1 > rowPitch) {
    note('The rows are too close together for their labels to fit.', { severity: 'error', step: 'data', fix: 'Use fewer rows, or try a taller canvas.', key: 'rows-tight' });
  }

  // ── Value labels: inside big bubbles, beside small ones ────────────────
  const insideSize = 26 * k;
  let outSize = 24 * k;
  if (s.showBarValues) {
    setFont(p, 'Basel Grotesk Mono', outSize);
    const widest = Math.max(...values.flat().map(v => p.textWidth(fmt(v))));
    const room = colPitch * 0.42;
    if (widest > room) outSize = Math.max(10, (outSize * room) / widest);
  }
  const fitsInside = (v: number, r: number) => {
    setFont(p, 'Basel Grotesk Mono', insideSize);
    return p.textWidth(fmt(v)) <= r * 1.75 && insideSize <= r * 1.1;
  };

  // ── Y title ────────────────────────────────────────────────────────────
  const gridBottom = rowY(n - 1);
  if (hasYTitle) {
    p.push();
    p.fill(fg); p.noStroke();
    setFont(p, 'Basel Grotesk Mono', yTitleSize);
    const t = ellipsize(p, s.yAxisTitle.toUpperCase(), gridBottom - rowY(0) + rowPitch);
    if (t !== s.yAxisTitle.toUpperCase()) note('The Y-axis title was shortened to fit.', { step: 'text', key: 'ytitle' });
    p.textAlign(p.CENTER, p.CENTER);
    p.translate(m + yTitleSize * 0.6, (rowY(0) + gridBottom) / 2);
    p.rotate(-p.HALF_PI);
    p.text(t, 0, 0);
    p.pop();
  }

  // ── Grid: row lines, column lines and leaders ──────────────────────────
  p.stroke(fg); p.strokeWeight(lineW);
  for (let i = 0; i < n; i++) p.line(plotLeft, rowY(i), colX(cols - 1), rowY(i));
  for (let j = 0; j < cols; j++) {
    const x = colX(j);
    p.stroke(j === highCol ? hi : fg);
    p.line(x, columnTop, x, gridBottom);
    p.line(x, columnTop, x + d, columnTop - d);
  }

  // ── Column names, along their leaders ──────────────────────────────────
  colNames.forEach((name, j) => {
    p.push();
    p.noStroke(); p.fill(j === highCol ? hi : fg);
    p.translate(colX(j), columnTop);
    p.rotate(-p.QUARTER_PI);
    setFont(p, 'Basel Grotesk', colSize);
    p.textAlign(p.RIGHT, p.BOTTOM);
    p.text(name, d * Math.SQRT2 - 4 * k, -8 * k);
    p.pop();
  });

  // ── Row labels ─────────────────────────────────────────────────────────
  rowLines.forEach((lines, i) => {
    p.noStroke(); p.fill(i === highRow ? hi : fg);
    setFont(p, 'Basel Grotesk', rowSize);
    p.textAlign(p.RIGHT, p.CENTER);
    const lead = rowSize * 1.1;
    lines.forEach((line, l) => p.text(line, plotLeft - 16 * k, rowY(i) + (l - (lines.length - 1) / 2) * lead));
  });

  // ── Bubbles and values ─────────────────────────────────────────────────
  values.forEach((row, i) => row.forEach((v, j) => {
    const x = colX(j), y = rowY(i);
    const r = radius(v);
    const color = i === highRow || j === highCol ? hi : fg;
    if (r > 0) { p.noStroke(); p.fill(color); p.ellipse(x, y, r * 2, r * 2); }
    if (!s.showBarValues) return;
    p.noStroke();
    if (r > 0 && fitsInside(v, r)) {
      p.fill(bg);
      setFont(p, 'Basel Grotesk Mono', insideSize);
      p.textAlign(p.CENTER, p.CENTER);
      p.text(fmt(v), x, y);
    } else {
      p.fill(color);
      setFont(p, 'Basel Grotesk Mono', outSize);
      p.textAlign(p.LEFT, p.BOTTOM);
      const off = Math.max(r * 0.72, 3 * k) + 6 * k;
      p.text(fmt(v), x + off, y - off * 0.55);
    }
  }));
};
