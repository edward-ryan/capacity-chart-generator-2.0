import { cleanNumber, formatValue } from '../format';
import { DrawCtx, setFont, wrapText, ellipsize, maxWidth, short, widestWord } from './common';
import { drawMeta } from './meta';

const niceStep = (maxValue: number, density: number) => {
  const targetTicks = density === 0 ? 3 : density === 2 ? 10 : 6;
  const rawStep = maxValue / targetTicks;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let step;
  if (normalized < 1.5) step = 1;
  else if (normalized < 2.5) step = 2;
  else if (normalized < 4) step = 2.5;
  else if (normalized < 7.5) step = 5;
  else step = 10;
  return cleanNumber(step * magnitude);
};

/** Varied width bar chart. Every size is fitted to the space, so text never runs into bars or off the canvas. */
export const drawBar = (ctx: DrawCtx) => {
  const { p, s, W, k, m, fg, hi, note } = ctx;
  const meta = drawMeta(ctx);
  const data = s.data || [];
  const n = data.length;
  if (!n) return;

  const unitType = s.unitType ?? 'none';
  const fmt = (v: number) => formatValue(v, unitType, s.abbreviateNumbers !== false);

  // ── Y scale ────────────────────────────────────────────────────────────
  const rawMax = Math.max(0, ...data.map(d => d.value)) || 1;
  const yStep = niceStep(rawMax, s.yAxisDensity);
  let steps = Math.ceil(rawMax / yStep - 1e-9);
  if (steps % 2 !== 0) steps += 1;
  let roundedMax = cleanNumber(steps * yStep);
  if (unitType === 'percent' && rawMax >= 60 && rawMax <= 100 && roundedMax > 100) {
    steps = Math.floor(100 / yStep);
    roundedMax = cleanNumber(steps * yStep);
  }
  const tickValue = (i: number) => cleanNumber(i * yStep);
  const showTick = (i: number) => (s.yAxisLabelMode === 'startEnd' ? i === 0 || i === steps : i % 2 === 0);

  const yLabelSize = 30 * k;
  setFont(p, 'Basel Grotesk Mono', yLabelSize);
  let maxTickW = 0;
  if (s.showYAxisLabels) {
    for (let i = 0; i <= steps; i++) if (showTick(i)) maxTickW = Math.max(maxTickW, p.textWidth(fmt(tickValue(i))));
  }

  const hasYTitle = s.showYAxisTitle && s.yAxisTitle.trim() !== '';
  const yTitleBand = hasYTitle ? yLabelSize * 1.8 : 0;
  const labelRightEdgeX = m + yTitleBand + maxTickW;
  const chartLeftStart = labelRightEdgeX + (maxTickW ? 25 * k : 0);

  // ── X title at the bottom of the chart area ────────────────────────────
  let bottom = meta.bottom;
  const hasXTitle = s.showXAxisLabel && s.xAxisLabel.trim() !== '';
  const xTitleSize = 30 * k;
  let xTitleLines: string[] = [];
  let xTitleY = 0;
  if (hasXTitle) {
    setFont(p, 'Basel Grotesk Mono', xTitleSize);
    const wrapped = wrapText(p, s.xAxisLabel.toUpperCase(), W - m - chartLeftStart, 2);
    if (wrapped.truncated) note('The X-axis title was shortened to fit.', { step: 'text', key: 'xtitle' });
    xTitleLines = wrapped.lines;
    const h = xTitleLines.length * xTitleSize * 1.2;
    xTitleY = bottom - h;
    bottom = xTitleY - 30 * k;
  }

  // ── Horizontal units ───────────────────────────────────────────────────
  const highIdx = s.highlightedIndex ?? -1;
  const hasHighlight = highIdx >= 0 && highIdx < n;
  const chartAreaUnits = hasHighlight ? 5 * n - 1 : 5 * n - 4;
  const totalUnits = 3 + chartAreaUnits;
  const plotTop = meta.top;
  const minPlot = Math.max(150 * k, (bottom - plotTop) * 0.35);

  // ── X labels: sized to the space between bars ──────────────────────────
  const maxLabelSize = 40 * k;
  const minLabelSize = Math.max(11, 16 * k);
  let labelSize = maxLabelSize;
  let labelLines: string[][] = [];
  let uniformLineLen = 0;
  let axisY: number;
  let diag = 0;
  let labelOffset = 0;
  const truncatedLabels: string[] = [];

  if (s.showAngledLabels) {
    const estUnit = (W - m - chartLeftStart) / Math.max(1, totalUnits);
    const perp = 5 * estUnit * Math.SQRT1_2; // distance between neighbouring label baselines
    labelSize = Math.min(maxLabelSize, Math.max(minLabelSize, perp / 1.35));
    const maxLines = perp >= labelSize * 2.3 ? 2 : 1;
    // Start the text far enough down the leader line that a two-line label clears the bar above.
    labelOffset = Math.max(1.5 * labelSize, (maxLines * 0.95 + 0.7) * labelSize);
    const endBuf = 15 * k;
    const maxDiag = (bottom - plotTop - minPlot) / Math.SQRT1_2;
    const maxTextW = Math.max(3 * labelSize, Math.min(maxDiag - labelOffset - endBuf, 18 * labelSize));
    labelLines = data.map((d, i) => {
      setFont(p, 'Basel Grotesk', labelSize, i === highIdx);
      const w = wrapText(p, d.label, maxTextW, maxLines);
      if (w.truncated) truncatedLabels.push(d.label);
      return w.lines;
    });
    let textW = 0;
    labelLines.forEach((lines, i) => { setFont(p, 'Basel Grotesk', labelSize, i === highIdx); textW = Math.max(textW, maxWidth(p, lines)); });
    uniformLineLen = textW + labelOffset + endBuf;
    axisY = bottom - 2 - uniformLineLen * Math.SQRT1_2;
    // The rotated text block reaches past the end of its leader line, so reserve that too.
    const usedLines = Math.max(1, ...labelLines.map(l => l.length));
    diag = (uniformLineLen + 8 * k + usedLines * labelSize * 0.95) * Math.SQRT1_2;
  } else {
    const estUnit = (W - m - chartLeftStart) / Math.max(1, totalUnits + 2);
    const colW = (i: number) => (i === highIdx ? 4 * estUnit : estUnit) + 4 * estUnit * 0.9;
    for (let iter = 0; iter < 12; iter++) {
      let anyTrunc = false;
      labelLines = data.map((d, i) => {
        setFont(p, 'Basel Grotesk', labelSize, i === highIdx);
        const w = wrapText(p, d.label, colW(i), 3);
        // Shrink the type before splitting a word ("Septemb / er") or cutting lines.
        if (w.truncated || widestWord(p, d.label) > colW(i)) anyTrunc = true;
        return w.lines;
      });
      if (!anyTrunc || labelSize <= minLabelSize) break;
      labelSize = Math.max(minLabelSize, labelSize * 0.9);
    }
    data.forEach((d, i) => {
      setFont(p, 'Basel Grotesk', labelSize, i === highIdx);
      if (wrapText(p, d.label, colW(i), 3).truncated) truncatedLabels.push(d.label);
    });
    const maxLines = Math.max(1, ...labelLines.map(l => l.length));
    axisY = bottom - maxLines * labelSize * 1.05 - 25 * k;
  }
  if (truncatedLabels.length) {
    note(`${truncatedLabels.length} label${truncatedLabels.length > 1 ? 's were' : ' was'} shortened to fit (“${short(truncatedLabels[0])}”${truncatedLabels.length > 1 ? ' and more' : ''}).`,
      { step: 'data', fix: 'Shorten long labels, or try a wider canvas.', key: 'xlabel-trunc' });
  }

  const extraRight = s.showAngledLabels ? 0 : 2;
  const chartRightLimit = W - m - diag;
  const unit = (chartRightLimit - chartLeftStart) / Math.max(1, totalUnits + extraRight);
  const standardBarW = unit;
  const highBarW = unit * 4;
  const gapW = unit * 4;
  const yAxisIndicatorW = unit;
  const yAxisGapW = unit * 2;

  // ── Bar values: shrink to fit the bar width ────────────────────────────
  let valueSize = 45 * k;
  if (s.showBarValues) {
    setFont(p, 'Basel Grotesk Mono', 45 * k);
    data.forEach((d, i) => {
      const barW = i === highIdx ? highBarW : standardBarW;
      const room = barW + gapW * 0.85;
      const tw = p.textWidth(fmt(d.value));
      if (tw > room) valueSize = Math.min(valueSize, (45 * k * room) / tw);
    });
    valueSize = Math.max(10, valueSize);
  }

  const barCeilingY = plotTop + (s.showBarValues ? valueSize + 15 * k : 0);
  const availableHeight = Math.max(1, axisY - barCeilingY);

  // ── Y title ────────────────────────────────────────────────────────────
  if (hasYTitle) {
    p.push();
    p.fill(fg); p.noStroke();
    setFont(p, 'Basel Grotesk Mono', yLabelSize);
    const t = ellipsize(p, s.yAxisTitle.toUpperCase(), availableHeight);
    if (t !== s.yAxisTitle.toUpperCase()) note('The Y-axis title was shortened to fit.', { step: 'text', key: 'ytitle' });
    p.textAlign(p.CENTER, p.CENTER);
    p.translate(m + yLabelSize * 0.6, (axisY + barCeilingY) / 2);
    p.rotate(-p.HALF_PI);
    p.text(t, 0, 0);
    p.pop();
  }

  // ── Ticks and axis ─────────────────────────────────────────────────────
  setFont(p, 'Basel Grotesk Mono', yLabelSize);
  p.textAlign(p.RIGHT, p.CENTER);
  // On short charts, thin the ticks and labels so they never bunch up.
  const stepGap = availableHeight / Math.max(1, steps);
  const divisors = Array.from({ length: steps }, (_, d) => d + 1).filter(d => steps % d === 0);
  const tickStride = divisors.find(d => stepGap * d >= 14 * k) ?? steps;
  const labelStride = divisors.find(d => d >= tickStride * 2 && d % tickStride === 0 && stepGap * d >= yLabelSize * 1.3) ?? steps;
  const showLabel = (i: number) => (s.yAxisLabelMode === 'startEnd' ? i === 0 || i === steps : i % labelStride === 0);
  for (let i = 0; i <= steps; i += tickStride) {
    const val = tickValue(i);
    const yPos = axisY - (val / roundedMax) * availableHeight;
    p.stroke(fg); p.strokeWeight(2);
    p.line(chartLeftStart, yPos, chartLeftStart + yAxisIndicatorW, yPos);
    if (s.showYAxisLabels && showLabel(i)) {
      p.noStroke(); p.fill(fg);
      p.text(fmt(val), labelRightEdgeX, yPos - 1);
    }
  }
  p.stroke(fg); p.strokeWeight(2);
  p.line(chartLeftStart, axisY, chartRightLimit + 36 * k, axisY);

  // ── Bars, values and labels ────────────────────────────────────────────
  let x = chartLeftStart + yAxisIndicatorW + yAxisGapW;
  data.forEach((item, i) => {
    const isHigh = i === highIdx;
    const barW = isHigh ? highBarW : standardBarW;
    const h = (Math.max(0, item.value) / roundedMax) * availableHeight;
    const color = isHigh && s.useHighlightColor ? hi : fg;

    p.noStroke(); p.fill(color);
    p.rect(x, axisY - h, barW, h);

    if (s.showBarValues) {
      setFont(p, 'Basel Grotesk Mono', valueSize);
      p.textAlign(p.CENTER, p.BOTTOM);
      p.text(fmt(item.value), x + barW / 2, axisY - h - 15 * k);
    }

    const lines = labelLines[i] || [''];
    if (s.showAngledLabels) {
      const startY = axisY + 2;
      p.push();
      p.stroke(color); p.strokeWeight(1);
      const endX = x + uniformLineLen * Math.SQRT1_2;
      const endY = startY + uniformLineLen * Math.SQRT1_2;
      p.line(x, startY, endX, endY);
      p.noStroke(); p.fill(color);
      p.translate(x, startY);
      p.rotate(p.QUARTER_PI);
      setFont(p, 'Basel Grotesk', labelSize, isHigh);
      p.textAlign(p.RIGHT, p.BOTTOM);
      const leading = labelSize * 0.95;
      for (let j = lines.length - 1; j >= 0; j--) {
        p.text(lines[j], uniformLineLen - 5 * k, -8 * k - (lines.length - 1 - j) * leading);
      }
      p.pop();
    } else {
      p.noStroke(); p.fill(color);
      setFont(p, 'Basel Grotesk', labelSize, isHigh);
      p.textAlign(p.CENTER, p.TOP);
      lines.forEach((line, j) => p.text(line, x + barW / 2, axisY + 20 * k + j * labelSize * 1.05));
    }
    x += barW + gapW;
  });

  if (hasXTitle) {
    p.noStroke(); p.fill(fg);
    setFont(p, 'Basel Grotesk Mono', xTitleSize);
    p.textAlign(p.LEFT, p.TOP);
    xTitleLines.forEach((line, j) => p.text(line, chartLeftStart, xTitleY + j * xTitleSize * 1.2));
  }
};
