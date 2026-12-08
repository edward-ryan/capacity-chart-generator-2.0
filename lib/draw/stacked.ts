import { cleanNumber, formatPlain } from '../format';
import { DrawCtx, setFont, ellipsize } from './common';
import { drawMeta } from './meta';

/**
 * Horizontal (stacked) bar. Segment widths are a share of 100, so a total
 * under 100% leaves the rest of the bar empty instead of stretching.
 * Labels alternate below and above the bar and move out to a further row
 * whenever they would collide.
 */
export const drawStacked = (ctx: DrawCtx) => {
  const { p, s, W, k, m, fg, hi, note } = ctx;
  const meta = drawMeta(ctx);
  const scale = s.canvasType === 'vertical' ? 1.2 : 1;
  const pctSize = 42 * k * scale;
  const catSize = 32 * k * scale;
  const barH = 300 * k;
  const left = m;
  const right = W - m;

  const sorted = (s.data || [])
    .map((item, index) => ({ ...item, value: Math.max(0, item.value), originalIndex: index }))
    .filter(d => d.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = cleanNumber(sorted.reduce((a, d) => a + d.value, 0));
  if (!sorted.length || total <= 0) return;
  const denom = Math.max(100, total);
  const n = sorted.length;
  const pct = (v: number) => `${formatPlain(v)}%`;

  // Measure every label at the size it will be drawn.
  const maxLabelW = (right - left) * 0.45;
  const labels = sorted.map(d => {
    setFont(p, 'Basel Grotesk', catSize);
    const cat = ellipsize(p, d.label, maxLabelW);
    const catW = p.textWidth(cat);
    setFont(p, 'Basel Classic', pctSize, true);
    const pctW = p.textWidth(pct(d.value));
    return { cat, width: Math.max(catW, pctW), truncated: cat !== d.label };
  });
  if (labels.some(l => l.truncated)) note('A long label was shortened to fit.', { step: 'data', key: 'stacked-trunc', fix: 'Shorten long labels.' });

  // Bar width: leave room for the last label to sit to the right of its segment.
  const gap = (right - left) * 0.02;
  const G = (n - 1) * gap;
  const last = labels[n - 1];
  const filled = total / denom;
  const maxBW = (right - 20 * k - last.width - left - G) / filled + G;
  const BW = Math.max(G + 10, Math.min(right - left, maxBW));
  const segW = sorted.map(d => (d.value / denom) * (BW - G));

  // Center the bar in the chart area.
  const mid = (meta.top + meta.bottom) / 2;
  const barY = mid - barH / 2;
  const leaderAbove = 150 * k;
  const leaderBelow = 120 * k;
  const tierH = pctSize + catSize + 40 * k;
  const tiersAbove = Math.max(1, Math.floor((barY - leaderAbove - meta.top) / tierH) + 1);
  const tiersBelow = Math.max(1, Math.floor((meta.bottom - (barY + barH + leaderBelow)) / tierH) + 1);

  const placed: { side: 'above' | 'below'; tier: number; x0: number; x1: number }[] = [];
  const pad = 16 * k;
  const overlapAt = (side: string, tier: number, x0: number, x1: number) =>
    placed.filter(q => q.side === side && q.tier === tier)
      .reduce((a, q) => a + Math.max(0, Math.min(x1, q.x1 + pad) - Math.max(x0, q.x0 - pad)), 0);

  let x = left;
  sorted.forEach((item, i) => {
    const color = item.originalIndex === s.highlightedIndex && s.useHighlightColor ? hi : fg;
    const w = segW[i];
    p.noStroke(); p.fill(color);
    p.rect(x, barY, w, barH);

    if (i === n - 1) {
      // Last label sits to the right of its segment.
      const textX = x + w + 20 * k;
      const baseY = barY + barH;
      p.noStroke(); p.fill(color);
      p.textAlign(p.LEFT, p.BOTTOM);
      setFont(p, 'Basel Grotesk', catSize);
      p.text(labels[i].cat, textX, baseY - 5 * k);
      setFont(p, 'Basel Classic', pctSize, true);
      p.text(pct(item.value), textX, baseY - catSize - 13 * k);
      p.stroke(color); p.strokeWeight(2);
      p.line(x + w, baseY, textX + labels[i].width, baseY);
    } else {
      // Keep labels inside the canvas.
      let textX = x + 13 * k;
      if (textX + labels[i].width > right) textX = right - labels[i].width;
      const x0 = textX, x1 = textX + labels[i].width;
      // Even segments go below, odd above; move further out on collision.
      const preferred: 'above' | 'below' = i % 2 !== 0 ? 'above' : 'below';
      const options: { side: 'above' | 'below'; tier: number }[] = [];
      for (let t = 0; t < Math.max(tiersAbove, tiersBelow); t++) {
        const order: ('above' | 'below')[] = preferred === 'above' ? ['above', 'below'] : ['below', 'above'];
        order.forEach(side => { if (t < (side === 'above' ? tiersAbove : tiersBelow)) options.push({ side, tier: t }); });
      }
      let choice = options.find(o => overlapAt(o.side, o.tier, x0, x1) === 0);
      if (!choice) {
        choice = options.reduce((best, o) => (overlapAt(o.side, o.tier, x0, x1) < overlapAt(best.side, best.tier, x0, x1) ? o : best), options[0]);
      }
      placed.push({ ...choice, x0, x1 });

      p.stroke(color); p.strokeWeight(2);
      p.textAlign(p.LEFT, p.BASELINE);
      if (choice.side === 'above') {
        const top = barY - leaderAbove - choice.tier * tierH;
        p.line(x, top, x, barY);
        p.noStroke(); p.fill(color);
        setFont(p, 'Basel Classic', pctSize, true);
        p.text(pct(item.value), textX, top + pctSize);
        setFont(p, 'Basel Grotesk', catSize);
        p.text(labels[i].cat, textX, top + pctSize + 10 * k + catSize);
      } else {
        const catBase = barY + barH + leaderBelow + choice.tier * tierH;
        p.line(x, barY + barH, x, catBase);
        p.noStroke(); p.fill(color);
        setFont(p, 'Basel Classic', pctSize, true);
        p.text(pct(item.value), textX, catBase - catSize - 10 * k);
        setFont(p, 'Basel Grotesk', catSize);
        p.text(labels[i].cat, textX, catBase);
      }
    }
    x += w + gap;
  });
};
