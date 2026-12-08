import { ChartSettings } from '../../types';
import { makeCtx, Note } from './common';
import { drawBar } from './bar';
import { drawDonut } from './donut';
import { drawStacked } from './stacked';

/**
 * Draws a chart onto a p5 instance, or onto the SVG / recording renderer in
 * mockP5.ts. Both outputs run this same code, so PNG and SVG always match.
 */
export const drawChart = (p: any, s: ChartSettings, note?: Note) => {
  if (!p || !p._renderer) return;
  const ctx = makeCtx(p, s, note);
  p.background(s.backgroundColor || '#FFFFFF');
  try {
    if (s.chartType === 'donut') drawDonut(ctx);
    else if (s.chartType === 'stacked') drawStacked(ctx);
    else drawBar(ctx);
  } catch (e) {
    console.error('Chart draw error:', e);
  }
};
