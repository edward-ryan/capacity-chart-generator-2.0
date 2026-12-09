import { ChartSettings } from '../../types';
import { CHART_GROUPS, chartInfo } from '../chartTypes';
import { formatValue } from '../format';
import { isMultiSeries, seriesCount, seriesName, seriesValue } from '../series';
import { describeChart, settingsToSpec } from './convert';
import { SPEC_ID, formatSpec } from './types';

const cell = (v: string) => v.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

/**
 * The chart as text for an AI tool: a readable summary and data table,
 * then the spec itself, which ChartGen can open again after edits.
 */
export const chartForAI = (s: ChartSettings): string => {
  const t = s.chartType;
  const info = chartInfo(t);
  const group = CHART_GROUPS.find(g => g.id === info.group)?.label ?? '';
  const spec = settingsToSpec(s);
  const count = isMultiSeries(t) ? seriesCount(s) : 1;
  const unit = t === 'stacked' || t === 'donut' ? 'percent' : s.unitType ?? 'none';
  const fmt = (v: number) => formatValue(v, unit, false);

  const lines: string[] = [];
  lines.push(`# ${spec.title ?? 'Untitled chart'}`, '');
  lines.push(`${info.name} (${group}). Made with Capacity ChartGen.`);
  if (spec.caption) lines.push('', spec.caption);
  if (spec.source) lines.push('', `Source: ${spec.source}`);

  const head = ['Label', ...(count > 1 ? Array.from({ length: count }, (_, j) => seriesName(s, j)) : ['Value'])];
  lines.push('', `| ${head.map(cell).join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`);
  s.data.forEach(r => lines.push(`| ${[r.label, ...Array.from({ length: count }, (_, j) => fmt(seriesValue(r, j)))].map(cell).join(' | ')} |`));

  const h = spec.highlight;
  if (h && typeof h === 'object') {
    const what = h.row !== undefined ? `row ${JSON.stringify(h.row)}` : h.series !== undefined ? `series ${JSON.stringify(h.series)}` : `column ${JSON.stringify(h.column)}`;
    lines.push('', `Highlighted: ${what}.`);
  }
  lines.push('', `Description: ${s.alt?.trim() || describeChart(s)}`);
  lines.push('', `Chart spec (${SPEC_ID}). Change the data or text here and paste it into ChartGen to open the updated chart:`, '', '```json', formatSpec(spec), '```');
  return lines.join('\n');
};
