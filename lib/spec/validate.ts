import { parseLooseJson } from './parse';
import { ChartSettings, ChartType } from '../../types';
import { CHART_TYPES, CUSTOM_MAX, CUSTOM_MIN, chartInfo } from '../chartTypes';
import { assessCurrent } from '../chartFit';
import { parseLooseNumber } from '../format';
import { isMultiSeries, maxSeriesFor } from '../series';
import { THEME_NAMES } from '../themes';
import { HIGHLIGHT_KIND, axisFields, specToSettings, usesFormat, usesValues } from './convert';
import { ChartSpecV1, SPEC_ID, SpecProblem } from './types';

export interface SpecResult {
  /** The cleaned-up spec, when it can be drawn. */
  spec?: ChartSpecV1;
  /** The same chart as ChartGen settings. */
  settings?: ChartSettings;
  /** Problems that stop the chart from being drawn. */
  errors: SpecProblem[];
  /** Things that were fixed or ignored; the chart still draws. */
  warnings: SpecProblem[];
}

const TYPES = CHART_TYPES.map(c => c.id) as ChartType[];

/** Friendly names an AI tool or a person might use for each type. */
const TYPE_ALIASES: Record<string, ChartType> = {
  'varied width bar': 'bar', 'varied width bar chart': 'bar', 'bar chart': 'bar', column: 'bar',
  'horizontal stacked bar': 'stacked', 'horizontal stacked bar chart': 'stacked', 'stacked bar': 'stacked', 'stacked-bar': 'stacked',
  'donut chart': 'donut', doughnut: 'donut', pie: 'donut',
  'line chart': 'line', 'time series': 'line', timeseries: 'line',
  'bullet chart': 'bullet',
  'grouped bar': 'grouped', 'grouped bar chart': 'grouped', 'grouped-bar': 'grouped',
  'bubble matrix': 'bubble', 'bubble matrix chart': 'bubble', matrix: 'bubble',
};

const TOP_KEYS = ['$schema', 'spec', 'type', 'title', 'caption', 'source', 'alt', 'data', 'highlight', 'format', 'values', 'axes', 'order', 'donut', 'style', 'canvas'];
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const rowName = (i: number, label?: string) => `Row ${i + 1}${label ? ` (“${label}”)` : ''}`;

/**
 * Checks a chart spec (an object or JSON text) and explains any problem in
 * plain language. Lenient where the meaning is clear (numbers written as
 * text, a highlight given by name), strict where a chart would mislead.
 */
