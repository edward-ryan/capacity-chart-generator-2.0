import React, { useEffect, useRef, useState } from 'react';
import { ChartSettings, ChartType, ChartTypeId, CheckIssue, StepId } from '../types';
import { Button, Field, Icon, Label, Section, Segmented, ShowToggle, StepIntro, inputCls } from './ui';
import { ChartPicker } from './ChartPicker';
import { chartInfo, suggestChart } from '../lib/chartTypes';
import { describeImport, parseTable } from '../lib/csv';
import { PLACEHOLDER_LABEL } from '../lib/checks';
import { cleanNumber, formatPlain, parseLooseNumber } from '../lib/format';
import { summarize } from '../lib/checks';
import { STACKED_ROUNDING_MAX, assessAll, assessCurrent, bestAlternative, isSampleData } from '../lib/chartFit';
import { LINE_HIGHLIGHTS, highlightColor, highlightsSeries, isMultiSeries, whiteOnly, maxSeriesFor, seriesCount, seriesName, seriesValue, withSeriesValue } from '../lib/series';
import { bulletStyles, groupedStyles } from '../lib/draw/hbar';
import { lineStyles } from '../lib/draw/line';
import { ChartDataRow } from '../types';
import { THEMES } from '../lib/themes';
import { chartForAI, embedCode, formatSpec, settingsToSpec } from '../lib/spec';
import { exportFilename } from './ChartPreview';

type Update = (patch: Partial<ChartSettings>, groupKey?: string) => void;

interface StepProps {
  s: ChartSettings;
  update: Update;
  issues: CheckIssue[];
}

/** A one-click fix shown inside a warning, keyed by the issue's id. */
type IssueActions = Record<string, { label: string; run: () => void }>;

const IssueList = ({ issues, onGo, actions }: { issues: CheckIssue[]; onGo?: (step: StepId) => void; actions?: IssueActions }) => {
  if (!issues.length) return null;
  const style = {
    error: { icon: 'error', cls: 'border-red-900/60 bg-red-900/20 text-red-300' },
    warning: { icon: 'warning', cls: 'border-amber-800/60 bg-amber-900/15 text-amber-300' },
    adjusted: { icon: 'auto_fix_high', cls: 'border-[#3a3a40] bg-[#202023] text-[#c7c3dc]' },
  } as const;
  return (
    <ul className="space-y-2" aria-live="polite">
      {issues.map(i => (
        <li key={i.id} className={`flex items-start gap-2 rounded border p-2.5 text-[14px] leading-[1.6] ${style[i.severity].cls}`}>
          <Icon name={style[i.severity].icon} className="!text-[16px] shrink-0" />
          <div className="flex-1 space-y-1">
            <p>{i.message}</p>
            {actions?.[i.id] ? (
              <button type="button" onClick={actions[i.id].run}
                className="mt-1 inline-flex items-center gap-1.5 rounded border border-current/40 px-2.5 h-8 font-mono text-[11px] uppercase tracking-[0.08em] hover:bg-white/5">
                <Icon name="add" className="!text-[16px]" />{actions[i.id].label}
              </button>
            ) : i.fix && <p className="opacity-75">{i.fix}</p>}
          </div>
          {onGo && i.step && (
            <button type="button" onClick={() => onGo(i.step!)} className="shrink-0 underline underline-offset-2 opacity-80 hover:opacity-100 uppercase tracking-[0.08em] text-[11px]">
              Fix
            </button>
          )}
        </li>
      ))}
    </ul>
  );
};

export interface FitActions {
  onSwitch: (t: ChartType) => void;
  onConvert: () => void;
}

/** Shown when the data no longer suits the chosen chart, with a way out. */
const FitBanner: React.FC<{ s: ChartSettings } & FitActions> = ({ s, onSwitch, onConvert }) => {
  const fit = assessCurrent(s);
  if (fit.level !== 'blocked') return null;
  const alt = bestAlternative(s);
  return (
    <div role="alert" className="rounded border border-red-900/60 bg-red-900/20 p-3 text-[14px] leading-[1.6] text-red-200 space-y-2.5">
      <p className="flex items-start gap-2">
        <Icon name="block" className="!text-[16px] shrink-0" />
        <span>This data doesn’t fit a {chartInfo(s.chartType).name.toLowerCase()}. {fit.reason}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {fit.canConvert && <Button onClick={onConvert}>Convert to % of total</Button>}
        {alt && <Button onClick={() => onSwitch(alt)}>Switch to {chartInfo(alt).name.toLowerCase()}</Button>}
      </div>
    </div>
  );
};

