import { ChartDataRow } from '../types';
import { parseLooseNumber } from './format';

export interface ImportResult {
  rows: ChartDataRow[];
  skipped: { line: number; text: string; reason: string }[];
  headerSkipped: boolean;
  extraColumns: boolean;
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
  const result: ImportResult = { rows: [], skipped: [], headerSkipped: false, extraColumns: false };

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
      } else {
        result.skipped.push({ line: lineNo, text: line, reason: `“${cells[1]}” isn’t a number` });
      }
      firstContentLine = false;
      return;
    }
    firstContentLine = false;
    result.rows.push({ label: cells[0], value });
  });
  return result;
};

export const describeImport = (r: ImportResult): string[] => {
  const msgs: string[] = [];
  msgs.push(`Imported ${r.rows.length} row${r.rows.length === 1 ? '' : 's'}.`);
  if (r.headerSkipped) msgs.push('The first row looked like a header, so it was skipped.');
  r.skipped.slice(0, 5).forEach(s => msgs.push(`Line ${s.line} skipped: ${s.reason}.`));
  if (r.skipped.length > 5) msgs.push(`${r.skipped.length - 5} more lines skipped.`);
  if (r.extraColumns) msgs.push('Only the first value column was used. Charts with more than one series are coming.');
  return msgs;
};
