import { ChartDataRow, ChartSettings, ChartType, ChartTypeId } from '../types';
import { CHART_TYPES, SAMPLE_DATA, chartInfo, suggestChart } from './chartTypes';
import { cleanNumber, formatPlain } from './format';
import { dataSeriesCount, isMultiSeries } from './series';

/**
 * How well a chart type suits the data.
 * - suggested: best fit
 * - works: fine
 * - caution: allowed, but worth a second look (can be overridden)
 * - blocked: the chart would mislead, so it can't be picked
 */
export type FitLevel = 'suggested' | 'works' | 'caution' | 'blocked';

export interface Fit {
  level: FitLevel;
  reason?: string;
  /** The data could fit if converted to percentages of the total. */
  canConvert?: boolean;
}

const total = (data: ChartDataRow[]) => cleanNumber(data.reduce((a, r) => a + r.value, 0));
const hasNegative = (data: ChartDataRow[]) => data.some(r => r.value < 0);
const anyNegative = (data: ChartDataRow[]) => data.some(r => r.value < 0 || (r.more || []).some(v => v < 0));
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

const overMax = (id: ChartTypeId, n: number): Fit | null => {
  const max = chartInfo(id).max;
  if (!max || n <= max.count) return null;
  const nouns = max.noun === 'category' ? 'categories' : `${max.noun}s`;
  return { level: 'caution', reason: `The guidelines recommend at most ${max.count} ${nouns}; you have ${n}. Consider splitting the chart or grouping small values.` };
};

/**
 * The rule for each chart type. Returns null when nothing is wrong.
 * Rules for types still being built are placeholders until their data
 * format (series, matrix) exists.
 */
/**
 * Survey shares rounded to whole numbers or one decimal often add up to a
 * little over 100 (33 + 33 + 35). Up to this total a stacked bar is drawn,
 * scaled to fit, with a note; above it the values can't be shares of 100%.
 */
export const STACKED_ROUNDING_MAX = 101;

const RULES: Record<ChartTypeId, (data: ChartDataRow[]) => Fit | null> = {
  bar: data => {
    if (hasNegative(data)) return { level: 'blocked', reason: 'Some values are negative, and bars can’t show negative values yet.' };
    return overMax('bar', data.length);
  },
  stacked: data => {
    if (hasNegative(data)) return { level: 'blocked', reason: 'Shares of a whole can’t be negative.' };
    const t = total(data);
    if (t > STACKED_ROUNDING_MAX + 0.0001) {
      return { level: 'blocked', canConvert: t > 0, reason: `Values add up to ${formatPlain(t)}, so they can’t be shares of 100%.` };
    }
    if (data.length === 1) return { level: 'caution', reason: 'With one value, a donut shows it more clearly.' };
    const many = overMax('stacked', data.length);
    if (many) return { ...many, reason: `The guidelines recommend at most 10 categories; you have ${data.length}. Group the smallest into “Other”.` };
    if (t < 99.9999) return { level: 'caution', reason: `Values add up to ${formatPlain(t)}%, so part of the bar will be empty.` };
    if (t > 100.0001) return { level: 'caution', reason: `Values add up to ${formatPlain(t)}%, probably from rounding. The bar is scaled to fit.` };
    return null;
  },
  donut: data => {
    if (data.length > 1) return { level: 'blocked', reason: `A donut shows one value, and you have ${data.length}. Use a horizontal stacked bar for several shares.` };
    const v = data[0]?.value ?? 0;
    if (v < 0 || v > 100) return { level: 'blocked', reason: `A donut shows a value out of 100%, and this one is ${formatPlain(v)}.` };
    return null;
  },
  line: data => {
    if (data.some(r => r.value < 0 || (r.more || []).some(v => v < 0))) return { level: 'blocked', reason: 'Some values are negative, and the line chart starts at 0.' };
    if (data.length < 3) return { level: 'caution', reason: 'A line chart needs at least three points to show a trend.' };
    return null;
  },
  bullet: data => {
    if (anyNegative(data)) return { level: 'blocked', reason: 'Some values are negative, and bars can’t show negative values yet.' };
    if (dataSeriesCount(data) < 2) return { level: 'caution', reason: 'A bullet chart compares two values per category. Add the comparison values in the data step.' };
    if (dataSeriesCount(data) > 2) return { level: 'caution', reason: `Your data has ${dataSeriesCount(data)} values per category. A bullet chart shows the first two; a grouped bar chart shows up to 3.` };
    return overMax('bullet', data.length);
  },
  grouped: data => {
    if (anyNegative(data)) return { level: 'blocked', reason: 'Some values are negative, and bars can’t show negative values yet.' };
    const series = dataSeriesCount(data);
    if (series < 2) return { level: 'caution', reason: 'A grouped bar chart compares 2 or 3 values per group. With one, a varied width bar chart is clearer.' };
    if (series > 3) return { level: 'caution', reason: `The guidelines recommend at most 3 bars per group; you have ${series}. Only the first 3 are shown.` };
    return overMax('grouped', data.length);
  },
  bubble: data => {
    if (anyNegative(data)) return { level: 'blocked', reason: 'Some values are negative, and bubbles can’t show negative values.' };
    const cols = dataSeriesCount(data);
    if (cols < 2) return { level: 'caution', reason: 'A bubble matrix compares several columns per row. With one, a varied width bar chart is clearer.' };
    if (cols > 10) return { level: 'caution', reason: `The guidelines recommend at most 10 columns; you have ${cols}. Only the first 10 are shown.` };
    return overMax('bubble', data.length);
  },
};

