import { ChartDataRow, ChartSettings, ChartType, ChartTypeId } from '../types';
import { dataSeriesCount, highlightsSeries, isMultiSeries, maxSeriesFor } from './series';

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
 * function in lib/draw, add a fit rule in chartFit.ts, and set available: true here.
 */
export const CHART_TYPES: ChartTypeInfo[] = [
  { id: 'donut', name: 'Donut Chart', group: 'whole', tag: 'A single percentage', use: 'Highlight one key percentage out of 100%.', example: 'A single highlight number, like adoption rate.', max: { count: 1, noun: 'value' }, available: true, percentOnly: true },
  { id: 'stacked', name: 'Horizontal Stacked Bar Chart', group: 'whole', tag: 'Percentages adding up to 100%', use: 'Show the share of each category in one bar.', example: 'Single-select survey results that add up to 100%, like attitudes towards AI.', max: { count: 10, noun: 'category' }, available: true, percentOnly: true },
  { id: 'bar', name: 'Varied Width Bar Chart', group: 'compare', tag: '1 dimension', use: 'Compare categories and emphasize one.', example: 'Engagement rates for different social media formats.', max: { count: 10, noun: 'bar' }, available: true },
  { id: 'bullet', name: 'Bullet Chart', group: 'compare', tag: '2 dimensions', use: 'Compare two shared measures across subcategories.', example: 'Survey answers from exhibit attendees vs performing arts attendees.', max: { count: 12, noun: 'category' }, available: true },
  { id: 'bubble', name: 'Bubble Matrix Chart', group: 'compare', tag: '3+ dimensions', use: 'Compare categories across many dimensions at once.', example: 'Most common sources of event awareness, by age group.', max: { count: 10, noun: 'row' }, available: true },
  { id: 'grouped', name: 'Grouped Bar Chart', group: 'compare', tag: '3 dimensions · use sparingly', use: 'Compare 2 or 3 values within each group.', example: 'Conversion rates on mobile, desktop and tablet.', max: { count: 6, noun: 'group' }, available: true },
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
  bullet: [
    { label: 'Training', value: 65, more: [62] },
    { label: 'Resources', value: 63, more: [41] },
    { label: 'Fear or Mistrust', value: 51, more: [35] },
    { label: 'Lack of Awareness', value: 48, more: [52] },
    { label: 'Lack of Strategy', value: 48, more: [41] },
    { label: 'Budget', value: 47, more: [41] },
    { label: 'Unknown risks', value: 40, more: [24] },
  ],
  grouped: [
    { label: 'Training', value: 85, more: [46, 53] },
    { label: 'Resources', value: 39, more: [22, 53] },
    { label: 'Fear or Mistrust', value: 62, more: [19, 13] },
    { label: 'Budget', value: 59, more: [50, 36] },
    { label: 'Unknown risks', value: 49, more: [19, 36] },
  ],
  bubble: [
    { label: '75+', value: 8, more: [2, 3, 2, 6, 10, 73] },
    { label: '65–74', value: 10, more: [2, 1, 3, 6, 14, 67] },
    { label: '55–64', value: 12, more: [3, 1, 4, 7, 16, 58] },
    { label: '45–54', value: 17, more: [4, 2, 6, 6, 21, 45] },
    { label: '35–44', value: 28, more: [7, 3, 5, 3, 19, 34] },
    { label: '25–34', value: 42, more: [11, 2, 5, 3, 14, 19] },
    { label: '18–24', value: 42, more: [14, 4, 14, 2, 13, 9] },
  ],
};

/** Series names that go with each type's sample data. */
const SAMPLE_SERIES: Partial<Record<ChartType, string[]>> = {
  line: ['Mobile', 'Desktop'],
  bullet: ['Arts sector', 'General marketing sector'],
  grouped: ['General marketing sector', 'Arts sector', 'Exhibits'],
  bubble: ['Never', 'Less than once a month', 'About once a month', 'A few times per month', 'About once a week', 'A few times per week', 'Daily'],
};

/** Title, caption and axis text that go with each type's sample data. */
const SAMPLE_TEXT: Partial<Record<ChartType, Partial<ChartSettings>>> = {
  bubble: {
    title: 'GENERATIONAL DIFFERENCES: FREQUENCY OF WATCHING CABLE TV BY AGE', showCaption: true, unitType: 'percent',
    caption: 'Among performing arts ticket buyers, older ticket buyers are much more likely to watch television (cable, broadcast, or satellite) than younger ticket buyers.',
    source: 'Source: Performing Arts Ticket Buyer Media Usage Study 2019', yAxisTitle: 'Age', showYAxisTitle: true,
  },
  line: { title: 'MOBILE CARRIES THE MAJORITY OF SESSIONS', caption: 'Monthly sessions by device, sample data', showCaption: true },
  bullet: {
    title: 'BARRIERS TO AI ADOPTION', showCaption: true, unitType: 'percent',
    caption: 'Compared to marketing at large, the arts sector is uniquely concerned about lack of AI resources, fear or mistrust, and unknown risk.',
    source: 'The State of AI & the Arts 2025', xAxisLabel: '% respondents who consider AI a barrier', showXAxisLabel: true, yAxisLabelMode: 'continuous',
  },
  grouped: {
    title: 'BARRIERS TO AI ADOPTION', showCaption: true, unitType: 'percent',
    caption: 'Compared to marketing at large, the arts sector is uniquely concerned about lack of AI resources, fear or mistrust, and unknown risk.',
    source: 'The State of AI & the Arts 2025', xAxisLabel: '% respondents who consider each a barrier', showXAxisLabel: true, yAxisLabelMode: 'continuous',
  },
};