/** Number field that lets people type freely ("-", "1.") and only commits real numbers. */
const ValueInput = ({ value, onChange, suffix, label, invalid, width = 'w-24 shrink-0', compact }: { value: number; onChange: (v: number) => void; suffix?: string; label: string; invalid?: boolean; width?: string; compact?: boolean }) => {
  const [draft, setDraft] = useState(String(value));
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setDraft(String(value)); }, [value]);
  const bad = draft.trim() !== '' && isNaN(parseLooseNumber(draft));
  return (
    <div className={`relative ${width}`}>
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        aria-invalid={bad || invalid}
        value={draft}
        onFocus={() => { focused.current = true; }}
        onBlur={() => { focused.current = false; if (bad || draft.trim() === '') setDraft(String(value)); }}
        onChange={e => {
          setDraft(e.target.value);
          const n = parseLooseNumber(e.target.value);
          if (!isNaN(n)) onChange(n);
        }}
        className={`${inputCls} text-right ${compact ? '!px-1.5 !text-[11px]' : ''} ${suffix ? 'pr-6' : ''} ${bad || invalid ? '!border-red-700' : ''}`}
      />
      {suffix && <span className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[#a1a1aa] pointer-events-none">{suffix}</span>}
    </div>
  );
};

/** Small sample of each line's style, for the series list. */
const LineSwatch = ({ color, dashed }: { color: string; dashed: boolean }) => (
  <svg width="28" height="10" viewBox="0 0 28 10" aria-hidden="true" className="shrink-0">
    <line x1="1" y1="5" x2="27" y2="5" stroke={color === '#000000' ? '#e4e4e7' : color} strokeWidth="3" strokeDasharray={dashed ? '6 4' : undefined} />
  </svg>
);

/** Small sample of each bar series' style, for the series list. */
const BarSwatch = ({ color, hatched }: { color: string; hatched: boolean }) => {
  const c = color === '#000000' ? '#e4e4e7' : color;
  return (
    <svg width="28" height="12" viewBox="0 0 28 12" aria-hidden="true" className="shrink-0">
      {hatched ? [4, 9, 14, 19, 24].map(x => <line key={x} x1={x} y1="0" x2={x} y2="12" stroke={c} strokeWidth="1.5" />)
        : <rect x="1" y="2" width="26" height="8" fill={c} />}
    </svg>
  );
};

const StarButton = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-pressed={on} aria-label={label}
    className={`p-1.5 rounded shrink-0 ${on ? 'text-[#BFB9DA]' : 'text-zinc-600 hover:text-zinc-400'}`}>
    <span aria-hidden="true" className="material-symbols-outlined select-none !text-[18px]" style={on ? { fontVariationSettings: "'FILL' 1" } : undefined}>star</span>
  </button>
);

/**
 * Data grid for charts with more than one value per row: line (up to 5
 * lines), grouped bar (up to 3 bars per group) and bullet (main value +
 * comparison).
 */
