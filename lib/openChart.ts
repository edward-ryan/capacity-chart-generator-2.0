import { parseLooseJson } from './spec/parse';
import { ChartSettings } from '../types';
import { parseSettingsFile } from './settingsFile';
import { SpecProblem, validateSpec } from './spec';

export interface OpenResult {
  settings?: ChartSettings;
  /** Shown after opening: what was fixed or ignored. */
  notes: string[];
  /** Why it couldn't be opened, one problem per line. */
  errors: string[];
  kind?: 'spec' | 'chart-file';
}

const said = (p: SpecProblem) => p.message;

/** True when the text or object looks like a chart spec rather than a ChartGen chart file. */
export const looksLikeSpec = (v: unknown): boolean => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  return o.spec !== undefined || (o.type !== undefined && o.data !== undefined && o.chartType === undefined && o.settings === undefined);
};

/**
 * Opens a ChartGen chart file or a chart spec, from a file or pasted text.
 * Code fences around pasted JSON (```json … ```) are ignored.
 */
export const openChart = (text: string): OpenResult => {
  const parsed = parseLooseJson(text);
  if (!parsed.ok) return { notes: [], errors: ['This isn’t valid JSON, so it can’t be opened. Check for a missing comma, quote or bracket.'] };
  const json = parsed.value;
  const cleaned = JSON.stringify(json);
  if (looksLikeSpec(json)) {
    const r = validateSpec(json);
    const notes = [...parsed.notes, ...r.warnings.map(said)];
    return r.settings
      ? { settings: r.settings, notes, errors: [], kind: 'spec' }
      : { notes, errors: r.errors.map(said), kind: 'spec' };
  }
  const r = parseSettingsFile(cleaned);
  return r.settings
    ? { settings: r.settings, notes: r.notes, errors: [], kind: 'chart-file' }
    : { notes: r.notes, errors: [r.error || 'This file couldn’t be opened.'], kind: 'chart-file' };
};
