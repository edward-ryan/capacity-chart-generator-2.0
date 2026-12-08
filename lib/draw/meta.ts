import { DrawCtx, setFont, wrapText, short } from './common';

/**
 * One placement rule for every chart and canvas: title and caption start at
 * the top margin, the source sits at the bottom margin. The chart draws in
 * the space between (top → bottom). Text wraps to the canvas width.
 */
export const drawMeta = (ctx: DrawCtx): { top: number; bottom: number } => {
  const { p, s, W, H, k, m, fg, note } = ctx;
  const scale = s.chartType === 'stacked' && s.canvasType === 'vertical' ? 1.2 : 1;
  const titleSize = 60 * k * scale;
  const captionSize = 40 * k * scale;
  const sourceSize = 26 * k * scale;
  const textW = W - 2 * m;

  let y = m;
  const hasTitle = s.showTitle && s.title.trim() !== '';
  const hasCaption = s.showCaption && s.caption.trim() !== '';
  const hasSource = s.showSource && s.source.trim() !== '';

  p.noStroke();
  p.fill(fg);
  p.textAlign(p.LEFT, p.TOP);

  if (hasTitle) {
    setFont(p, 'Basel Classic', titleSize, true);
    const { lines, truncated } = wrapText(p, s.title.toUpperCase(), textW, 4);
    if (truncated) note(`The title was shortened to fit (“${short(s.title)}”).`, { step: 'text', fix: 'Shorten the title.', key: 'title-trunc' });
    lines.forEach(line => { p.text(line, m, y); y += titleSize * 1.1; });
    y += hasCaption ? 15 * k : 48 * k;
  }
  if (hasCaption) {
    setFont(p, 'Basel Grotesk', captionSize);
    const { lines, truncated } = wrapText(p, s.caption, textW, 4);
    if (truncated) note(`The caption was shortened to fit (“${short(s.caption)}”).`, { step: 'text', fix: 'Shorten the caption.', key: 'caption-trunc' });
    lines.forEach(line => { p.text(line, m, y); y += captionSize * 1.1; });
    y += 48 * k;
  }

  let bottom = H - m;
  if (hasSource) {
    setFont(p, 'Basel Grotesk Mono', sourceSize);
    const { lines, truncated } = wrapText(p, s.source.toUpperCase(), textW, 3);
    if (truncated) note(`The source was shortened to fit (“${short(s.source)}”).`, { step: 'text', fix: 'Shorten the source.', key: 'source-trunc' });
    p.textAlign(p.RIGHT, p.BOTTOM);
    let sy = H - m;
    for (let i = lines.length - 1; i >= 0; i--) {
      p.text(lines[i], W - m, sy);
      sy -= sourceSize * 1.2;
    }
    bottom = H - m - lines.length * sourceSize * 1.2 - 48 * k;
  }
  return { top: y, bottom };
};