const SeriesDataGrid: React.FC<{ s: ChartSettings; update: Update }> = ({ s, update }) => {
  const type = s.chartType;
  const isLine = type === 'line';
  const isBullet = type === 'bullet';
  const isBubble = type === 'bubble';
  const max = maxSeriesFor(type);
  const count = Math.min(max, seriesCount(s));
  const names = Array.from({ length: count }, (_, j) => s.seriesNames?.[j] ?? seriesName(s, j));
  const starSeries = highlightsSeries(type);
  const highlighted = starSeries ? Math.min(Math.max(0, s.highlightedIndex ?? 0), count - 1) : -1;
  const hi = highlightColor(s);
  const lineSt = isLine ? lineStyles(count, highlighted, hi) : [];
  const barSt = isBullet ? bulletStyles() : groupedStyles(count, highlighted, hi);
  const noun = isLine ? 'line' : isBullet ? 'value' : isBubble ? 'column' : 'bar';
  const highCol = isBubble ? s.highlightedColumn ?? -1 : -1;
  const rows = s.data;

  const setName = (j: number, v: string) => { const n = [...names]; n[j] = v; update({ seriesNames: n }, `series-${j}`); };
  const addSeries = () => update({ seriesNames: [...names, `Series ${count + 1}`], data: rows.map(r => withSeriesValue(r, count, 0)) });
  const removeSeries = (j: number) => {
    const data: ChartDataRow[] = rows.map(r => {
      const vals = Array.from({ length: count }, (_, i) => seriesValue(r, i)).filter((_, i) => i !== j);
      return vals.length > 1 ? { label: r.label, value: vals[0], more: vals.slice(1) } : { label: r.label, value: vals[0] ?? 0 };
    });
    const h = highlighted === j ? 0 : highlighted > j ? highlighted - 1 : highlighted;
    if (isBubble) {
      const c = highCol === j ? -1 : highCol > j ? highCol - 1 : highCol;
      update({ seriesNames: names.filter((_, i) => i !== j), data, highlightedColumn: c });
      return;
    }
    update({ seriesNames: names.filter((_, i) => i !== j), data, highlightedIndex: h });
  };
  const setCell = (i: number, j: number, v: number) => update({ data: rows.map((r, k) => (k === i ? withSeriesValue(r, j, v) : r)) }, `cell-${i}-${j}`);
  const setLabel = (i: number, v: string) => update({ data: rows.map((r, k) => (k === i ? { ...r, label: v } : r)) }, `label-${i}`);
  const addRow = () => update({ data: [...rows, { label: '', value: 0, ...(count > 1 ? { more: Array(count - 1).fill(0) } : {}) }] });
  const removeRow = (i: number) => {
    let h = s.highlightedIndex ?? -1;
    if (!starSeries) { if (h === i) h = -1; else if (h > i) h -= 1; }
    update({ data: rows.filter((_, k) => k !== i), highlightedIndex: h });
  };
  // Category names get the room on bullet charts; numbers get it on grouped and line charts.
  const valueW = isBubble && count > 4 ? 'w-[52px] shrink-0' : !isLine && count <= 2 ? 'w-[76px] shrink-0' : 'flex-1 min-w-0';
  const labelW = isLine ? '!w-[88px] shrink-0 !px-2 !text-[11px]' : count > 2 ? '!w-[112px] shrink-0' : 'flex-1 min-w-0';
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>{isLine ? `Lines (${count} of ${max})` : isBullet ? 'Values' : isBubble ? `Columns (${count} of ${max})` : `Bars in each group (${count} of ${max})`}</Label>
        {names.map((name, j) => (
          <div key={j} className="flex gap-1.5 items-center">
            {starSeries && <StarButton on={highlighted === j} label={`Highlight ${name || `${noun} ${j + 1}`}`} onClick={() => update({ highlightedIndex: j })} />}
            {isBubble && <StarButton on={highCol === j} label={`Highlight column ${name || j + 1}`} onClick={() => update({ highlightedColumn: highCol === j ? -1 : j, highlightedIndex: -1 })} />}
            {isLine ? <LineSwatch {...lineSt[j]} /> : !isBubble && <BarSwatch {...barSt[j]} />}
            <input aria-label={`Name for ${noun} ${j + 1}`} value={name} onChange={e => setName(j, e.target.value)} className={`${inputCls} flex-1 min-w-0`} />
            {!isBullet && (
              <button type="button" disabled={count === 1} onClick={() => removeSeries(j)} aria-label={`Remove ${noun} ${j + 1}`} className="p-1.5 text-zinc-600 hover:text-red-400 disabled:invisible">
                <Icon name="close" className="!text-[18px]" />
              </button>
            )}
          </div>
        ))}
        {!isBullet && count < max && <Button onClick={addSeries}><Icon name="add" className="!text-[16px]" />Add {noun}</Button>}
        <p className="text-[14px] leading-[1.6] text-[#a1a1aa]">
          {isLine ? 'Star the line to highlight. It’s drawn in the highlight color, on top.'
            : isBullet ? 'The main value is a solid bar; the comparison is hatched. Star a row to highlight it.'
            : isBubble ? 'Each column is drawn along the top. Star one row or one column to highlight it.'
            : 'Star the bar to highlight in every group.'}
        </p>
      </div>

      <div className={`space-y-2 ${isBubble ? 'overflow-x-auto pb-1' : ''}`} role="table" aria-label="Chart data">
        <div role="row" className="flex gap-1.5 items-center font-mono text-[11px] uppercase tracking-[0.08em] text-[#a1a1aa]">
          {(isBullet || isBubble) && <span className="w-[30px] shrink-0" />}
          <span className={`${isLine ? 'w-[88px] shrink-0' : count > 2 ? 'w-[112px] shrink-0' : 'flex-1 min-w-0'} pl-1`}>{isLine ? 'Date' : isBullet ? 'Category' : isBubble ? 'Row' : 'Group'}</span>
          {names.map((n, j) => <span key={j} className={`${valueW} truncate text-right pr-1`} title={n}>{n || `${noun} ${j + 1}`}</span>)}
          <span className="w-[30px] shrink-0" />
        </div>
        {rows.map((row, i) => (
          <div key={i} role="row" className="flex gap-1.5 items-center">
            {(isBullet || isBubble) && <StarButton on={s.highlightedIndex === i} label={`Highlight ${row.label || `row ${i + 1}`}`} onClick={() => update({ highlightedIndex: s.highlightedIndex === i ? -1 : i, highlightedColumn: -1 })} />}
            <input aria-label={`${isLine ? 'Date or period' : 'Label'} for row ${i + 1}`} value={row.label} onChange={e => setLabel(i, e.target.value)} className={`${inputCls} ${labelW}`} />
            {names.map((n, j) => (
              <ValueInput key={j} width={valueW} compact={count > 2} label={`${n || `${noun} ${j + 1}`}, row ${i + 1}`} value={seriesValue(row, j)} invalid={seriesValue(row, j) < 0} onChange={v => setCell(i, j, v)} />
            ))}
            <button type="button" onClick={() => removeRow(i)} aria-label={`Remove row ${i + 1}`} className="p-1.5 text-zinc-600 hover:text-red-400 shrink-0">
              <Icon name="close" className="!text-[18px]" />
            </button>
          </div>
        ))}
        <button type="button" onClick={addRow} className="w-full p-3 border border-dashed border-[#2e2e33] rounded font-mono text-[11px] text-[#a1a1aa] hover:border-[#BFB9DA] hover:text-[#BFB9DA] uppercase tracking-[0.08em]">
          + Add row
        </button>
        {isLine && <p className="text-[14px] leading-[1.6] text-[#a1a1aa]">Labels can be months, years, dates or durations like 1:30.</p>}
      </div>
    </div>
  );
};

