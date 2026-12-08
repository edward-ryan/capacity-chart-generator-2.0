import { formatPlain } from '../format';
import { DrawCtx, setFont, wrapText } from './common';
import { drawMeta } from './meta';

/** Donut. The ring is fitted to the space between the title and source, and the center text is fitted to the hole. */
export const drawDonut = (ctx: DrawCtx) => {
  const { p, s, W, k, m, fg, hi, note } = ctx;
  const meta = drawMeta(ctx);

  const cx = W / 2;
  const cy = (meta.top + meta.bottom) / 2;
  const fitR = Math.max(20 * k, Math.min((meta.bottom - meta.top) / 2, (W - 2 * m) / 2));

  let outerR = (s.outerRadius || 500) * k;
  let innerR = (s.innerRadius || 300) * k;
  const minRing = 30 * k;
  if (innerR > outerR - minRing) {
    innerR = Math.max(0, outerR - minRing);
    note('The inner radius was larger than the outer radius, so it was reduced.', { step: 'style', key: 'donut-inner' });
  }
  if (outerR > fitR) {
    const f = fitR / outerR;
    outerR = fitR;
    innerR *= f;
    note('The donut was made smaller to fit between the title and source.', { step: 'style', key: 'donut-fit' });
  }

  const item = s.data[0] || { label: '', value: 0 };
  const value = item.value;
  const fraction = Math.min(1, Math.max(0, value / 100));

  // Background ring of ticks.
  p.stroke(fg); p.strokeWeight(2); p.noFill();
  const stepAngle = (3.6 * Math.PI) / 180;
  for (let a = 0; a < Math.PI * 2 - 1e-6; a += stepAngle) {
    p.line(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR, cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
  }

  // Filled segment.
  if (fraction > 0) {
    const start = -Math.PI / 2;
    const end = start + fraction * Math.PI * 2;
    p.noStroke();
    p.fill(s.useHighlightColor ? hi : fg);
    p.beginShape();
    for (let a = start; a < end; a += 0.01) p.vertex(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
    p.vertex(cx + Math.cos(end) * outerR, cy + Math.sin(end) * outerR);
    for (let a = end; a > start; a -= 0.01) p.vertex(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    p.vertex(cx + Math.cos(start) * innerR, cy + Math.sin(start) * innerR);
    p.endShape(p.CLOSE);
  }

  p.noFill(); p.stroke(fg); p.strokeWeight(2);
  p.ellipse(cx, cy, innerR * 2, innerR * 2);

  // Center text, fitted to the hole.
  const valueText = `${formatPlain(value)}%`;
  setFont(p, 'Basel Classic', 180 * k);
  const maxValueW = innerR * 1.5;
  const vw = p.textWidth(valueText);
  const valueSize = Math.max(12, vw > maxValueW ? (180 * k * maxValueW) / vw : 180 * k);
  const r = valueSize / (180 * k);
  if (r < 0.98) note('The percentage was made smaller to fit inside the donut.', { step: 'style', key: 'donut-value' });

  p.noStroke(); p.fill(fg);
  setFont(p, 'Basel Classic', valueSize);
  p.textAlign(p.CENTER, p.CENTER);
  const hasLabel = item.label.trim() !== '';
  const valueY = hasLabel ? cy - 20 * k * r : cy;
  p.text(valueText, cx, valueY);

  if (hasLabel) {
    const labelSize = Math.max(11, 40 * k * Math.min(1, r * 1.2));
    setFont(p, 'Basel Grotesk', labelSize);
    const labelTop = cy + 80 * k * r;
    const leading = labelSize * 1.15;
    const usable = cy + innerR * 0.82 - labelTop;
    const maxLines = Math.max(1, Math.floor(usable / leading));
    const halfChord = Math.sqrt(Math.max(0, innerR * innerR - Math.pow(labelTop + leading - cy, 2)));
    const boxW = Math.max(labelSize * 3, Math.min(350 * k, halfChord * 1.7));
    const { lines, truncated } = wrapText(p, item.label, boxW, maxLines);
    if (truncated) note('The donut label was shortened to fit inside the ring.', { step: 'data', fix: 'Shorten the label or make the inner radius larger.', key: 'donut-label' });
    p.textAlign(p.CENTER, p.TOP);
    lines.forEach((line, j) => p.text(line, cx, labelTop + j * leading));
  }
};