export const validateSpec = (input: unknown): SpecResult => {
  const errors: SpecProblem[] = [];
  const warnings: SpecProblem[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });
  const warn = (path: string, message: string) => warnings.push({ path, message });

  let raw: unknown = input;
  if (typeof input === 'string') {
    const parsed = parseLooseJson(input);
    if (!parsed.ok) {
      err('', 'This isn’t valid JSON, so it can’t be read as a chart spec. Check for a missing comma, quote or bracket.');
      return { errors, warnings };
    }
    raw = parsed.value;
    parsed.notes.forEach(n => warn('', n));
  }
  if (!isObj(raw)) { err('', 'A chart spec must be a JSON object, starting with {.'); return { errors, warnings }; }

  // ── Format version ─────────────────────────────────────────────────────
  if (raw.spec === undefined) warn('spec', `No "spec" field, so it was read as ${SPEC_ID}.`);
  else if (raw.spec !== SPEC_ID) {
    err('spec', `This spec is “${String(raw.spec)}”, and this version of ChartGen reads ${SPEC_ID}.`);
    return { errors, warnings };
  }
  const unknown = Object.keys(raw).filter(k => !TOP_KEYS.includes(k));
  if (unknown.length) warn('', `Ignored fields ChartGen doesn’t use: ${unknown.join(', ')}.`);

  // ── Type ───────────────────────────────────────────────────────────────
  let type: ChartType | undefined;
  const rawType = typeof raw.type === 'string' ? raw.type.trim().toLowerCase() : '';
  if (TYPES.includes(rawType as ChartType)) type = rawType as ChartType;
  else if (TYPE_ALIASES[rawType]) { type = TYPE_ALIASES[rawType]; warn('type', `“${raw.type}” was read as ${type}.`); }
  else { err('type', `“type” must be one of: ${TYPES.join(', ')}.${raw.type !== undefined ? ` “${String(raw.type)}” isn’t one of them.` : ''}`); return { errors, warnings }; }
  const info = chartInfo(type);

  // ── Text ───────────────────────────────────────────────────────────────
  const text = (k: 'title' | 'caption' | 'source' | 'alt') => {
    const v = raw[k];
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'string') { warn(k, `“${k}” should be text; it was converted.`); return String(v); }
    return v;
  };

  // ── Data ───────────────────────────────────────────────────────────────
  const data = raw.data;
  if (!isObj(data) || !Array.isArray(data.rows)) {
    err('data.rows', 'The spec needs data.rows: a list of rows, each with a label and its values.');
    return { errors, warnings };
  }
  if (!data.rows.length) { err('data.rows', 'data.rows is empty, so there’s nothing to draw.'); return { errors, warnings }; }
  const max = maxSeriesFor(type);
  let converted = 0;
  const rows = (data.rows as unknown[]).map((r, i) => {
    const path = `data.rows[${i}]`;
    if (!isObj(r)) { err(path, `${rowName(i)} must be an object with a label and values.`); return { label: '', values: [] as number[] }; }
    const label = r.label === undefined || r.label === null ? '' : String(r.label);
    if (!label.trim()) warn(`${path}.label`, `${rowName(i)} has no label.`);
    let vals: unknown[] = Array.isArray(r.values) ? r.values : r.value !== undefined ? [r.value] : [];
    if (!vals.length) err(`${path}.values`, `${rowName(i, label)} has no values.`);
    const nums = vals.map((v, j) => {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      const n = parseLooseNumber(String(v ?? ''));
      if (Number.isFinite(n)) { converted++; return n; }
      if (v === null || v === undefined || String(v).trim() === '') {
        err(`${path}.values[${j}]`, `${rowName(i, label)} has an empty value. Charts can’t show gaps yet: fill it in, or remove the row.`);
        return 0;
      }
      err(`${path}.values[${j}]`, `${rowName(i, label)}: “${String(v)}” isn’t a number.`);
      return 0;
    });
    return { label, values: nums };
  });
  const seen = new Set<string>(), dupes = new Set<string>();
  for (const r of rows) { const key = r.label.trim().toLowerCase(); if (key && seen.has(key)) dupes.add(r.label.trim()); seen.add(key); }
  if (dupes.size) warn('data.rows', `${[...dupes].map(d => `“${d}”`).join(', ')} appear${dupes.size > 1 ? '' : 's'} more than once, so readers can’t tell the rows apart. Give each row its own label.`);
  if (converted) warn('data.rows', `${converted} value${converted > 1 ? 's were' : ' was'} written as text and converted to numbers.`);

  const width = Math.max(...rows.map(r => r.values.length));
  if (!isMultiSeries(type) && width > 1) warn('data.rows', `A ${info.name.toLowerCase()} uses one value per row; only the first is drawn.`);
  if (type === 'bullet' && width < 2) err('data.rows', 'A bullet chart needs two values per row: the main value and the one to compare it to.');
  if (isMultiSeries(type) && width > max) warn('data.rows', `A ${info.name.toLowerCase()} shows up to ${max} values per row; only the first ${max} are drawn.`);
  const ragged = rows.filter(r => r.values.length && r.values.length < Math.min(width, max)).length;
  if (ragged && isMultiSeries(type)) warn('data.rows', `${ragged} row${ragged > 1 ? 's have' : ' has'} fewer values than the others; the missing ones are drawn as 0.`);

  let series: string[] | undefined;
  if (isMultiSeries(type)) {
    const want = Math.min(width, max);
    const given = Array.isArray(data.series) ? (data.series as unknown[]).map(v => String(v ?? '')) : [];
    if (given.length < want) warn('data.series', `data.series should name each of the ${want} value columns; missing names were filled in.`);
    series = given.slice(0, want);
    const defaults = type === 'bullet' ? ['Main', 'Comparison'] : [];
    while (series.length < want) series.push(defaults[series.length] ?? `Series ${series.length + 1}`);
  }

  // ── Highlight: resolve names to positions ──────────────────────────────
  const kinds = HIGHLIGHT_KIND[type];
  let highlight: ChartSpecV1['highlight'];
  const resolve = (ref: unknown, list: string[], what: string, path: string): number | undefined => {
    if (ref === undefined || ref === null) return undefined;
    if (typeof ref === 'number' && Number.isInteger(ref) && ref >= 0 && ref < list.length) return ref;
    const i = list.findIndex(l => l.trim().toLowerCase() === String(ref).trim().toLowerCase());
    if (i >= 0) return i;
    warn(path, `The highlighted ${what} “${String(ref)}” isn’t in the data, so nothing is highlighted.`);
    return undefined;
  };
  if (raw.highlight !== undefined && raw.highlight !== null) {
    if (kinds.includes('boolean')) {
      if (typeof raw.highlight === 'boolean') highlight = raw.highlight;
      else warn('highlight', 'A donut’s highlight is true or false.');
    } else if (!isObj(raw.highlight)) {
      warn('highlight', `“highlight” should name a ${kinds.join(' or ')}, such as { "${kinds[0]}": "…" }.`);
    } else {
      const h = raw.highlight;
      const labels = rows.map(r => r.label);
      const out: { row?: number; series?: number; column?: number } = {};
      for (const k of ['row', 'series', 'column'] as const) {
        if (h[k] === undefined) continue;
        if (!kinds.includes(k)) { warn(`highlight.${k}`, `A ${info.name.toLowerCase()} highlights a ${kinds.join(' or ')}, not a ${k}.`); continue; }
        const i = resolve(h[k], k === 'row' ? labels : series ?? [], k, `highlight.${k}`);
        if (i !== undefined) out[k] = i;
      }
      if (out.row !== undefined && out.column !== undefined) { warn('highlight', 'Only one row or one column can be highlighted; the row was kept.'); delete out.column; }
      if (Object.keys(out).length) highlight = out;
    }
  }

  // ── Options ────────────────────────────────────────────────────────────
  const pick = <T extends string>(v: unknown, allowed: readonly T[], path: string, fallback?: T): T | undefined => {
    if (v === undefined) return fallback;
    if (allowed.includes(v as T)) return v as T;
    const loose = typeof v === 'string' ? allowed.find(a => a.toLowerCase() === v.trim().toLowerCase().replace(/[\s_]+/g, '-')) : undefined;
    if (loose) return loose;
    warn(path, `“${String(v)}” isn’t an option for ${path}; use one of: ${allowed.join(', ')}.`);
    return fallback;
  };
  const bool = (v: unknown, path: string): boolean | undefined => {
    if (v === undefined) return undefined;
    if (typeof v === 'boolean') return v;
    warn(path, `${path} should be true or false.`);
    return undefined;
  };

  let format: ChartSpecV1['format'];
  if (isObj(raw.format) && usesFormat(type)) {
    format = { unit: pick(raw.format.unit, ['none', 'dollar', 'percent'] as const, 'format.unit'), abbreviate: bool(raw.format.abbreviate, 'format.abbreviate') };
  } else if (raw.format !== undefined && !usesFormat(type)) warn('format', `A ${info.name.toLowerCase()} doesn’t use number formatting; it was ignored.`);

  // Shares written as fractions (0.62 for 62%) would be drawn as 0.62%.
  const allVals = rows.flatMap(r => r.values);
  const fractions = allVals.length > 0 && allVals.every(v => v >= 0 && v <= 1) && allVals.some(v => v > 0 && v < 1);
  const showsPercent = type === 'stacked' || type === 'donut' || format?.unit === 'percent';
  if (fractions && showsPercent) warn('data.rows', 'All values are between 0 and 1, so they’re drawn as less than 1%. If they’re fractions (0.62 for 62%), multiply them by 100.');

  const values = usesValues(type) ? bool(raw.values, 'values') : undefined;

  let order: ChartSpecV1['order'];
  if (raw.order !== undefined) {
    if (type === 'stacked') order = pick(raw.order, ['size', 'data'] as const, 'order');
    else warn('order', `Only a horizontal stacked bar chart uses order; it was ignored.`);
  }

  let axes: ChartSpecV1['axes'];
  if (isObj(raw.axes)) {
    axes = {};
    for (const side of ['x', 'y'] as const) {
      const a = raw.axes[side];
      if (a === undefined) continue;
      const fields = (axisFields[side][type] ?? []) as string[];
      if (!isObj(a)) { warn(`axes.${side}`, `axes.${side} should be an object.`); continue; }
      const ignored = Object.keys(a).filter(k => !fields.includes(k));
      if (ignored.length) warn(`axes.${side}`, `A ${info.name.toLowerCase()} doesn’t use axes.${side}.${ignored.join(`, axes.${side}.`)}; ignored.`);
      const out: Record<string, unknown> = {};
      if (fields.includes('title') && a.title !== undefined) out.title = String(a.title);
      if (fields.includes('labels')) out.labels = pick(a.labels, ['angled', 'horizontal'] as const, `axes.${side}.labels`);
      if (fields.includes('numbers')) out.numbers = bool(a.numbers, `axes.${side}.numbers`);
      if (fields.includes('labelEvery')) out.labelEvery = pick(a.labelEvery, ['start-end', 'every-other'] as const, `axes.${side}.labelEvery`);
      if (fields.includes('density')) out.density = pick(a.density, ['less', 'medium', 'more'] as const, `axes.${side}.density`);
      Object.keys(out).forEach(k => out[k] === undefined && delete out[k]);
      if (Object.keys(out).length) (axes as any)[side] = out;
    }
  }

  let donut: ChartSpecV1['donut'];
  if (type === 'donut' && isObj(raw.donut)) {
    const size = (v: unknown, path: string, lo: number, hi: number) => {
      if (v === undefined) return undefined;
      const n = Number(v);
      if (!Number.isFinite(n)) { warn(path, `${path} should be a number.`); return undefined; }
      const c = Math.min(hi, Math.max(lo, Math.round(n)));
      if (c !== n) warn(path, `${path} was kept between ${lo} and ${hi}.`);
      return c;
    };
    // The renderer fits the ring to the space itself, so only unreasonable sizes are refused.
    donut = { outer: size(raw.donut.outer, 'donut.outer', 10, 2000), inner: size(raw.donut.inner, 'donut.inner', 0, 2000) };
  }

  const style: ChartSpecV1['style'] = {};
  if (raw.style !== undefined && !isObj(raw.style)) warn('style', 'style should be an object.');
  const st = isObj(raw.style) ? raw.style : {};
  if (st.theme !== undefined) {
    if (['line', 'bullet', 'grouped'].includes(type)) warn('style.theme', `A ${info.name.toLowerCase()} is always on white, so the theme was ignored.`);
    else style.theme = pick(st.theme, THEME_NAMES, 'style.theme', 'light');
  }
  if (st.highlightColor !== undefined) {
    if (['line', 'bullet', 'grouped'].includes(type)) style.highlightColor = pick(String(st.highlightColor).toLowerCase(), ['blue', 'red', 'purple'] as const, 'style.highlightColor');
    else warn('style.highlightColor', 'Only line, bullet and grouped charts choose a highlight color; the theme sets it for this chart.');
  }

  let canvas: ChartSpecV1['canvas'];
  if (isObj(raw.canvas)) {
    const c = raw.canvas;
    if (c.width !== undefined || c.height !== undefined) {
      const dim = (v: unknown, path: string) => {
        const n = Math.round(Number(v));
        if (!Number.isFinite(n)) { err(path, `${path} should be a number of pixels.`); return 1500; }
        if (n < CUSTOM_MIN || n > CUSTOM_MAX) warn(path, `${path} was kept between ${CUSTOM_MIN} and ${CUSTOM_MAX} pixels.`);
        return Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, n));
      };
      canvas = { width: dim(c.width ?? c.height, 'canvas.width'), height: dim(c.height ?? c.width, 'canvas.height') };
    } else canvas = { size: pick(c.size, ['square', 'vertical', 'wide'] as const, 'canvas.size', 'square') };
  }

  const spec: ChartSpecV1 = { spec: SPEC_ID, type, data: { ...(series ? { series } : {}), rows: rows.map(r => ({ label: r.label, values: r.values.slice(0, Math.max(1, max)) })) } };
  const title = text('title'), caption = text('caption'), source = text('source'), alt = text('alt');
  if (title) spec.title = title;
  if (caption) spec.caption = caption;
  if (source) spec.source = source;
  if (alt) spec.alt = alt;
  if (highlight !== undefined) spec.highlight = highlight;
  if (format) spec.format = format;
  if (values !== undefined) spec.values = values;
  if (axes && Object.keys(axes).length) spec.axes = axes;
  if (order) spec.order = order;
  if (donut) spec.donut = donut;
  if (Object.keys(style).length) spec.style = style;
  if (canvas) spec.canvas = canvas;

  if (errors.length) return { errors, warnings };

  // ── Does the data suit the chart? Same rules as ChartGen's chart step. ──
  const settings = specToSettings(spec);
  const fit = assessCurrent(settings);
  if (fit.level === 'blocked') err('type', `This data doesn’t fit a ${info.name.toLowerCase()}. ${fit.reason}`);
  else if (fit.level === 'caution' && fit.reason) warn('type', fit.reason);

  return errors.length ? { errors, warnings } : { spec, settings, errors, warnings };
};
