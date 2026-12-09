import { cleanNumber, formatPlain } from '../format';
import { DrawCtx, setFont, ellipsize } from './common';
import { drawMeta } from './meta';

/**
 * Horizontal (stacked) bar. Segments run largest first, or in the order
 * entered when keepOrder is set. Segment widths are a share of 100, so a total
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
    .sort((a, b) => (s.keepOrder ? a.originalIndex - b.originalIndex : b.value - a.value));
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
    setFont(p, 'Basel Classic', pctSize);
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

  type Side = 'above' | 'below';
  type Spot = { side: Side; tier: number; x0: number; x1: number; lx: number };
  const pad = 16 * k;
  /**
   * How badly two labels collide. Overlapping text is far worse than a leader
   * line passing through a nearer label, which is worse than moving out a tier.
   */
  const clash = (a: Spot, b: Spot) => {
    if (a.side !== b.side) return 0;
    if (a.tier === b.tier) return 10000 * Math.max(0, Math.min(a.x1, b.x1 + pad) - Math.max(a.x0, b.x0 - pad));
    const [near, far] = a.tier < b.tier ? [a, b] : [b, a];
    return far.lx >= near.x0 - pad && far.lx <= near.x1 + pad ? 1000 * (far.x1 - far.x0) : 0;
  };
  const addCost = (placed: Spot[], c: Spot) => placed.reduce((a, q) => a + clash(q, c), 0) + c.tier;

  // Where each label could go: preferred side first, then further tiers.
  const segX: number[] = [];
  { let xx = left; sorted.forEach((_, i) => { segX.push(xx); xx += segW[i] + gap; }); }
  const candidates: Spot[][] = sorted.slice(0, n - 1).map((_, i) => {
    let textX = segX[i] + 13 * k;
    if (textX + labels[i].width > right) textX = right - labels[i].width;
    const preferred: Side = i % 2 !== 0 ? 'above' : 'below';
    const out: Spot[] = [];
    for (let tier = 0; tier < Math.max(tiersAbove, tiersBelow); tier++) {
      (preferred === 'above' ? ['above', 'below'] as Side[] : ['below', 'above'] as Side[]).forEach(side => {
        if (tier < (side === 'above' ? tiersAbove : tiersBelow)) out.push({ side, tier, x0: textX, x1: textX + labels[i].width, lx: segX[i] });
      });
    }
    return out;
  });

  // Search for a layout with no collisions, keeping labels as close to the
  // bar as possible. Earlier labels can move out to make room for later ones.
  // Falls back to the least-colliding layout if none is clean.
  // Start from one-at-a-time placement, so the search can only improve on it.
  let best: Spot[] = [];
  let bestCost = 0;
  candidates.forEach(opts => {
    const pick = opts.reduce((b, c) => (addCost(best, c) < addCost(best, b) ? c : b), opts[0]);
    bestCost += addCost(best, pick);
    best = [...best, pick];
  });
  let steps = 0;
  const chosen: Spot[] = [];
  const search = (i: number, cost: number) => {
    if (cost >= bestCost || ++steps > 40000) return;
    if (i === candidates.length) { best = [...chosen]; bestCost = cost; return; }
    for (const c of candidates[i]) {
      const add = addCost(chosen, c);
      chosen.push(c);
      search(i + 1, cost + add);
      chosen.pop();
    }
  };
  search(0, 0);

  let x = left;
  sorted.forEach((item, i) => {
    const color = item.originalIndex === s.highlightedIndex ? hi : fg;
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
      setFont(p, 'Basel Classic', pctSize);
      p.text(pct(item.value), textX, baseY - catSize - 13 * k);
      p.stroke(color); p.strokeWeight(2);
      p.line(x + w, baseY, textX + labels[i].width, baseY);
    } else {
      const choice = best[i];
      const textX = choice.x0;
      p.stroke(color); p.strokeWeight(2);
      p.textAlign(p.LEFT, p.BASELINE);
      if (choice.side === 'above') {
        const top = barY - leaderAbove - choice.tier * tierH;
        p.line(x, top, x, barY);
        p.noStroke(); p.fill(color);
        setFont(p, 'Basel Classic', pctSize);
        p.text(pct(item.value), textX, top + pctSize);
        setFont(p, 'Basel Grotesk', catSize);
        p.text(labels[i].cat, textX, top + pctSize + 10 * k + catSize);
      } else {
        const catBase = barY + barH + leaderBelow + choice.tier * tierH;
        p.line(x, barY + barH, x, catBase);
        p.noStroke(); p.fill(color);
        setFont(p, 'Basel Classic', pctSize);
        p.text(pct(item.value), textX, catBase - catSize - 10 * k);
        setFont(p, 'Basel Grotesk', catSize);
        p.text(labels[i].cat, textX, catBase);
      }
    }
    x += w + gap;
  });
};
