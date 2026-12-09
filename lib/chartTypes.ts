import { ChartDataRow, ChartSettings, ChartType, ChartTypeId } from '../types';

export interface ChartTypeInfo {
  id: ChartTypeId;
  name: string;
  group: 'whole' | 'compare' | 'time';
  /** When to use it, from the data viz guidelines. */
  use: string;
  /** The guidelines' example, shown on the picker. */
  example: string;
  /** Guideline note shown on the picker, such as the number of dimensions. */
  tag?: string;
  /** Recommended maximum from the guidelines, used for cautions. */
  max?: { count: number; noun: string };
  /** False while the team is still building this type. */
  available: boolean;
  /** Values must be percentages that add up to 100 (or one value out of 100). */
  percentOnly?: boolean;
}

/** The three core data use cases, in the order the guidelines ask about them. */
export const CHART_GROUPS: { id: ChartTypeInfo['group']; label: string; description: string }[] = [
  { id: 'whole', label: 'Parts of a Whole', description: 'Percents or proportions of categories within a larger total. Often used for demographics and breakdowns.' },
  { id: 'compare', label: 'Comparison', description: 'Differences in value between categories. Often used for benchmarking and spotting trends.' },
  { id: 'time', label: 'Time Series', description: 'A metric over time, such as fiscal quarters, months or video duration.' },
];

/**
 * Picker registry, matching the Capacity data viz guidelines (Feb 2026).
 * To add a new chart type: add it to ChartType in types.ts, add a draw
 * function in lib/draw, and set available: true here.
 */
export const CHART_TYPES: ChartTypeInfo[] = [
  { id: 'donut', name: 'Donut Chart', group: 'whole', tag: 'A single percentage', use: 'Highlight one key percentage out of 100%.', example: 'A single highlight number, like adoption rate.', max: { count: 1, noun: 'value' }, available: true, percentOnly: true },
  { id: 'stacked', name: 'Horizontal Stacked Bar Chart', group: 'whole', tag: 'Percentages adding up to 100%', use: 'Show the share of each category in one bar.', example: 'Single-select survey results that add up to 100%, like attitudes towards AI.', max: { count: 10, noun: 'category' }, available: true, percentOnly: true },
  { id: 'bar', name: 'Varied Width Bar Chart', group: 'compare', tag: '1 dimension', use: 'Compare categories and emphasize one.', example: 'Engagement rates for different social media formats.', max: { count: 10, noun: 'bar' }, available: true },
  { id: 'bullet', name: 'Bullet Chart', group: 'compare', tag: '2 dimensions', use: 'Compare two shared measures across subcategories.', example: 'Survey answers from exhibit attendees vs performing arts attendees.', max: { count: 12, noun: 'category' }, available: false },
  { id: 'bubble', name: 'Bubble Matrix Chart', group: 'compare', tag: '3+ dimensions', use: 'Compare categories across many dimensions at once.', example: 'Most common sources of event awareness, by age group.', max: { count: 10, noun: 'row' }, available: false },
  { id: 'grouped', name: 'Grouped Bar Chart', group: 'compare', tag: '3 dimensions · use sparingly', use: 'Compare a few values within each group.', example: 'Conversion rates on mobile, desktop and tablet.', max: { count: 6, noun: 'group' }, available: false },
  { id: 'line', name: 'Line Chart', group: 'time', tag: 'One or more metrics over time', use: 'Show trends over time, with up to 5 lines.', example: 'Monthly search volume across 3 years, to see seasonal effects.', max: { count: 5, noun: 'line' }, available: true },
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
  line: [
    { label: 'Aug 25', value: 80000, more: [42000] },
    { label: 'Sep 25', value: 125000, more: [70000] },
    { label: 'Oct 25', value: 95000, more: [68000] },
    { label: 'Nov 25', value: 90000, more: [70000] },
    { label: 'Dec 25', value: 98000, more: [55000] },
    { label: 'Jan 26', value: 100000, more: [82000] },
    { label: 'Feb 26', value: 70000, more: [69000] },
    { label: 'Mar 26', value: 88000, more: [71000] },
    { label: 'Apr 26', value: 85000, more: [50000] },
    { label: 'May 26', value: 125000, more: [70000] },
    { label: 'Jun 26', value: 88000, more: [60000] },
    { label: 'Jul 26', value: 120000, more: [62000] },
    { label: 'Aug 26', value: 81000, more: [49000] },
  ],
};

export const SAMPLE_HIGHLIGHT: Record<ChartType, number> = { bar: 3, donut: 0, stacked: 3, line: 0 };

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
  seriesNames: ['Series 1'],
  lineHighlightColor: '#1360F9',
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
  ...(type === 'line' ? {
    title: 'MOBILE CARRIES THE MAJORITY OF SESSIONS',
    caption: 'Monthly sessions by device, sample data',
    showCaption: true,
    seriesNames: withSample ? ['Mobile', 'Desktop'] : ['Series 1'],
    highlightedIndex: 0,
  } : {}),
});

const sameData = (a: ChartDataRow[], b: ChartDataRow[]) =>
  a.length === b.length && a.every((r, i) => r.label === b[i].label && r.value === b[i].value && (r.more || []).join() === (b[i].more || []).join());

/**
 * Switching chart type keeps the person's data. Only untouched sample data
 * is swapped for the new type's sample.
 */
export const switchChartType = (s: ChartSettings, type: ChartType): Partial<ChartSettings> => {
  if (type === s.chartType) return {};
  const usingSample = sameData(s.data, SAMPLE_DATA[s.chartType]);
  if (usingSample) {
    return {
      chartType: type,
      data: SAMPLE_DATA[type].map(r => ({ ...r })),
      highlightedIndex: SAMPLE_HIGHLIGHT[type],
      ...(type === 'line' ? { seriesNames: ['Mobile', 'Desktop'] } : {}),
    };
  }
  if (type === 'line') return { chartType: type, highlightedIndex: 0 };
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
    return { id: 'line', fallback: 'line', reason: 'Your labels look like dates, so a line chart is suggested.' };
  }
  if (data.length === 1 && data[0].value >= 0 && data[0].value <= 100) {
    return { id: 'donut', fallback: 'donut', reason: 'You have one value out of 100, so a donut chart is suggested.' };
  }
  if (allPositive && data.length >= 2 && data.length <= 8 && sum >= 95 && sum <= 100.5) {
    return { id: 'stacked', fallback: 'stacked', reason: `Your values add up to ${Math.round(sum)}%, so a horizontal stacked bar chart is suggested.` };
  }
  return { id: 'bar', fallback: 'bar', reason: `You’re comparing ${data.length} categories, so a varied width bar chart is suggested.` };
};
