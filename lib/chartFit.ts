import { ChartDataRow, ChartSettings, ChartType, ChartTypeId } from '../types';
import { SAMPLE_DATA, chartInfo, suggestChart } from './chartTypes';
import { cleanNumber, formatPlain } from './format';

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
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** The rule for each chart type. Returns null when nothing is wrong. */
const RULES: Record<ChartTypeId, (data: ChartDataRow[]) => Fit | null> = {
  bar: data => {
    if (hasNegative(data)) return { level: 'blocked', reason: 'Some values are negative, and bars can’t show negative values yet.' };
    if (data.length > 16) return { level: 'caution', reason: `${plural(data.length, 'bar')} is a lot. Labels will get small.` };
    return null;
  },
  stacked: data => {
    if (hasNegative(data)) return { level: 'blocked', reason: 'Shares of a whole can’t be negative.' };
    const t = total(data);
    if (t > 100.0001) {
      return { level: 'blocked', canConvert: t > 0, reason: `Values add up to ${formatPlain(t)}, so they can’t be shares of 100%.` };
    }
    if (data.length === 1) return { level: 'caution', reason: 'With one value, a donut shows it more clearly.' };
    if (data.length > 10) return { level: 'caution', reason: `${plural(data.length, 'segment')} is hard to read in one bar. Group small shares into “Other”.` };
    if (t < 99.9999) return { level: 'caution', reason: `Values add up to ${formatPlain(t)}%, so part of the bar will be empty.` };
    return null;
  },
  donut: data => {
    if (data.length > 1) return { level: 'blocked', reason: `A donut shows one value, and you have ${data.length}.` };
    const v = data[0]?.value ?? 0;
    if (v < 0 || v > 100) return { level: 'blocked', reason: `A donut shows a value out of 100%, and this one is ${formatPlain(v)}.` };
    return null;
  },
  multidonut: data => {
    if (hasNegative(data)) return { level: 'blocked', reason: 'Shares of a whole can’t be negative.' };
    if (data.length < 2) return { level: 'blocked', reason: 'Needs at least two values.' };
    if (data.length > 6) return { level: 'caution', reason: `${plural(data.length, 'slice')} is hard to read. Group small shares into “Other”.` };
    return null;
  },
  time: data => {
    const datey = data.filter(r => /\b(19|20)\d{2}\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\bq[1-4]\b|^\d{1,2}[/-]\d{1,2}/i.test(r.label)).length;
    if (data.length < 3) return { level: 'caution', reason: 'A time chart needs at least three points to show a trend.' };
    if (datey < data.length * 0.7) return { level: 'caution', reason: 'Your labels don’t look like dates.' };
    return null;
  },
  multibar: () => ({ level: 'caution', reason: 'Needs two or more series. Your data has one.' }),
};

export const isSampleData = (s: ChartSettings) => {
  const sample = SAMPLE_DATA[s.chartType];
  return s.data.length === sample.length && s.data.every((r, i) => r.label === sample[i].label && r.value === sample[i].value);
};

/** Fit for every chart type, for the current data. Sample data fits everything, since it's swapped on switch. */
export const assessAll = (s: ChartSettings): Record<ChartTypeId, Fit> => {
  const out = {} as Record<ChartTypeId, Fit>;
  const ids: ChartTypeId[] = ['time', 'bar', 'multibar', 'stacked', 'donut', 'multidonut'];
  if (!s.data.length || isSampleData(s)) {
    ids.forEach(id => { out[id] = { level: 'works' }; });
    return out;
  }
  const suggestion = suggestChart(s.data);
  ids.forEach(id => {
    const problem = RULES[id](s.data);
    if (problem) out[id] = problem;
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
  const ready: ChartType[] = ['bar', 'stacked', 'donut'];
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
