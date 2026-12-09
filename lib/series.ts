import { ChartDataRow, ChartSettings, ChartType } from '../types';

export const MAX_SERIES = 5;

/** Chart types with more than one value per row. */
export const isMultiSeries = (t: ChartType) => t === 'line' || t === 'bullet' || t === 'grouped' || t === 'bubble';

/** Charts drawn only on white, with a limited highlight color, so every series keeps its contrast. */
export const whiteOnly = (t: ChartType) => t === 'line' || t === 'bullet' || t === 'grouped';

/** The star picks a series (line, grouped) rather than a row (bar, stacked, bullet). */
export const highlightsSeries = (t: ChartType) => t === 'line' || t === 'grouped';

/** How many series each chart type shows. Bullet is always main + comparison. */
export const maxSeriesFor = (t: ChartType) => (t === 'bubble' ? 10 : t === 'line' ? MAX_SERIES : t === 'grouped' ? 3 : t === 'bullet' ? 2 : 1);

/** Most value columns any chart reads (bubble matrix columns). */
export const MAX_COLUMNS = 10;

/** Highlight colors for the line chart, all at least 3:1 against white. */
export const LINE_HIGHLIGHTS = [
  { name: 'Blue', hex: '#1360F9' },
  { name: 'Red', hex: '#E6194D' },
  { name: 'Purple', hex: '#4B3F8F' },
];

export const seriesCount = (s: ChartSettings) =>
  s.chartType === 'bullet' ? 2 : Math.max(1, Math.min(maxSeriesFor(s.chartType) > 1 ? maxSeriesFor(s.chartType) : MAX_SERIES, s.seriesNames?.length || 1));

/** The chosen highlight color, if it's one of the allowed ones; blue otherwise. */
export const highlightColor = (s: ChartSettings) =>
  LINE_HIGHLIGHTS.some(c => c.hex === s.lineHighlightColor) ? s.lineHighlightColor! : LINE_HIGHLIGHTS[0].hex;

/** Number of series actually in the data (1 + the longest `more`). */
export const dataSeriesCount = (data: ChartDataRow[]) => 1 + Math.max(0, ...data.map(r => r.more?.length ?? 0));

export const seriesValue = (row: ChartDataRow, j: number): number =>
  j === 0 ? row.value : row.more?.[j - 1] ?? 0;

export const seriesName = (s: ChartSettings, j: number) =>
  s.seriesNames?.[j]?.trim() || (s.chartType === 'bullet' ? ['Main', 'Comparison'][j] : `Series ${j + 1}`) || `Series ${j + 1}`;

/** Returns a copy of the row with series j set. */
export const withSeriesValue = (row: ChartDataRow, j: number, v: number): ChartDataRow => {
  if (j === 0) return { ...row, value: v };
  const more = [...(row.more || [])];
  while (more.length < j) more.push(0);
  more[j - 1] = v;
  return { ...row, more };
};