export const isSampleData = (s: ChartSettings) => {
  const sample = SAMPLE_DATA[s.chartType];
  return s.data.length === sample.length && s.data.every((r, i) => r.label === sample[i].label && r.value === sample[i].value && (r.more || []).join() === (sample[i].more || []).join());
};

/** Fit for every chart type, for the current data. Sample data fits everything, since it's swapped on switch. */
export const assessAll = (s: ChartSettings): Record<ChartTypeId, Fit> => {
  const out = {} as Record<ChartTypeId, Fit>;
  const ids = CHART_TYPES.map(c => c.id);
  if (!s.data.length || isSampleData(s)) {
    ids.forEach(id => { out[id] = { level: 'works' }; });
    return out;
  }
  const suggestion = suggestChart(s.data);
  const multi = dataSeriesCount(s.data) > 1;
  ids.forEach(id => {
    const problem = RULES[id](s.data);
    const single = !isMultiSeries(id);
    if (problem) out[id] = problem;
    else if (multi && single) out[id] = { level: 'caution', reason: 'Your data has more than one value per row. This chart shows only the first.' };
    else out[id] = { level: 'works' };
  });
  // Mark the suggestion, falling back to a type that's ready now.
  if (suggestion) {
    const target = chartInfo(suggestion.id).available ? suggestion.id : suggestion.fallback;
    if (out[target].level === 'works') out[target] = { level: 'suggested' };
  }
  return out;
};

export const assessCurrent = (s: ChartSettings): Fit => assessAll(s)[s.chartType];

/** Best ready-to-use chart type for the data, other than the current one. */
export const bestAlternative = (s: ChartSettings): ChartType | null => {
  const fits = assessAll(s);
  const ready: ChartType[] = ['bar', 'bullet', 'bubble', 'grouped', 'stacked', 'donut', 'line'];
  const order: FitLevel[] = ['suggested', 'works'];
  for (const lvl of order) {
    const hit = ready.find(id => id !== s.chartType && fits[id].level === lvl);
    if (hit) return hit;
  }
  return null;
};

/**
 * Converts values to percentages of their total, rounded to one decimal,
 * so they add up to exactly 100 (largest remainder method).
 */
export const toPercentages = (data: ChartDataRow[]): ChartDataRow[] => {
  const t = data.reduce((a, r) => a + Math.max(0, r.value), 0);
  if (t <= 0) return data;
  const raw = data.map(r => (Math.max(0, r.value) / t) * 1000);
  const floors = raw.map(Math.floor);
  let remaining = 1000 - floors.reduce((a, b) => a + b, 0);
  raw.map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac)
    .forEach(({ i }) => { if (remaining > 0) { floors[i] += 1; remaining--; } });
  return data.map((r, i) => ({ ...r, value: floors[i] / 10 }));
};
