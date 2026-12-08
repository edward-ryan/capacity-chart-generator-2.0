import { ChartDataRow, ChartSettings, ChartType, ChartTypeId } from '../types';

export interface ChartTypeInfo {
  id: ChartTypeId;
  name: string;
  group: 'time' | 'compare' | 'whole';
  use: string;
  /** False while the team is still building this type. */
  available: boolean;
  /** Values must be percentages that add up to 100 (or one value out of 100). */
  percentOnly?: boolean;
}

export const CHART_GROUPS: { id: ChartTypeInfo['group']; label: string }[] = [
  { id: 'time', label: 'Change over time' },
  { id: 'compare', label: 'Compare' },
  { id: 'whole', label: 'Part of a whole' },
];

/**
 * Picker registry. To add a new chart type: add it to ChartType in types.ts,
 * add a draw function in lib/draw, and set available: true here.
 */
export const CHART_TYPES: ChartTypeInfo[] = [
  { id: 'time', name: 'Time chart', group: 'time', use: 'Show trends across dates.', available: false },
  { id: 'bar', name: 'Varied width bar', group: 'compare', use: 'Compare categories and emphasize one.', available: true },
  { id: 'multibar', name: 'Multi-bar', group: 'compare', use: 'Compare two or more series side by side.', available: false },
  { id: 'stacked', name: 'Horizontal bar', group: 'whole', use: 'Show several shares of 100%.', available: true, percentOnly: true },
  { id: 'donut', name: 'Donut', group: 'whole', use: 'Highlight one percentage.', available: true, percentOnly: true },
  { id: 'multidonut', name: 'Multi-slice donut', group: 'whole', use: 'Show a few shares of one total.', available: false },
];

export const chartInfo = (id: ChartTypeId) => CHART_TYPES.find(c => c.id === id)!;

export const SAMPLE_DATA: Record<ChartType, ChartDataRow[]> = {
  bar: [
    { label: 'Value 1', value: 45 },
    { label: 'Value 2', value: 72 },
    { label: 'Value 3', value: 60 },
    { label: 'Value 4', value: 95 },
  ],
  donut: [{ label: 'Segment A', value: 75 }],
  stacked: [
    { label: 'Curious', value: 35 },
    { label: 'Optimistic', value: 20 },
    { label: 'Skeptical', value: 7 },
    { label: 'Concerned', value: 14 },
    { label: 'Excited', value: 12 },
    { label: 'Overwhelmed', value: 8 },
    { label: 'Uninterested', value: 4 },
  ],
};

export const SAMPLE_HIGHLIGHT: Record<ChartType, number> = { bar: 3, donut: 0, stacked: 3 };

export const DEFAULT_SETTINGS: ChartSettings = {
  chartType: 'bar',
  title: 'NEW BRAND REPORT',
  showTitle: true,
  caption: 'Strategic Overview and Market Performance',
  showCaption: true,
  source: 'Source: Capacity Brand Analytics',
  showSource: true,
  data: SAMPLE_DATA.bar,
  highlightedIndex: 3,
  useHighlightColor: false,
  showVisualizer: true,
  yAxisDensity: 1,
  yAxisLabelMode: 'startEnd',
  yAxisTitle: 'REVENUE (M)',
  showYAxisTitle: false,
  showYAxisLabels: true,
  xAxisLabel: 'FISCAL QUARTERS',
  showXAxisLabel: false,
  showAngledLabels: true,
  showBarValues: true,
  canvasType: 'square',
  customWidth: 1920,
  customHeight: 1080,
  backgroundColor: '#FFFFFF',
  contentColor: '#000000',
  unitType: 'none',
  abbreviateNumbers: true,
  innerRadius: 300,
  outerRadius: 500,
};

export const settingsForNewChart = (type: ChartType, withSample: boolean): ChartSettings => ({
  ...DEFAULT_SETTINGS,
  chartType: type,
  data: withSample ? SAMPLE_DATA[type].map(r => ({ ...r })) : [],
  highlightedIndex: withSample ? SAMPLE_HIGHLIGHT[type] : -1,
  useHighlightColor: type === 'stacked',
  showCaption: type !== 'donut' && type !== 'stacked',
});

const sameData = (a: ChartDataRow[], b: ChartDataRow[]) =>
  a.length === b.length && a.every((r, i) => r.label === b[i].label && r.value === b[i].value);

/**
 * Switching chart type keeps the person's data. Only untouched sample data
 * is swapped for the new type's sample.
 */
export const switchChartType = (s: ChartSettings, type: ChartType): Partial<ChartSettings> => {
  if (type === s.chartType) return {};
  const usingSample = sameData(s.data, SAMPLE_DATA[s.chartType]);
  if (usingSample) {
    return { chartType: type, data: SAMPLE_DATA[type].map(r => ({ ...r })), highlightedIndex: SAMPLE_HIGHLIGHT[type] };
  }
  return { chartType: type };
};

export const CANVAS_PRESETS: { id: Exclude<ChartSettings['canvasType'], 'custom'>; label: string; w: number; h: number }[] = [
  { id: 'square', label: 'Square', w: 1500, h: 1500 },
  { id: 'vertical', label: 'Vertical', w: 1500, h: 2666 },
  { id: 'wide', label: 'Wide', w: 2666, h: 1500 },
];

export const CUSTOM_MIN = 300;
export const CUSTOM_MAX = 8000;

export const getCanvasDimensions = (s: ChartSettings) => {
  if (s.canvasType === 'custom') {
    const clamp = (v: number | undefined, d: number) =>
      Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(v || d)));
    return { width: clamp(s.customWidth, 1500), height: clamp(s.customHeight, 1500) };
  }
  const p = CANVAS_PRESETS.find(x => x.id === s.canvasType) || CANVAS_PRESETS[0];
  return { width: p.w, height: p.h };
};

/** Suggests a chart from the shape of the data. */
export const suggestChart = (data: ChartDataRow[]): { id: ChartTypeId; fallback: ChartType; reason: string } | null => {
  if (!data.length) return null;
  const sum = data.reduce((a, r) => a + r.value, 0);
  const allPositive = data.every(r => r.value >= 0);
  const looksLikeDates = data.length >= 3 && data.filter(r =>
    /\b(19|20)\d{2}\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\bq[1-4]\b|^\d{1,2}[/-]\d{1,2}/i.test(r.label)).length >= data.length * 0.7;
  if (looksLikeDates) {
    return { id: 'time', fallback: 'bar', reason: 'Your labels look like dates, so a time chart is suggested. Until it’s ready, a varied width bar works.' };
  }
  if (data.length === 1 && data[0].value >= 0 && data[0].value <= 100) {
    return { id: 'donut', fallback: 'donut', reason: 'You have one value out of 100, so a donut is suggested.' };
  }
  if (allPositive && data.length >= 2 && data.length <= 8 && sum >= 95 && sum <= 100.5) {
    return { id: 'stacked', fallback: 'stacked', reason: `Your values add up to ${Math.round(sum)}%, so a horizontal bar is suggested.` };
  }
  return { id: 'bar', fallback: 'bar', reason: `You’re comparing ${data.length} categories, so a varied width bar is suggested.` };
};
