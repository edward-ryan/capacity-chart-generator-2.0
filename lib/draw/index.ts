import { ChartSettings } from '../../types';
import { makeCtx, Note } from './common';
import { whiteOnly } from '../series';
import { drawBubble } from './bubble';
import { drawBar } from './bar';
import { drawDonut } from './donut';
import { drawStacked } from './stacked';
import { drawLine } from './line';
import { drawHorizontal } from './hbar';

/**
 * Draws a chart onto a p5 instance, or onto the SVG / recording renderer in
 * mockP5.ts. Both outputs run this same code, so PNG and SVG always match.
 */
export const drawChart = (p: any, s: ChartSettings, note?: Note) => {
  if (!p || !p._renderer) return;
  const ctx = makeCtx(p, s, note);
  // Multi-series charts are always on white so every series keeps its contrast.
  p.background(whiteOnly(s.chartType) ? '#FFFFFF' : s.backgroundColor || '#FFFFFF');
  try {
    if (s.chartType === 'donut') drawDonut(ctx);
    else if (s.chartType === 'stacked') drawStacked(ctx);
    else if (s.chartType === 'line') drawLine(ctx);
    else if (s.chartType === 'bullet' || s.chartType === 'grouped') drawHorizontal(ctx);
    else if (s.chartType === 'bubble') drawBubble(ctx);
    else drawBar(ctx);
  } catch (e) {
    console.error('Chart draw error:', e);
  }
};
