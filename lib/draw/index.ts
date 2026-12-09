import { ChartSettings } from '../../types';
import { makeCtx, Note } from './common';
import { drawBar } from './bar';
import { drawDonut } from './donut';
import { drawStacked } from './stacked';
import { drawLine } from './line';

/**
 * Draws a chart onto a p5 instance, or onto the SVG / recording renderer in
 * mockP5.ts. Both outputs run this same code, so PNG and SVG always match.
 */
export const drawChart = (p: any, s: ChartSettings, note?: Note) => {
  if (!p || !p._renderer) return;
  const ctx = makeCtx(p, s, note);
  // The line chart is always on white so its series colors keep their contrast.
  p.background(s.chartType === 'line' ? '#FFFFFF' : s.backgroundColor || '#FFFFFF');
  try {
    if (s.chartType === 'donut') drawDonut(ctx);
    else if (s.chartType === 'stacked') drawStacked(ctx);
    else if (s.chartType === 'line') drawLine(ctx);
    else drawBar(ctx);
  } catch (e) {
    console.error('Chart draw error:', e);
  }
};
