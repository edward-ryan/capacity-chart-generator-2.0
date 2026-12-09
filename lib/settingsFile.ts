import { ChartDataRow, ChartSettings } from '../types';
import { DEFAULT_SETTINGS, CUSTOM_MAX, CUSTOM_MIN } from './chartTypes';
import { parseLooseNumber } from './format';
import { highlightsSeries } from './series';

export const FILE_VERSION = 2;

export const serializeSettings = (s: ChartSettings) =>
  JSON.stringify({ chartgenVersion: FILE_VERSION, savedAt: new Date().toISOString(), settings: s }, null, 2);

export interface LoadResult {
  settings?: ChartSettings;
  error?: string;
  notes: string[];
}

const KNOWN_CHART_TYPES = ['bar', 'donut', 'stacked', 'line', 'bullet', 'grouped', 'bubble'];

/**
 * Validates a chart file before it touches the app. Accepts 2.0 files and
 * the settings files saved by 1.0. Bad fields are dropped and reported, so a
 * bad file can never blank the app.
 */
export const parseSettingsFile = (text: string): LoadResult => {
  const notes: string[] = [];
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    return { error: 'This file isn’t a chart file. It couldn’t be read as JSON.', notes };
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    return { error: 'This file isn’t a chart file.', notes };
  }
  const raw = json.settings && typeof json.settings === 'object' ? json.settings : json;
  if (typeof json.chartgenVersion === 'number' && json.chartgenVersion > FILE_VERSION) {
    notes.push('This file was saved by a newer version of the tool. Some settings may not load.');
  }

  if (!('chartType' in raw) || !('data' in raw)) {
    return { error: 'This file isn’t a chart file. It has no chart type or data.', notes };
  }
  if (!KNOWN_CHART_TYPES.includes(raw.chartType)) {
    return { error: `This file uses a chart type this version can’t draw (“${String(raw.chartType)}”).`, notes };
  }
  if (!Array.isArray(raw.data)) {
    return { error: 'This file’s data isn’t a list of rows.', notes };
  }

  const data: ChartDataRow[] = [];
  raw.data.forEach((row: any, i: number) => {
    if (!row || typeof row !== 'object') { notes.push(`Row ${i + 1} was skipped because it’s empty.`); return; }
    const value = typeof row.value === 'number' ? row.value : parseLooseNumber(String(row.value ?? ''));
    if (!Number.isFinite(value)) { notes.push(`Row ${i + 1} was skipped because its value isn’t a number.`); return; }
    const more = Array.isArray(row.more) ? row.more.slice(0, 9).map((v: any) => { const n = typeof v === 'number' ? v : parseLooseNumber(String(v ?? '')); return Number.isFinite(n) ? n : 0; }) : undefined;
    data.push(more && more.length ? { label: row.label == null ? '' : String(row.label), value, more } : { label: row.label == null ? '' : String(row.label), value });
  });

  const out: ChartSettings = { ...DEFAULT_SETTINGS, data, chartType: raw.chartType };
  const ignored: string[] = [];
  (Object.keys(raw) as (keyof ChartSettings)[]).forEach(key => {
    if (key === 'data' || key === 'chartType') return;
    if (!(key in DEFAULT_SETTINGS) && key !== 'highlightedIndex') { ignored.push(String(key)); return; }
    const expected = key === 'highlightedIndex' ? 'number' : typeof DEFAULT_SETTINGS[key];
    const val = (raw as any)[key];
    if (typeof val !== expected) { ignored.push(String(key)); return; }
    (out as any)[key] = val;
  });
  if (!['square', 'vertical', 'wide', 'custom'].includes(out.canvasType)) { out.canvasType = 'square'; ignored.push('canvasType'); }
  if (!['startEnd', 'continuous'].includes(out.yAxisLabelMode)) { out.yAxisLabelMode = 'startEnd'; ignored.push('yAxisLabelMode'); }
  if (!['none', 'dollar', 'percent'].includes(out.unitType || 'none')) { out.unitType = 'none'; ignored.push('unitType'); }
  if (!/^#[0-9a-f]{6}$/i.test(out.backgroundColor)) { out.backgroundColor = DEFAULT_SETTINGS.backgroundColor; ignored.push('backgroundColor'); }
  if (!/^#[0-9a-f]{6}$/i.test(out.contentColor)) { out.contentColor = DEFAULT_SETTINGS.contentColor; ignored.push('contentColor'); }
  out.yAxisDensity = Math.min(2, Math.max(0, Math.round(out.yAxisDensity)));
  out.customWidth = Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, out.customWidth || 1500));
  out.customHeight = Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, out.customHeight || 1500));
  if (out.chartType !== 'bubble' || (out.highlightedColumn ?? -1) >= (out.seriesNames?.length ?? 1)) out.highlightedColumn = -1;
  if (!highlightsSeries(out.chartType) && out.highlightedIndex !== undefined && (out.highlightedIndex >= data.length)) out.highlightedIndex = -1;
  out.seriesNames = Array.isArray(raw.seriesNames) ? raw.seriesNames.slice(0, 10).map((n: any) => String(n ?? '')) : DEFAULT_SETTINGS.seriesNames;
  if (!out.seriesNames!.length) out.seriesNames = ['Series 1'];
  if (!/^#[0-9a-f]{6}$/i.test(out.lineHighlightColor || '')) out.lineHighlightColor = DEFAULT_SETTINGS.lineHighlightColor;

  if (ignored.length) notes.push(`Some settings weren’t recognized and were left at their defaults (${ignored.slice(0, 4).join(', ')}${ignored.length > 4 ? '…' : ''}).`);
  return { settings: out, notes };
};
