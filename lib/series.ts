import { ChartDataRow, ChartSettings } from '../types';

export const MAX_SERIES = 5;

/** Highlight colors for the line chart, all at least 3:1 against white. */
export const LINE_HIGHLIGHTS = [
  { name: 'Blue', hex: '#1360F9' },
  { name: 'Red', hex: '#E6194D' },
  { name: 'Purple', hex: '#4B3F8F' },
];

export const seriesCount = (s: ChartSettings) =>
  Math.max(1, Math.min(MAX_SERIES, s.seriesNames?.length || 1));

export const seriesValue = (row: ChartDataRow, j: number): number =>
  j === 0 ? row.value : row.more?.[j - 1] ?? 0;

export const seriesName = (s: ChartSettings, j: number) =>
  s.seriesNames?.[j]?.trim() || `Series ${j + 1}`;

/** Returns a copy of the row with series j set. */
export const withSeriesValue = (row: ChartDataRow, j: number, v: number): ChartDataRow => {
  if (j === 0) return { ...row, value: v };
  const more = [...(row.more || [])];
  while (more.length < j) more.push(0);
  more[j - 1] = v;
  return { ...row, more };
};
