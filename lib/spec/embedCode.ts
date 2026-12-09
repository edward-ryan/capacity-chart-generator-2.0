import type { ChartSettings } from '../../types';
import { describeChart } from './convert';
import { getCanvasDimensions } from '../chartTypes';

const attr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * HTML for placing a chart on a web page with <capacity-chart>. It points at
 * the spec and PNG that Download all (ZIP) saves, by file name, so they go
 * next to the page; the PNG is the fallback shown if the live chart can't load.
 */
export const embedCode = (s: ChartSettings, fileName: string, scriptUrl: string): string => {
  const alt = (s.alt || '').trim() || describeChart(s);
  const { width, height } = getCanvasDimensions(s);
  // The size and style keep the picture fitted to the page even if the script never loads.
  return [
    `<!-- Once per page -->`,
    `<script src="${attr(scriptUrl)}"></script>`,
    ``,
    `<!-- The chart. ${fileName}.spec.json and ${fileName}.png come from Download all (ZIP). -->`,
    `<capacity-chart spec="${attr(fileName)}.spec.json">`,
    `  <img src="${attr(fileName)}.png" width="${width}" height="${height}" style="display:block;width:100%;height:auto" alt="${attr(alt)}">`,
    `</capacity-chart>`,
  ].join('\n');
};