// ── 1 Data ─────────────────────────────────────────────────────────────────
export const DataStep: React.FC<StepProps & FitActions & { onOpenSpec?: (text: string) => string[] }> = ({ s, update, issues, onSwitch, onConvert, onOpenSpec }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const [importMsgs, setImportMsgs] = useState<string[]>([]);
  const info = chartInfo(s.chartType);
  const isDonut = s.chartType === 'donut';
  const rows = s.data;
  const total = cleanNumber(rows.reduce((a, r) => a + Math.max(0, r.value), 0));

  const setRow = (i: number, patch: Partial<{ label: string; value: number }>) => {
    const data = rows.map((r, j) => (j === i ? { ...r, ...patch } : r));
    update({ data }, `row-${i}-${Object.keys(patch)[0]}`);
  };
  const removeRow = (i: number) => {
    const data = rows.filter((_, j) => j !== i);
    let h = s.highlightedIndex ?? -1;
    if (h === i) h = -1; else if (h > i) h -= 1;
    update({ data, highlightedIndex: h });
  };
  const addRow = () => update({ data: [...rows, { label: `Value ${rows.length + 1}`, value: 0 }] });

  const isLine = s.chartType === 'line';
  const multi = isMultiSeries(s.chartType);
  const applyImport = (text: string) => {
    // A pasted chart spec (from ChartGen or an AI tool) opens as a whole chart.
    if (onOpenSpec && (/^\s*(```(?:json)?\s*)?\{/i.test(text) || /```json/i.test(text) || /["\u201C\u201D]spec["\u201C\u201D]\s*:\s*["\u201C\u201D]capacity-chart/.test(text))) {
      const errs = onOpenSpec(text);
      setImportMsgs(errs.length ? errs : ['Opened the chart spec.']);
      return;
    }
    const r = parseTable(text);
    const max = maxSeriesFor(s.chartType);
    setImportMsgs(describeImport(r, max));
    if (!r.rows.length) return;
    if (multi) {
      const count = s.chartType === 'bullet' ? 2 : Math.min(max, r.seriesCount);
      const names = Array.from({ length: count }, (_, j) => r.seriesNames?.[j] || seriesName({ ...s, seriesNames: [] }, j));
      const data = r.rows.map(row => (count > 1 ? { ...row, more: (row.more || []).slice(0, count - 1) } : { label: row.label, value: row.value }));
      update({ data, seriesNames: names, highlightedIndex: highlightsSeries(s.chartType) ? Math.min(Math.max(0, s.highlightedIndex ?? 0), count - 1) : -1 });
    } else {
      update({ data: r.rows.map(({ label, value }) => ({ label, value })), highlightedIndex: -1 });
    }
  };
  const onCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) file.text().then(applyImport);
  };

  const visibleRows = isDonut ? rows.slice(0, 1) : rows;
  // Stacked bars that don't reach 100%: one click adds the missing share as a new row.
  const [focusRow, setFocusRow] = useState(-1);
  const remaining = cleanNumber(100 - total);
  const actions: IssueActions = s.chartType === 'stacked' && remaining > 0 && total > 0 ? {
    'under-100': {
      label: `Add a row for the remaining ${formatPlain(remaining)}%`,
      run: () => { update({ data: [...rows, { label: PLACEHOLDER_LABEL, value: remaining }] }); setFocusRow(rows.length); },
    },
  } : {};
  const stepIssues = issues.filter(i => i.step === 'data' && i.severity !== 'adjusted');

  return (
    <div className="space-y-4">
      <StepIntro step="Step 2 — Data" title="Input or Upload Data">{isDonut ? 'A donut shows one value out of 100%.'
            : s.chartType === 'stacked' ? 'Enter shares that add up to 100%.'
            : isLine ? 'Add a row for each date or period, and a column for each line.'
            : s.chartType === 'bullet' ? 'Add a row for each category, with a main value and a value to compare it to.'
            : s.chartType === 'grouped' ? 'Add a row for each group, and a column for each bar in the group.'
            : s.chartType === 'bubble' ? 'Add a row for each category down the side, and a column for each category along the top. Up to 10 of each.'
            : 'Enter a label and value for each category. Star a row to highlight it.'}</StepIntro>

      <div className="flex gap-2">
        <Button onClick={() => setPasteOpen(o => !o)} aria-expanded={pasteOpen}><Icon name="content_paste" className="!text-[16px]" />Paste</Button>
        <Button onClick={() => fileRef.current?.click()}><Icon name="upload" className="!text-[16px]" />Import CSV</Button>
        <input ref={fileRef} type="file" accept=".csv,text/csv,.tsv,.txt" className="hidden" onChange={onCsv} aria-label="Import CSV file" />
      </div>

      {pasteOpen && (
        <div className="space-y-2">
          <Label htmlFor="paste-area">{isLine ? 'Paste from a spreadsheet: dates, then one column per line. A header row names the lines.'
            : s.chartType === 'bullet' ? 'Paste from a spreadsheet: label, main value, comparison. A header row names the values.'
            : s.chartType === 'grouped' ? 'Paste from a spreadsheet: group, then one column per bar (up to 3). A header row names the bars.'
            : s.chartType === 'bubble' ? 'Paste from a spreadsheet: row label, then up to 10 value columns. A header row names the columns.'
            : 'Paste two columns from a spreadsheet: label, value.'} Or paste a chart spec to open it.</Label>
          <textarea id="paste-area" rows={5} value={pasted} onChange={e => setPasted(e.target.value)} className={`${inputCls} resize-y`} placeholder={isLine ? 'Month\tMobile\tDesktop\nAug 25\t80000\t42000' : multi ? 'Barrier\tArts\tMarketing\nTraining\t65\t62' : 'Curious\t35\nOptimistic\t20'} />
          <div className="flex gap-2">
            <Button variant="primary" disabled={!pasted.trim()} onClick={() => { applyImport(pasted); setPasted(''); setPasteOpen(false); }}>Replace data</Button>
            <Button variant="ghost" onClick={() => setPasteOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {importMsgs.length > 0 && (
        <div role="status" className="rounded border border-[#3a3a40] bg-[#202023] p-2.5 text-[14px] leading-[1.6] text-[#c7c3dc] space-y-1">
          {importMsgs.map((m, i) => <p key={i}>{m}</p>)}
          <button type="button" className="underline text-[11px] uppercase tracking-[0.08em] opacity-70" onClick={() => setImportMsgs([])}>Dismiss</button>
        </div>
      )}

      <FitBanner s={s} onSwitch={onSwitch} onConvert={onConvert} />
      <IssueList issues={stepIssues} actions={actions} />

      {multi ? <SeriesDataGrid s={s} update={update} /> : (<>
      <div className="space-y-2" role="table" aria-label="Chart data">
        {visibleRows.map((row, i) => (
          <div key={i} role="row" className="flex gap-1.5 items-center group">
            {!isDonut && (
              <button
                type="button"
                onClick={() => update({ highlightedIndex: s.highlightedIndex === i ? -1 : i })}
                aria-pressed={s.highlightedIndex === i}
                aria-label={`Highlight ${row.label || `row ${i + 1}`}`}
                className={`p-1.5 rounded ${s.highlightedIndex === i ? 'text-[#BFB9DA]' : 'text-zinc-600 hover:text-zinc-400'}`}
              >
                <span aria-hidden="true" className="material-symbols-outlined select-none !text-[18px]" style={s.highlightedIndex === i ? { fontVariationSettings: "'FILL' 1" } : undefined}>star</span>
              </button>
            )}
            <input
              aria-label={`Label for row ${i + 1}`}
              autoFocus={i === focusRow}
              onFocus={e => { if (i === focusRow) { e.target.select(); setFocusRow(-1); } }}
              value={row.label}
              onChange={e => setRow(i, { label: e.target.value })}
              className={`${inputCls} flex-1 min-w-0`}
            />
            <ValueInput
              label={`Value for row ${i + 1}`}
              value={row.value}
              suffix={info.percentOnly ? '%' : undefined}
              invalid={row.value < 0 || (isDonut && row.value > 100)}
              onChange={v => setRow(i, { value: v })}
            />
            {!isDonut && (
              <button type="button" onClick={() => removeRow(i)} aria-label={`Remove row ${i + 1}`} className="p-1.5 text-zinc-600 hover:text-red-400">
                <Icon name="close" className="!text-[18px]" />
              </button>
            )}
          </div>
        ))}
        {isDonut && rows.length === 0 && (
          <Button onClick={() => update({ data: [{ label: 'Segment A', value: 50 }] })}>Add value</Button>
        )}
      </div>

      {!isDonut && (
        <button type="button" onClick={addRow} className="w-full p-3 border border-dashed border-[#2e2e33] rounded font-mono text-[11px] text-[#a1a1aa] hover:border-[#BFB9DA] hover:text-[#BFB9DA] uppercase tracking-[0.08em]">
          + Add row
        </button>
      )}

      {s.chartType === 'stacked' && rows.length > 0 && (
        <p className={`font-mono text-[11px] uppercase tracking-[0.08em] ${total > STACKED_ROUNDING_MAX + 0.0001 ? 'text-red-300' : total < 99.9999 || total > 100.0001 ? 'text-amber-300' : 'text-[#E9FF70]'}`}>
          Total: {formatPlain(total)}% of 100%
        </p>
      )}

      {s.chartType === 'stacked' && rows.length > 1 && (<div className="pt-3 space-y-2">
        <Label>Segment order</Label>
        <Segmented label="Segment order" value={s.keepOrder ? 'data' : 'size'} onChange={v => update({ keepOrder: v === 'data' })}
          options={[{ value: 'size', label: 'Largest first' }, { value: 'data', label: 'As entered' }]} />
        <p className="text-[12px] text-[#a1a1aa]">Use As entered for answers with a natural order, such as Daily to Never.</p>
      </div>)}

      {isDonut && rows.length > 0 && (
        <label className="flex items-center gap-2 font-mono text-[11px] text-[#a1a1aa] uppercase tracking-[0.08em] cursor-pointer">
          <input type="checkbox" checked={s.useHighlightColor} onChange={() => update({ useHighlightColor: !s.useHighlightColor })} style={{ accentColor: '#BFB9DA' }} />
          Use highlight color
        </label>
      )}
      </>)}
    </div>
  );
};

// ── 2 Chart ────────────────────────────────────────────────────────────────
export const ChartStep: React.FC<StepProps & FitActions & { onPick: (t: ChartType) => void; onConvertTo: (t: ChartType) => void }> = ({ s, onPick, onSwitch, onConvert, onConvertTo }) => {
  const sample = isSampleData(s);
  const suggestion = sample ? null : suggestChart(s.data);
  const fits = assessAll(s);
  return (
    <div className="space-y-4">
      <StepIntro step="Step 1 — Chart" title="Select Chart Type">
        {sample ? 'Data is kept when you switch chart type.'
          : suggestion ? `${suggestion.reason} Data is kept when you switch chart type.`
          : 'A chart type is suggested once data is added.'}
      </StepIntro>
      <FitBanner s={s} onSwitch={onSwitch} onConvert={onConvert} />
      <ChartPicker
        compact
        selected={s.chartType as ChartTypeId}
        fits={fits}
        onPick={id => { if (chartInfo(id).available && fits[id].level !== 'blocked') onPick(id as ChartType); }}
        onConvert={id => { if (chartInfo(id).available) onConvertTo(id as ChartType); }}
      />
    </div>
  );
};

// ── 3 Text ─────────────────────────────────────────────────────────────────
export const TextStep: React.FC<StepProps> = ({ s, update, issues }) => (
  <div className="space-y-4">
    <StepIntro step="Step 3 — Text" title="Adjust Chart Labels">Text wraps to fit the canvas.</StepIntro>
    <IssueList issues={issues.filter(i => i.step === 'text')} />
    <Field label="Title" htmlFor="f-title" show={s.showTitle} onToggle={() => update({ showTitle: !s.showTitle })}>
      <textarea id="f-title" rows={2} className={`${inputCls} uppercase resize-none`} value={s.title} onChange={e => update({ title: e.target.value })} />
    </Field>
    <Field label="Caption" htmlFor="f-caption" show={s.showCaption} onToggle={() => update({ showCaption: !s.showCaption })}>
      <textarea id="f-caption" rows={2} className={`${inputCls} resize-none`} value={s.caption} onChange={e => update({ caption: e.target.value })} />
    </Field>
    <Field label="Source" htmlFor="f-source" show={s.showSource} onToggle={() => update({ showSource: !s.showSource })}>
      <textarea id="f-source" rows={2} className={`${inputCls} resize-none`} value={s.source} onChange={e => update({ source: e.target.value })} />
    </Field>
    {s.chartType === 'bubble' && (
      <Field label="Row title" htmlFor="f-ytitle" show={s.showYAxisTitle} onToggle={() => update({ showYAxisTitle: !s.showYAxisTitle })}>
        <input id="f-ytitle" className={`${inputCls} uppercase`} value={s.yAxisTitle} onChange={e => update({ yAxisTitle: e.target.value })} />
      </Field>
    )}
    {(s.chartType === 'bullet' || s.chartType === 'grouped') && (
      <Field label="Value axis title" htmlFor="f-xtitle" show={s.showXAxisLabel} onToggle={() => update({ showXAxisLabel: !s.showXAxisLabel })}>
        <input id="f-xtitle" className={`${inputCls} uppercase`} value={s.xAxisLabel} onChange={e => update({ xAxisLabel: e.target.value })} />
      </Field>
    )}
    {(s.chartType === 'bar' || s.chartType === 'line') && (
      <>
        <Field label="Y-axis title" htmlFor="f-ytitle" show={s.showYAxisTitle} onToggle={() => update({ showYAxisTitle: !s.showYAxisTitle })}>
          <input id="f-ytitle" className={`${inputCls} uppercase`} value={s.yAxisTitle} onChange={e => update({ yAxisTitle: e.target.value })} />
        </Field>
        <Field label="X-axis title" htmlFor="f-xtitle" show={s.showXAxisLabel} onToggle={() => update({ showXAxisLabel: !s.showXAxisLabel })}>
          <input id="f-xtitle" className={`${inputCls} uppercase`} value={s.xAxisLabel} onChange={e => update({ xAxisLabel: e.target.value })} />
        </Field>
      </>
    )}
  </div>
);

// ── 4 Style ────────────────────────────────────────────────────────────────
// The approved color pairs, shared with the chart spec (lib/themes.ts).
const LIGHT = THEMES.filter(x => x.group === 'light');
const DARK = THEMES.filter(x => x.group === 'dark');

export const StyleStep: React.FC<StepProps> = ({ s, update, issues }) => {
  const swatch = (p: { bg: string; fg: string }, i: number) => {
    const sel = s.backgroundColor === p.bg && s.contentColor === p.fg;
    return (
      <button key={`${p.bg}${p.fg}${i}`} type="button" aria-pressed={sel} aria-label={`Background ${p.bg}, content ${p.fg}`}
        onClick={() => update({ backgroundColor: p.bg, contentColor: p.fg })}
        className={`h-10 rounded border flex overflow-hidden ${sel ? 'ring-2 ring-[#BFB9DA] border-transparent' : 'border-[#2e2e33] hover:border-[#a1a1aa]'}`}>
        <span className="w-[70%] h-full" style={{ backgroundColor: p.bg }} />
        <span className="w-[30%] h-full border-l border-[#2e2e33]" style={{ backgroundColor: p.fg }} />
      </button>
    );
  };
  const horizontal = s.chartType === 'bullet' || s.chartType === 'grouped';
  const inner = s.innerRadius ?? 300;
  const outer = s.outerRadius ?? 500;
  return (
    <div className="space-y-4">
      <StepIntro step="Step 4 — Style" title="Edit Chart Styling" />
      <IssueList issues={issues.filter(i => i.step === 'style')} />
      {whiteOnly(s.chartType) ? (
        <Section title="Color">
          <p className="text-[14px] leading-[1.6] text-[#a1a1aa]">{s.chartType === 'line' ? 'Line charts use a white background so every line keeps good contrast. Choose the color of the starred line.'
            : `${chartInfo(s.chartType).name}s use a white background so every bar keeps good contrast. Choose the color of the starred ${s.chartType === 'bullet' ? 'row' : 'bar'}.`}</p>
          <div role="radiogroup" aria-label="Highlight color" className="grid grid-cols-3 gap-2">
            {LINE_HIGHLIGHTS.map(c => {
              const sel = (s.lineHighlightColor || LINE_HIGHLIGHTS[0].hex) === c.hex;
              return (
                <button key={c.hex} type="button" role="radio" aria-checked={sel} onClick={() => update({ lineHighlightColor: c.hex })}
                  className={`h-10 rounded border flex items-center gap-2 px-2.5 bg-white ${sel ? 'ring-2 ring-[#BFB9DA] border-transparent' : 'border-[#2e2e33] hover:border-[#a1a1aa]'}`}>
                  <span className="w-6 h-1 rounded-full" style={{ backgroundColor: c.hex }} />
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#130831]">{c.name}</span>
                </button>
              );
            })}
          </div>
        </Section>
      ) : (
        <Section title="Color">
          <Label>Light</Label>
          <div className="grid grid-cols-3 gap-2">{LIGHT.map(swatch)}</div>
          <Label>Dark</Label>
          <div className="grid grid-cols-3 gap-2">{DARK.map(swatch)}</div>
        </Section>
      )}

      {s.chartType !== 'donut' && s.chartType !== 'stacked' && (
        <>
          <Section title="Numbers">
            <Label>Unit</Label>
            <Segmented label="Unit" value={s.unitType ?? 'none'} onChange={v => update({ unitType: v })}
              options={[{ value: 'none', label: 'None' }, { value: 'dollar', label: '$ Dollar' }, { value: 'percent', label: '% Percent' }]} />
            <Label>Large numbers</Label>
            <Segmented label="Large numbers" value={s.abbreviateNumbers === false ? 'full' : 'short'} onChange={v => update({ abbreviateNumbers: v === 'short' })}
              options={[{ value: 'short', label: '1.2M' }, { value: 'full', label: '1,200,000' }]} />
            {(s.chartType === 'bar' || s.chartType === 'bubble') && <div className="flex items-center justify-between"><Label>{s.chartType === 'bubble' ? 'Values on bubbles' : 'Values on bars'}</Label><ShowToggle active={s.showBarValues} onClick={() => update({ showBarValues: !s.showBarValues })} label={s.chartType === 'bubble' ? 'values on bubbles' : 'values on bars'} /></div>}
          </Section>
          {s.chartType !== 'bubble' && <Section title={horizontal ? 'Value axis' : 'Y axis'}>
            <div className="flex items-center justify-between"><Label>Axis numbers</Label><ShowToggle active={s.showYAxisLabels} onClick={() => update({ showYAxisLabels: !s.showYAxisLabels })} label="axis numbers" /></div>
            {(s.chartType === 'bar' || horizontal) && <Segmented label="Axis numbers" disabled={!s.showYAxisLabels} value={s.yAxisLabelMode} onChange={v => update({ yAxisLabelMode: v })}
              options={[{ value: 'startEnd', label: 'Start/End' }, { value: 'continuous', label: 'Every other' }]} />}
            <Label>Tick density</Label>
            <Segmented label="Tick density" value={String(s.yAxisDensity) as '0' | '1' | '2'} onChange={v => update({ yAxisDensity: parseInt(v) })}
              options={[{ value: '0', label: 'Less' }, { value: '1', label: 'Medium' }, { value: '2', label: 'More' }]} />
          </Section>}
          {s.chartType === 'bar' && <Section title="X labels">
            <Segmented label="X label style" value={s.showAngledLabels ? 'angled' : 'flat'} onChange={v => update({ showAngledLabels: v === 'angled' })}
              options={[{ value: 'angled', label: 'Angled' }, { value: 'flat', label: 'Horizontal' }]} />
          </Section>}
        </>
      )}

      {s.chartType === 'donut' && (
        <Section title="Ring">
          <div className="space-y-1.5">
            <Label htmlFor="r-outer">Outer size: <span className="text-[#e4e4e7]">{outer}</span></Label>
            <input id="r-outer" type="range" min={150} max={700} step={10} value={outer} style={{ accentColor: '#BFB9DA' }} className="w-full"
              onChange={e => { const o = parseInt(e.target.value); update({ outerRadius: o, innerRadius: Math.min(inner, o - 30) }, 'radius'); }} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="r-inner">Hole size: <span className="text-[#e4e4e7]">{inner}</span></Label>
            <input id="r-inner" type="range" min={50} max={outer - 30} step={10} value={Math.min(inner, outer - 30)} style={{ accentColor: '#BFB9DA' }} className="w-full"
              onChange={e => update({ innerRadius: parseInt(e.target.value) }, 'radius')} />
          </div>
          <p className="text-[14px] leading-[1.6] text-[#a1a1aa]">The ring shrinks automatically if it won’t fit between the title and source.</p>
        </Section>
      )}
    </div>
  );
};

/** Copies text to the clipboard and confirms it on the button. */
const CopyButton = ({ label, icon, text, disabled }: { label: string; icon: string; text: () => string; disabled?: boolean }) => {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text()); setState('copied'); }
    catch { setState('failed'); }
    window.setTimeout(() => setState('idle'), 2000);
  };
  return (
    <Button disabled={disabled} onClick={copy} aria-live="polite">
      <Icon name={state === 'copied' ? 'check' : icon} className="!text-[16px]" />
      {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label}
    </Button>
  );
};

// ── 5 Export ───────────────────────────────────────────────────────────────
export const ExportStep: React.FC<StepProps & { onGo: (step: StepId) => void; onDownload: (f: 'png' | 'svg' | 'zip' | 'json' | 'spec') => void; blocked?: boolean }> = ({ s, issues, onGo, onDownload, blocked }) => {
  const sum = summarize(issues);
  const errors = issues.filter(i => i.severity === 'error');
  const warnings = issues.filter(i => i.severity === 'warning');
  const adjusted = issues.filter(i => i.severity === 'adjusted');
  return (
    <div className="space-y-4">
      <StepIntro step="Step 5 — Export" title="Export and Download">{sum.errors ? `${sum.errors} error${sum.errors > 1 ? 's' : ''} to fix before export.`
            : sum.warnings ? `${sum.warnings} warning${sum.warnings > 1 ? 's' : ''} to review.`
            : null}</StepIntro>
      {errors.length > 0 && <div className="space-y-2"><Label>Errors</Label><IssueList issues={errors} onGo={onGo} /></div>}
      {warnings.length > 0 && <div className="space-y-2"><Label>Warnings</Label><IssueList issues={warnings} onGo={onGo} /></div>}
      {adjusted.length > 0 && <div className="space-y-2"><Label>Automatic adjustments</Label><IssueList issues={adjusted} onGo={onGo} /></div>}
      {!issues.length && (
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#E9FF70]"><Icon name="check_circle" className="!text-[18px]" />Layout check passed</div>
      )}

      <Section title="Download">
        {blocked && (
          <p className="text-[14px] leading-[1.6] text-red-300">Images can’t be downloaded while the data doesn’t fit the chart type, because the chart would be misleading. You can still save the chart file.</p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button disabled={blocked} onClick={() => onDownload('png')}><Icon name="image" className="!text-[16px]" />PNG</Button>
          <Button disabled={blocked} onClick={() => onDownload('svg')}><Icon name="draw" className="!text-[16px]" />SVG</Button>
          <Button variant="primary" disabled={blocked} className="col-span-2 h-11" onClick={() => onDownload('zip')}>
            <Icon name="folder_zip" className="!text-[16px]" />{sum.errors && !blocked ? 'Download all anyway' : 'Download all (ZIP)'}
          </Button>
          <Button className="col-span-2" onClick={() => onDownload('json')}><Icon name="save" className="!text-[16px]" />Save chart file to edit later</Button>
        </div>
      </Section>

      <Section title="Chart spec">
        <p className="text-[14px] leading-[1.6] text-[#a1a1aa]">A small JSON file that describes this chart. AI tools and other Capacity sites can read it, and ChartGen can open it. Copy for AI adds a readable summary and data table.</p>
        <div className="grid grid-cols-2 gap-2">
          <CopyButton disabled={blocked} label="Copy spec" icon="data_object" text={() => formatSpec(settingsToSpec(s))} />
          <CopyButton disabled={blocked} label="Copy for AI" icon="content_copy" text={() => chartForAI(s)} />
          <Button className="col-span-2" disabled={blocked} onClick={() => onDownload('spec')}><Icon name="download" className="!text-[16px]" />Download spec</Button>
        </div>
      </Section>

      <Section title="On a web page">
        <p className="text-[14px] leading-[1.6] text-[#a1a1aa]">Code that places this chart on a Capacity web page. Put the spec and PNG from Download all (ZIP) next to the page. The PNG shows if the live chart can’t load.</p>
        <div className="grid grid-cols-1">
          <CopyButton disabled={blocked} label="Copy embed code" icon="code" text={() => embedCode(s, exportFilename(s), `${location.origin}/embed/capacity-chart.js`)} />
        </div>
      </Section>
    </div>
  );
};