export const SAMPLE_HIGHLIGHT: Record<ChartType, number> = { bar: 3, donut: 0, stacked: 3, line: 0, bullet: 0, grouped: 2, bubble: -1 };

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
  highlightedColumn: -1,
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
  ...(withSample ? SAMPLE_TEXT[type] : {}),
  ...(isMultiSeries(type) ? {
    seriesNames: withSample ? [...SAMPLE_SERIES[type]!] : type === 'bullet' ? ['Main', 'Comparison'] : ['Series 1'],
    highlightedIndex: withSample ? SAMPLE_HIGHLIGHT[type] : highlightsSeries(type) ? 0 : -1,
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
      highlightedColumn: -1,
      ...(SAMPLE_SERIES[type] ? { seriesNames: [...SAMPLE_SERIES[type]!] } : {}),
      ...(sameText(s, SAMPLE_TEXT[s.chartType]) ? sampleText(type) : {}),
    };
  }
  const patch: Partial<ChartSettings> = { chartType: type, highlightedColumn: -1 };
  // The star means a series on line and grouped charts, and a row everywhere else.
  if (highlightsSeries(type) !== highlightsSeries(s.chartType)) patch.highlightedIndex = highlightsSeries(type) ? 0 : -1;
  if (isMultiSeries(type)) {
    // Name every series in the data (bullet always has two).
    const want = type === 'bullet' ? 2 : Math.min(maxSeriesFor(type), Math.max(s.seriesNames?.length || 1, dataSeriesCount(s.data)));
    const names = [...(s.seriesNames || [])].slice(0, want);
    while (names.length < want) names.push(type === 'bullet' ? ['Main', 'Comparison'][names.length] : `Series ${names.length + 1}`);
    if (names.join('|') !== (s.seriesNames || []).join('|')) patch.seriesNames = names;
    if (highlightsSeries(type)) patch.highlightedIndex = Math.min(Math.max(0, patch.highlightedIndex ?? s.highlightedIndex ?? 0), names.length - 1);
  }
  return patch;
};

/** Sample text for a type, with the default for every field another type's sample may have set. */
const sampleText = (type: ChartType): Partial<ChartSettings> => {
  const keys = ['title', 'caption', 'source', 'xAxisLabel', 'showXAxisLabel', 'unitType', 'yAxisLabelMode', 'yAxisTitle', 'showYAxisTitle'] as const;
  const out: Partial<ChartSettings> = {};
  keys.forEach(key => { (out as any)[key] = DEFAULT_SETTINGS[key]; });
  return { ...out, ...(SAMPLE_TEXT[type] || {}) };
};

/** True while the title and caption are still the sample ones (or the defaults), so they can follow the sample data. */
const sameText = (s: ChartSettings, sample?: Partial<ChartSettings>) => {
  const ref = { ...DEFAULT_SETTINGS, ...(sample || {}) };
  return s.title === ref.title && s.caption === ref.caption;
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
  const series = dataSeriesCount(data);
  if (series === 2) {
    return { id: 'bullet', fallback: 'bullet', reason: 'You have two values for each category, so a bullet chart is suggested.' };
  }
  if (series >= 3) {
    // The guidelines prefer the bubble matrix to grouped bars: it's easier to scan.
    return { id: 'bubble', fallback: 'bubble', reason: `You have ${series} values for each category, so a bubble matrix is suggested.` };
  }
  if (data.length === 1 && data[0].value >= 0 && data[0].value <= 100) {
    return { id: 'donut', fallback: 'donut', reason: 'You have one value out of 100, so a donut chart is suggested.' };
  }
  if (allPositive && data.length >= 2 && data.length <= 8 && sum >= 95 && sum <= 100.5) {
    return { id: 'stacked', fallback: 'stacked', reason: `Your values add up to ${Math.round(sum)}%, so a horizontal stacked bar chart is suggested.` };
  }
  return { id: 'bar', fallback: 'bar', reason: `You’re comparing ${data.length} categories, so a varied width bar chart is suggested.` };
};
