import React, { useEffect, useRef, useState } from 'react';
import { ChartSettings, ChartType, ChartTypeId, CheckIssue, StepId } from '../types';
import { Button, Field, Icon, Label, Section, Segmented, ShowToggle, inputCls } from './ui';
import { ChartPicker } from './ChartPicker';
import { chartInfo, suggestChart } from '../lib/chartTypes';
import { describeImport, parseTable } from '../lib/csv';
import { cleanNumber, formatPlain, parseLooseNumber } from '../lib/format';
import { summarize } from '../lib/checks';
import { assessAll, assessCurrent, bestAlternative, isSampleData } from '../lib/chartFit';
import { LINE_HIGHLIGHTS, MAX_SERIES, seriesCount, seriesName, seriesValue, withSeriesValue } from '../lib/series';
import { lineStyles } from '../lib/draw/line';
import { ChartDataRow } from '../types';

type Update = (patch: Partial<ChartSettings>, groupKey?: string) => void;

interface StepProps {
  s: ChartSettings;
  update: Update;
  issues: CheckIssue[];
}

const IssueList = ({ issues, onGo }: { issues: CheckIssue[]; onGo?: (step: StepId) => void }) => {
  if (!issues.length) return null;
  const style = {
    error: { icon: 'error', cls: 'border-red-900/60 bg-red-900/20 text-red-300' },
    warning: { icon: 'warning', cls: 'border-amber-800/60 bg-amber-900/15 text-amber-300' },
    adjusted: { icon: 'auto_fix_high', cls: 'border-[#3a3a40] bg-[#202023] text-[#c7c3dc]' },
  } as const;
  return (
    <ul className="space-y-2" aria-live="polite">
      {issues.map(i => (
        <li key={i.id} className={`flex items-start gap-2 rounded border p-2.5 font-mono text-[11px] leading-snug ${style[i.severity].cls}`}>
          <Icon name={style[i.severity].icon} className="!text-[16px] shrink-0" />
          <div className="flex-1 space-y-1">
            <p>{i.message}</p>
            {i.fix && <p className="opacity-75">{i.fix}</p>}
          </div>
          {onGo && i.step && (
            <button type="button" onClick={() => onGo(i.step!)} className="shrink-0 underline underline-offset-2 opacity-80 hover:opacity-100 uppercase tracking-wider text-[10px]">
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
    <div role="alert" className="rounded border border-red-900/60 bg-red-900/20 p-3 font-mono text-[11px] leading-snug text-red-200 space-y-2.5">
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

/** Data grid for the line chart: one column per line (series), up to 5. */
const LineDataGrid: React.FC<{ s: ChartSettings; update: Update }> = ({ s, update }) => {
  const count = seriesCount(s);
  const names = Array.from({ length: count }, (_, j) => s.seriesNames?.[j] ?? `Series ${j + 1}`);
  const highlighted = Math.min(Math.max(0, s.highlightedIndex ?? 0), count - 1);
  const styles = lineStyles(count, highlighted, s.lineHighlightColor || LINE_HIGHLIGHTS[0].hex);
  const rows = s.data;

  const setName = (j: number, v: string) => { const n = [...names]; n[j] = v; update({ seriesNames: n }, `series-${j}`); };
  const addSeries = () => update({ seriesNames: [...names, `Series ${count + 1}`], data: rows.map(r => withSeriesValue(r, count, 0)) });
  const removeSeries = (j: number) => {
    const data: ChartDataRow[] = rows.map(r => {
      const vals = Array.from({ length: count }, (_, i) => seriesValue(r, i)).filter((_, i) => i !== j);
      return vals.length > 1 ? { label: r.label, value: vals[0], more: vals.slice(1) } : { label: r.label, value: vals[0] ?? 0 };
    });
    const h = highlighted === j ? 0 : highlighted > j ? highlighted - 1 : highlighted;
    update({ seriesNames: names.filter((_, i) => i !== j), data, highlightedIndex: h });
  };
  const setCell = (i: number, j: number, v: number) => update({ data: rows.map((r, k) => (k === i ? withSeriesValue(r, j, v) : r)) }, `cell-${i}-${j}`);
  const setLabel = (i: number, v: string) => update({ data: rows.map((r, k) => (k === i ? { ...r, label: v } : r)) }, `label-${i}`);
  const addRow = () => update({ data: [...rows, { label: '', value: 0, ...(count > 1 ? { more: Array(count - 1).fill(0) } : {}) }] });
  const removeRow = (i: number) => update({ data: rows.filter((_, k) => k !== i) });
  const valueW = 'flex-1 min-w-0';

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label>Lines ({count} of {MAX_SERIES})</Label>
        {names.map((name, j) => (
          <div key={j} className="flex gap-1.5 items-center">
            <button type="button" onClick={() => update({ highlightedIndex: j })} aria-pressed={highlighted === j} aria-label={`Highlight ${name || `line ${j + 1}`}`}
              className={`p-1.5 rounded ${highlighted === j ? 'text-[#BFB9DA]' : 'text-zinc-600 hover:text-zinc-400'}`}>
              <span aria-hidden="true" className="material-symbols-outlined select-none !text-[18px]" style={highlighted === j ? { fontVariationSettings: "'FILL' 1" } : undefined}>star</span>
            </button>
            <LineSwatch {...styles[j]} />
            <input aria-label={`Name for line ${j + 1}`} value={name} onChange={e => setName(j, e.target.value)} className={`${inputCls} flex-1 min-w-0`} />
            <button type="button" disabled={count === 1} onClick={() => removeSeries(j)} aria-label={`Remove line ${j + 1}`} className="p-1.5 text-zinc-600 hover:text-red-400 disabled:invisible">
              <Icon name="close" className="!text-[18px]" />
            </button>
          </div>
        ))}
        {count < MAX_SERIES && <Button onClick={addSeries}><Icon name="add" className="!text-[16px]" />Add line</Button>}
        <p className="font-mono text-[11px] text-[#a1a1aa]">Star the line to highlight. It’s drawn in the highlight color, on top.</p>
      </div>

      <div className="space-y-2" role="table" aria-label="Chart data">
        <div role="row" className="flex gap-1.5 items-center font-mono text-[10px] uppercase tracking-wider text-[#a1a1aa]">
          <span className="w-[88px] shrink-0 pl-1">Date</span>
          {names.map((n, j) => <span key={j} className={`${valueW} truncate text-right pr-1`} title={n}>{n || `Line ${j + 1}`}</span>)}
          <span className="w-[30px] shrink-0" />
        </div>
        {rows.map((row, i) => (
          <div key={i} role="row" className="flex gap-1.5 items-center">
            <input aria-label={`Date or period for row ${i + 1}`} value={row.label} onChange={e => setLabel(i, e.target.value)} className={`${inputCls} !w-[88px] shrink-0 !px-2 !text-[11px]`} />
            {names.map((n, j) => (
              <ValueInput key={j} width={valueW} compact={count > 2} label={`${n || `Line ${j + 1}`}, row ${i + 1}`} value={seriesValue(row, j)} invalid={seriesValue(row, j) < 0} onChange={v => setCell(i, j, v)} />
            ))}
            <button type="button" onClick={() => removeRow(i)} aria-label={`Remove row ${i + 1}`} className="p-1.5 text-zinc-600 hover:text-red-400">
              <Icon name="close" className="!text-[18px]" />
            </button>
          </div>
        ))}
        <button type="button" onClick={addRow} className="w-full p-3 border border-dashed border-[#2e2e33] rounded font-mono text-[11px] text-[#a1a1aa] hover:border-[#BFB9DA] hover:text-[#BFB9DA] uppercase tracking-widest">
          + Add row
        </button>
        <p className="font-mono text-[11px] text-[#a1a1aa]">{rows.length} points. Labels can be months, years, dates or durations like 1:30.</p>
      </div>
    </div>
  );
};

// ── 1 Data ─────────────────────────────────────────────────────────────────
export const DataStep: React.FC<StepProps & FitActions> = ({ s, update, issues, onSwitch, onConvert }) => {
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
  const applyImport = (text: string) => {
    const r = parseTable(text);
    setImportMsgs(describeImport(r, isLine));
    if (!r.rows.length) return;
    if (isLine) {
      const count = Math.min(MAX_SERIES, r.seriesCount);
      const names = Array.from({ length: count }, (_, j) => r.seriesNames?.[j] || `Series ${j + 1}`);
      const data = r.rows.map(row => ({ ...row, more: row.more?.slice(0, count - 1) }));
      update({ data, seriesNames: names, highlightedIndex: 0 });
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
  const stepIssues = issues.filter(i => i.step === 'data' && i.severity !== 'adjusted');

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="text-[16px] font-mono font-normal">Add your data</h2>
        <p className="font-mono text-[12px] leading-relaxed text-[#a1a1aa]">
          {isDonut ? 'A donut shows one value out of 100%.'
            : s.chartType === 'stacked' ? 'Enter shares that add up to 100%.'
            : isLine ? 'Add a row for each date or period, and a column for each line.'
            : 'Enter a label and value for each category. Star one to make it wider.'}
        </p>
      </div>

      <div className="flex gap-2">
        <Button onClick={() => setPasteOpen(o => !o)} aria-expanded={pasteOpen}><Icon name="content_paste" className="!text-[16px]" />Paste</Button>
        <Button onClick={() => fileRef.current?.click()}><Icon name="upload" className="!text-[16px]" />Import CSV</Button>
        <input ref={fileRef} type="file" accept=".csv,text/csv,.tsv,.txt" className="hidden" onChange={onCsv} aria-label="Import CSV file" />
      </div>

      {pasteOpen && (
        <div className="space-y-2">
          <Label htmlFor="paste-area">{isLine ? 'Paste from a spreadsheet: dates, then one column per line. A header row names the lines.' : 'Paste two columns from a spreadsheet: label, value'}</Label>
          <textarea id="paste-area" rows={5} value={pasted} onChange={e => setPasted(e.target.value)} className={`${inputCls} resize-y`} placeholder={isLine ? 'Month\tMobile\tDesktop\nAug 25\t80000\t42000' : 'Curious\t35\nOptimistic\t20'} />
          <div className="flex gap-2">
            <Button variant="primary" disabled={!pasted.trim()} onClick={() => { applyImport(pasted); setPasted(''); setPasteOpen(false); }}>Replace data</Button>
            <Button variant="ghost" onClick={() => setPasteOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {importMsgs.length > 0 && (
        <div role="status" className="rounded border border-[#3a3a40] bg-[#202023] p-2.5 font-mono text-[11px] text-[#c7c3dc] space-y-1">
          {importMsgs.map((m, i) => <p key={i}>{m}</p>)}
          <button type="button" className="underline text-[10px] uppercase tracking-wider opacity-70" onClick={() => setImportMsgs([])}>Dismiss</button>
        </div>
      )}

      <FitBanner s={s} onSwitch={onSwitch} onConvert={onConvert} />
      <IssueList issues={stepIssues} />

      {isLine ? <LineDataGrid s={s} update={update} /> : (<>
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
        <button type="button" onClick={addRow} className="w-full p-3 border border-dashed border-[#2e2e33] rounded font-mono text-[11px] text-[#a1a1aa] hover:border-[#BFB9DA] hover:text-[#BFB9DA] uppercase tracking-widest">
          + Add row
        </button>
      )}

      {!isDonut && info.max && rows.length > 0 && (
        <p className={`font-mono text-[11px] ${rows.length > info.max.count ? 'text-amber-300' : 'text-[#a1a1aa]'}`}>
          {rows.length} of {info.max.count} recommended {info.max.noun === 'category' ? 'categories' : `${info.max.noun}s`}
        </p>
      )}

      {s.chartType === 'stacked' && rows.length > 0 && (
        <p className={`font-mono text-[12px] ${total > 100.0001 ? 'text-red-300' : total < 99.9999 ? 'text-amber-300' : 'text-[#E9FF70]'}`}>
          Total: {formatPlain(total)}% of 100%
        </p>
      )}

      {(isDonut ? rows.length > 0 : s.highlightedIndex !== undefined && s.highlightedIndex >= 0) && (
        <label className="flex items-center gap-2 font-mono text-[11px] text-[#a1a1aa] uppercase tracking-wide cursor-pointer">
          <input type="checkbox" checked={s.useHighlightColor} onChange={() => update({ useHighlightColor: !s.useHighlightColor })} style={{ accentColor: '#BFB9DA' }} />
          {isDonut ? 'Use highlight color' : 'Use highlight color on the starred row'}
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
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="text-[16px] font-mono font-normal">What should this chart show?</h2>
        <p className="font-mono text-[12px] leading-relaxed text-[#a1a1aa]">
          {sample ? 'You’re using sample data, so any chart works. Charts that don’t suit your own data will be marked once you add it.'
            : suggestion ? suggestion.reason
            : 'Add data first and a chart will be suggested.'}{' '}Your data is kept when you switch.
        </p>
      </div>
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
  <div className="space-y-5">
    <div className="space-y-1.5">
      <h2 className="text-[16px] font-mono font-normal">Add the words</h2>
      <p className="font-mono text-[12px] leading-relaxed text-[#a1a1aa]">Text wraps to fit the canvas.</p>
    </div>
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
const LIGHT = [
  { bg: '#FFFFFF', fg: '#000000' }, { bg: '#FFFFFF', fg: '#130831' }, { bg: '#C1BBD8', fg: '#000000' },
  { bg: '#C1BBD8', fg: '#130831' }, { bg: '#E9FF70', fg: '#000000' },
];
const DARK = [
  { bg: '#000000', fg: '#FFFFFF' }, { bg: '#130831', fg: '#FFFFFF' }, { bg: '#000000', fg: '#C1BBD8' },
  { bg: '#130831', fg: '#C1BBD8' }, { bg: '#E6194D', fg: '#FFFFFF' }, { bg: '#0D63F8', fg: '#FFFFFF' },
];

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
  const inner = s.innerRadius ?? 300;
  const outer = s.outerRadius ?? 500;
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="text-[16px] font-mono font-normal">Set the look</h2>
      </div>
      <IssueList issues={issues.filter(i => i.step === 'style')} />
      {s.chartType === 'line' ? (
        <Section title="Color">
          <p className="font-mono text-[11px] leading-relaxed text-[#a1a1aa]">Line charts use a white background so every line keeps good contrast. Choose the color of the starred line.</p>
          <div role="radiogroup" aria-label="Highlight line color" className="grid grid-cols-3 gap-2">
            {LINE_HIGHLIGHTS.map(c => {
              const sel = (s.lineHighlightColor || LINE_HIGHLIGHTS[0].hex) === c.hex;
              return (
                <button key={c.hex} type="button" role="radio" aria-checked={sel} onClick={() => update({ lineHighlightColor: c.hex })}
                  className={`h-10 rounded border flex items-center gap-2 px-2.5 bg-white ${sel ? 'ring-2 ring-[#BFB9DA] border-transparent' : 'border-[#2e2e33] hover:border-[#a1a1aa]'}`}>
                  <span className="w-6 h-1 rounded-full" style={{ backgroundColor: c.hex }} />
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#130831]">{c.name}</span>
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

      {(s.chartType === 'bar' || s.chartType === 'line') && (
        <>
          <Section title="Numbers">
            <Label>Unit</Label>
            <Segmented label="Unit" value={s.unitType ?? 'none'} onChange={v => update({ unitType: v })}
              options={[{ value: 'none', label: 'None' }, { value: 'dollar', label: '$ Dollar' }, { value: 'percent', label: '% Percent' }]} />
            <Label>Large numbers</Label>
            <Segmented label="Large numbers" value={s.abbreviateNumbers === false ? 'full' : 'short'} onChange={v => update({ abbreviateNumbers: v === 'short' })}
              options={[{ value: 'short', label: '1.2M' }, { value: 'full', label: '1,200,000' }]} />
            {s.chartType === 'bar' && <div className="flex items-center justify-between"><Label>Values on bars</Label><ShowToggle active={s.showBarValues} onClick={() => update({ showBarValues: !s.showBarValues })} label="values on bars" /></div>}
          </Section>
          <Section title="Y axis">
            <div className="flex items-center justify-between"><Label>Axis numbers</Label><ShowToggle active={s.showYAxisLabels} onClick={() => update({ showYAxisLabels: !s.showYAxisLabels })} label="axis numbers" /></div>
            {s.chartType === 'bar' && <Segmented label="Axis numbers" disabled={!s.showYAxisLabels} value={s.yAxisLabelMode} onChange={v => update({ yAxisLabelMode: v })}
              options={[{ value: 'startEnd', label: 'Start/End' }, { value: 'continuous', label: 'Every other' }]} />}
            <Label>Tick density</Label>
            <Segmented label="Tick density" value={String(s.yAxisDensity) as '0' | '1' | '2'} onChange={v => update({ yAxisDensity: parseInt(v) })}
              options={[{ value: '0', label: 'Less' }, { value: '1', label: 'Medium' }, { value: '2', label: 'More' }]} />
          </Section>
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
          <p className="font-mono text-[11px] text-[#a1a1aa]">The ring shrinks automatically if it won’t fit between the title and source.</p>
        </Section>
      )}
    </div>
  );
};

// ── 5 Export ───────────────────────────────────────────────────────────────
export const ExportStep: React.FC<StepProps & { onGo: (step: StepId) => void; onDownload: (f: 'png' | 'svg' | 'zip' | 'json') => void; blocked?: boolean }> = ({ issues, onGo, onDownload, blocked }) => {
  const sum = summarize(issues);
  const errors = issues.filter(i => i.severity === 'error');
  const warnings = issues.filter(i => i.severity === 'warning');
  const adjusted = issues.filter(i => i.severity === 'adjusted');
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="text-[16px] font-mono font-normal">Final checks</h2>
        <p className="font-mono text-[12px] leading-relaxed text-[#a1a1aa]">
          {sum.errors ? `${sum.errors} thing${sum.errors > 1 ? 's' : ''} to fix before this chart is ready.`
            : sum.warnings ? 'The layout works. Check the notes below.'
            : 'Everything fits and the numbers add up.'}
        </p>
      </div>
      {errors.length > 0 && <div className="space-y-2"><Label>Needs fixing</Label><IssueList issues={errors} onGo={onGo} /></div>}
      {warnings.length > 0 && <div className="space-y-2"><Label>Worth a look</Label><IssueList issues={warnings} onGo={onGo} /></div>}
      {adjusted.length > 0 && <div className="space-y-2"><Label>Adjusted automatically</Label><IssueList issues={adjusted} onGo={onGo} /></div>}
      {!issues.length && (
        <div className="flex items-center gap-2 font-mono text-[12px] text-[#E9FF70]"><Icon name="check_circle" className="!text-[18px]" />Layout check passed</div>
      )}

      <Section title="Download">
        {blocked && (
          <p className="font-mono text-[11px] text-red-300">Images can’t be downloaded while the data doesn’t fit the chart type, because the chart would be misleading. You can still save the chart file.</p>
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
    </div>
  );
};
