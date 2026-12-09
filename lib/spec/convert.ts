import { ChartSettings, ChartType } from '../../types';
import { CANVAS_PRESETS, chartInfo, settingsForNewChart } from '../chartTypes';
import { LINE_HIGHLIGHTS, isMultiSeries, seriesCount, seriesName, seriesValue, whiteOnly } from '../series';
import { THEMES, themeByName, themeForColors } from '../themes';
import { formatValue } from '../format';
import { AxisSpec, ChartSpecV1, SPEC_ID } from './types';

// Which options each chart type actually draws. The spec only carries these,
// so a spec reads as a description of the chart, not of the editor.
const USES_FORMAT: ChartType[] = ['bar', 'line', 'bullet', 'grouped', 'bubble'];
const USES_VALUES: ChartType[] = ['bar', 'bubble'];
const X_FIELDS: Partial<Record<ChartType, (keyof AxisSpec | 'labels')[]>> = {
  bar: ['title', 'labels'],
  line: ['title'],
  bullet: ['title', 'numbers', 'labelEvery', 'density'],
  grouped: ['title', 'numbers', 'labelEvery', 'density'],
};
const Y_FIELDS: Partial<Record<ChartType, (keyof AxisSpec)[]>> = {
  bar: ['title', 'numbers', 'labelEvery', 'density'],
  line: ['title', 'numbers', 'density'],
  bubble: ['title'],
};
export const axisFields = { x: X_FIELDS, y: Y_FIELDS };
export const usesFormat = (t: ChartType) => USES_FORMAT.includes(t);
export const usesValues = (t: ChartType) => USES_VALUES.includes(t);

/** How each type marks what's highlighted. */
export const HIGHLIGHT_KIND: Record<ChartType, ('row' | 'series' | 'column' | 'boolean')[]> = {
  bar: ['row'], stacked: ['row'], bullet: ['row'], bubble: ['row', 'column'],
  line: ['series'], grouped: ['series'], donut: ['boolean'],
};

const DENSITY = ['less', 'medium', 'more'] as const;

/** A row label, or its position when labels repeat, so a spec reads naturally. */
const refFor = (labels: string[], i: number): string | number =>
  labels.filter(l => l === labels[i]).length === 1 && labels[i].trim() ? labels[i] : i;

/**
 * Describes ChartGen's current chart as a spec. Only what's drawn is kept:
 * hidden text and interface-only settings are left out.
 */
export const settingsToSpec = (s: ChartSettings): ChartSpecV1 => {
  const t = s.chartType;
  const multi = isMultiSeries(t);
  const count = multi ? seriesCount(s) : 1;
  const names = multi ? Array.from({ length: count }, (_, j) => seriesName(s, j)) : undefined;
  const rows = s.data.map(r => ({ label: r.label, values: Array.from({ length: count }, (_, j) => seriesValue(r, j)) }));
  const labels = rows.map(r => r.label);

  const spec = { spec: SPEC_ID, type: t } as ChartSpecV1;
  if (s.showTitle && s.title.trim()) spec.title = s.title;
  if (s.showCaption && s.caption.trim()) spec.caption = s.caption;
  if (s.showSource && s.source.trim()) spec.source = s.source;
  if (s.alt?.trim()) spec.alt = s.alt;
  spec.data = names ? { series: names, rows } : { rows };

  // Highlight
  const h = s.highlightedIndex ?? -1;
  const kinds = HIGHLIGHT_KIND[t];
  if (kinds.includes('boolean')) spec.highlight = !!s.useHighlightColor;
  else if (kinds.includes('series')) { if (names && h >= 0 && h < count) spec.highlight = { series: names[h] }; }
  else if (t === 'bubble' && (s.highlightedColumn ?? -1) >= 0 && names) spec.highlight = { column: names[s.highlightedColumn!] };
  else if (h >= 0 && h < rows.length) spec.highlight = { row: refFor(labels, h) };

  if (usesFormat(t)) spec.format = { unit: s.unitType ?? 'none', abbreviate: s.abbreviateNumbers !== false };
  if (usesValues(t)) spec.values = !!s.showBarValues;

  const axis = (fields: string[] | undefined, side: 'x' | 'y') => {
    if (!fields) return undefined;
    const a: AxisSpec & { labels?: 'angled' | 'horizontal' } = {};
    const on = side === 'x' ? s.showXAxisLabel : s.showYAxisTitle;
    const text = side === 'x' ? s.xAxisLabel : s.yAxisTitle;
    if (fields.includes('title') && on && text.trim()) a.title = text;
    if (fields.includes('labels')) a.labels = s.showAngledLabels ? 'angled' : 'horizontal';
    if (fields.includes('numbers')) a.numbers = s.showYAxisLabels;
    if (fields.includes('labelEvery')) a.labelEvery = s.yAxisLabelMode === 'continuous' ? 'every-other' : 'start-end';
    if (fields.includes('density')) a.density = DENSITY[Math.min(2, Math.max(0, s.yAxisDensity))];
    return Object.keys(a).length ? a : undefined;
  };
  const x = axis(X_FIELDS[t] as string[] | undefined, 'x');
  const y = axis(Y_FIELDS[t] as string[] | undefined, 'y');
  if (x || y) spec.axes = { ...(x ? { x } : {}), ...(y ? { y } : {}) };

  if (t === 'stacked') spec.order = s.keepOrder ? 'data' : 'size';
  if (t === 'donut') spec.donut = { outer: s.outerRadius ?? 500, inner: s.innerRadius ?? 300 };

  if (whiteOnly(t)) {
    const hc = LINE_HIGHLIGHTS.find(c => c.hex === s.lineHighlightColor) ?? LINE_HIGHLIGHTS[0];
    spec.style = { highlightColor: hc.name.toLowerCase() as 'blue' | 'red' | 'purple' };
  } else {
    spec.style = { theme: (themeForColors(s.backgroundColor, s.contentColor) ?? THEMES[0]).name };
  }

  spec.canvas = s.canvasType === 'custom'
    ? { width: s.customWidth ?? 1500, height: s.customHeight ?? 1500 }
    : { size: s.canvasType };
  return spec;
};

