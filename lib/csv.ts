import { ChartDataRow } from '../types';
import { parseLooseNumber } from './format';

export interface ImportResult {
  rows: ChartDataRow[];
  skipped: { line: number; text: string; reason: string }[];
  headerSkipped: boolean;
  extraColumns: boolean;
  /** Names from the header row for each value column, when there was one. */
  seriesNames?: string[];
  /** Number of value columns found (1–5 are used). */
  seriesCount: number;
  /** Extra value cells that were blank or not numbers and were set to 0. */
  zeroedCells: number;
}

/** Splits one line, respecting quotes ("Smith, Jane",45). */
const splitLine = (line: string, delim: string): string[] => {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cur += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      out.push(cur); cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map(c => c.trim());
};

const detectDelimiter = (lines: string[]): string => {
  const sample = lines.slice(0, 10).join('\n');
  if (sample.includes('\t')) return '\t';
  const commas = (sample.match(/,/g) || []).length;
  const semis = (sample.match(/;/g) || []).length;
  return semis > commas ? ';' : ',';
};

/**
 * Reads label/value pairs from CSV or pasted spreadsheet text.
 * Nothing is dropped silently: every skipped line is reported.
 */
export const parseTable = (text: string): ImportResult => {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const delim = detectDelimiter(lines.filter(l => l.trim()));
  const result: ImportResult = { rows: [], skipped: [], headerSkipped: false, extraColumns: false, seriesCount: 1, zeroedCells: 0 };

  let firstContentLine = true;
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    const cells = splitLine(line, delim);
    const lineNo = i + 1;
    if (cells.length < 2) {
      result.skipped.push({ line: lineNo, text: line, reason: 'needs a label and a value' });
      firstContentLine = false;
      return;
    }
    if (cells.slice(2).some(c => c !== '')) result.extraColumns = true;
    const value = parseLooseNumber(cells[1]);
    if (isNaN(value)) {
      if (firstContentLine) {
        result.headerSkipped = true;
        result.seriesNames = cells.slice(1, 11).map(c => c.trim());
      } else {
        result.skipped.push({ line: lineNo, text: line, reason: `“${cells[1]}” isn’t a number` });
      }
      firstContentLine = false;
      return;
    }
    firstContentLine = false;
    const more = cells.slice(2, 11).map(c => parseLooseNumber(c)).map(n => { if (isNaN(n)) { result.zeroedCells++; return 0; } return n; });
    result.seriesCount = Math.max(result.seriesCount, 1 + cells.slice(2, 11).filter(c => c !== '').length);
    result.rows.push(more.length ? { label: cells[0], value, more } : { label: cells[0], value });
  });
  return result;
};

/** Import summary. maxSeries is how many value columns the current chart type shows. */
export const describeImport = (r: ImportResult, maxSeries = 1): string[] => {
  const multiSeries = maxSeries > 1;
  const msgs: string[] = [];
  msgs.push(`Imported ${r.rows.length} row${r.rows.length === 1 ? '' : 's'}.`);
  if (r.headerSkipped) msgs.push(multiSeries && r.seriesCount > 1 ? 'The first row was used as series names.' : 'The first row looked like a header, so it was skipped.');
  r.skipped.slice(0, 5).forEach(s => msgs.push(`Line ${s.line} skipped: ${s.reason}.`));
  if (r.skipped.length > 5) msgs.push(`${r.skipped.length - 5} more lines skipped.`);
  if (r.extraColumns && !multiSeries) msgs.push('Only the first value column was used. Bullet, grouped bar and line charts can show more columns.');
  if (multiSeries && r.zeroedCells) msgs.push(`${r.zeroedCells} empty or non-number cell${r.zeroedCells > 1 ? 's were' : ' was'} set to 0. Check the data grid.`);
  if (multiSeries && r.seriesCount > 1) msgs.push(`Found ${r.seriesCount} series${r.seriesCount > maxSeries ? ` (this chart shows the first ${maxSeries})` : ''}.`);
  return msgs;
};