/**
 * Turns a spec into ChartGen settings. Expects a spec that has been through
 * validateSpec, which fills gaps and resolves names.
 */
export const specToSettings = (spec: ChartSpecV1): ChartSettings => {
  const t = spec.type;
  const s: ChartSettings = { ...settingsForNewChart(t, false) };
  s.title = spec.title ?? ''; s.showTitle = !!spec.title?.trim();
  s.caption = spec.caption ?? ''; s.showCaption = !!spec.caption?.trim();
  s.source = spec.source ?? ''; s.showSource = !!spec.source?.trim();
  s.alt = spec.alt ?? '';

  const rows = spec.data.rows;
  s.data = rows.map(r => (r.values.length > 1 ? { label: r.label, value: r.values[0], more: r.values.slice(1) } : { label: r.label, value: r.values[0] ?? 0 }));
  if (isMultiSeries(t)) {
    const width = Math.max(1, ...rows.map(r => r.values.length));
    s.seriesNames = (spec.data.series ?? []).slice(0, width);
    while (s.seriesNames.length < width) s.seriesNames.push(`Series ${s.seriesNames.length + 1}`);
  }

  // Highlight (already resolved to positions by validateSpec)
  s.highlightedIndex = -1; s.highlightedColumn = -1;
  const h = spec.highlight;
  if (typeof h === 'boolean') s.useHighlightColor = h;
  else if (h) {
    if (typeof h.row === 'number') s.highlightedIndex = h.row;
    if (typeof h.series === 'number') s.highlightedIndex = h.series;
    if (typeof h.column === 'number') s.highlightedColumn = h.column;
  }
  if ((t === 'line' || t === 'grouped') && s.highlightedIndex < 0) s.highlightedIndex = 0;

  if (spec.format) {
    s.unitType = spec.format.unit ?? 'none';
    s.abbreviateNumbers = spec.format.abbreviate !== false;
  }
  if (spec.values !== undefined) s.showBarValues = spec.values;

  const x = spec.axes?.x, y = spec.axes?.y;
  s.xAxisLabel = x?.title ?? ''; s.showXAxisLabel = !!x?.title?.trim();
  s.yAxisTitle = y?.title ?? ''; s.showYAxisTitle = !!y?.title?.trim();
  if (x?.labels) s.showAngledLabels = x.labels === 'angled';
  // Axis number options live on x for bullet and grouped (their value axis is at the bottom), on y otherwise.
  const numbersAxis = t === 'bullet' || t === 'grouped' ? x : y;
  if (numbersAxis?.numbers !== undefined) s.showYAxisLabels = numbersAxis.numbers;
  if (numbersAxis?.labelEvery) s.yAxisLabelMode = numbersAxis.labelEvery === 'every-other' ? 'continuous' : 'startEnd';
  if (numbersAxis?.density) s.yAxisDensity = DENSITY.indexOf(numbersAxis.density);

  if (t === 'stacked') s.keepOrder = spec.order === 'data';
  if (spec.donut) {
    s.outerRadius = spec.donut.outer ?? s.outerRadius;
    s.innerRadius = spec.donut.inner ?? s.innerRadius;
  }
  const theme = themeByName(spec.style?.theme ?? 'light') ?? THEMES[0];
  s.backgroundColor = theme.bg; s.contentColor = theme.fg;
  const hc = LINE_HIGHLIGHTS.find(c => c.name.toLowerCase() === spec.style?.highlightColor);
  if (hc) s.lineHighlightColor = hc.hex;

  const c = spec.canvas ?? {};
  if (c.width && c.height) { s.canvasType = 'custom'; s.customWidth = c.width; s.customHeight = c.height; }
  else s.canvasType = c.size ?? 'square';
  return s;
};

/** A short description of the chart and its numbers, for screen readers and AI tools. */
export const describeChart = (s: ChartSettings): string => {
  const t = s.chartType;
  const count = isMultiSeries(t) ? seriesCount(s) : 1;
  const fmt = (v: number) => formatValue(v, t === 'stacked' || t === 'donut' ? 'percent' : s.unitType ?? 'none', s.abbreviateNumbers !== false);
  const parts = s.data.slice(0, 12).map(r => {
    const vals = Array.from({ length: count }, (_, j) => (count > 1 ? `${seriesName(s, j)} ${fmt(seriesValue(r, j))}` : fmt(seriesValue(r, j))));
    return `${r.label}: ${vals.join(', ')}`;
  });
  const more = s.data.length > 12 ? `; and ${s.data.length - 12} more` : '';
  const title = s.showTitle && s.title.trim() ? `${s.title.trim()}. ` : '';
  return `${title}${chartInfo(t).name}. ${parts.join('; ')}${more}.`;
};

export const canvasPresetFor = (w: number, h: number) => CANVAS_PRESETS.find(p => p.w === w && p.h === h);
