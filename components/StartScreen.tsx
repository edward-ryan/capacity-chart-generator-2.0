import React, { useEffect, useRef, useState } from 'react';
import { ChartSettings, ChartType } from '../types';
import { Icon } from './ui';
import { ChartIcon, UseCaseIcon } from './ChartIcons';
import { openChart } from '../lib/openChart';
import { CHART_GROUPS, CHART_TYPES, ChartTypeInfo, chartInfo } from '../lib/chartTypes';

interface StartScreenProps {
  lastSaved?: { settings: ChartSettings; savedAt: string } | null;
  onPick: (type: ChartType) => void;
  onOpen: (s: ChartSettings, notes: string[]) => void;
  onContinue: () => void;
  /** Opens the editor straight away with the sample bar chart. */
  onSkip: () => void;
  /** Forgets the autosaved chart. */
  onClearSaved: () => void;
}

type GroupId = ChartTypeInfo['group'];

/** Which way the content is moving: entering (up on load, forward, back) or leaving. */
type Motion = 'enter-up' | 'enter-fwd' | 'enter-back' | 'leave-fwd' | 'leave-back' | 'exit';

const LEAVE_MS = 240;
const EXIT_MS = 340;
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Staggered entrance order for an element. */
const order = (i: number) => ({ '--i': i } as React.CSSProperties);

// Light theme, from the Figma start screens.
const ink = '#130831', muted = '#5B5670', line = '#DAD6E8', accent = '#4B3F8F';
const label = 'font-mono text-[11px] uppercase tracking-[0.08em]';

/** Capacity logo. Shared with the editor header. */
export const Brand: React.FC<{ dark?: boolean }> = ({ dark }) => (
  <img src="/Capacity_Logo_White_2000w.svg" alt="Capacity Chart Generator" className="h-[22px] w-auto block" style={dark ? undefined : { filter: 'brightness(0)' }} />
);


const LightButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', children, ...rest }) => (
  <button type="button" {...rest}
    className={`${label} border rounded-md px-3.5 h-9 inline-flex items-center gap-1.5 bg-white text-[#130831] border-[#DAD6E8] hover:border-[#4B3F8F] transition-colors ${className}`}>
    {children}
  </button>
);

/**
 * First step for every chart, paced like the data viz guidelines:
 * 1. choose the core use case (parts of a whole, comparison, time series),
 * 2. choose a chart within it.
 */
export const StartScreen: React.FC<StartScreenProps> = ({ lastSaved, onPick, onOpen, onContinue, onSkip, onClearSaved }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteErrors, setPasteErrors] = useState<string[]>([]);
  const [useCase, setUseCase] = useState<GroupId | null>(null);
  const [motion, setMotion] = useState<Motion>('enter-up');
  const [picked, setPicked] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** Plays the leave animation, then swaps the step and plays the enter one. */
  const goTo = (next: GroupId | null) => {
    if (motion.startsWith('leave') || motion === 'exit') return;
    const fwd = next !== null;
    if (reducedMotion()) { setUseCase(next); return; }
    setMotion(fwd ? 'leave-fwd' : 'leave-back');
    timer.current = window.setTimeout(() => { setUseCase(next); setMotion(fwd ? 'enter-fwd' : 'enter-back'); }, LEAVE_MS);
  };
  /** Clears the start screen before the editor slides in. */
  const exitThen = (id: string, then: () => void) => {
    if (motion === 'exit') return;
    if (reducedMotion()) { then(); return; }
    setPicked(id);
    setMotion('exit');
    timer.current = window.setTimeout(then, EXIT_MS);
  };

  const openFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    file.text().then(text => {
      const r = openChart(text);
      if (!r.settings) setErrors(r.errors);
      else { setErrors([]); exitThen('open', () => onOpen(r.settings!, r.notes)); }
    });
  };
  /** Opens a pasted chart spec (or chart file), after checking it. */
  const openPasted = () => {
    const r = openChart(pasteText);
    if (!r.settings) { setPasteErrors(r.errors); return; }
    setPasteOpen(false); setPasteErrors([]);
    exitThen('open', () => onOpen(r.settings!, r.notes));
  };

  const group = CHART_GROUPS.find(g => g.id === useCase);
  const types = (id: GroupId) => CHART_TYPES.filter(c => c.group === id);
  const card = 'text-left rounded-xl border bg-white p-6 flex flex-col gap-5 transition-all';
  const hover = 'hover:border-[#4B3F8F] hover:shadow-[0_4px_24px_rgba(19,8,49,0.08)]';

  return (
    <div className="min-h-screen w-full flex flex-col bg-white" style={{ color: ink }}>
      <header className="h-16 shrink-0 bg-white border-b flex items-center justify-between px-6" style={{ borderColor: line }}>
        <Brand />
        <div className="flex items-center gap-2">
          <LightButton onClick={() => fileRef.current?.click()}><Icon name="folder_open" className="!text-[16px]" />Open saved chart</LightButton>
          <LightButton onClick={() => { setPasteOpen(true); setPasteErrors([]); }}><Icon name="data_object" className="!text-[16px]" />Paste spec</LightButton>
          <LightButton onClick={() => exitThen('skip', onSkip)}>Skip to editor<Icon name="arrow_forward" className="!text-[16px]" /></LightButton>
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={openFile} aria-label="Open saved chart file" />
      </header>

      <div className="flex-1 flex items-start">
      {/* Left rail. Always reserved, so the cards start in the same place on both steps; on step 2 it holds the back rocker. */}
      <div className="w-14 shrink-0 self-stretch relative">
        {group && (
          <button type="button" onClick={() => goTo(null)} aria-label="Back to all use cases"
            className={`${motion === 'leave-back' || motion === 'exit' ? 'cg-rail-out' : 'cg-rail-in'} group sticky top-0 h-[calc(100vh-4rem)] w-full border-r flex flex-col items-center justify-center gap-4 bg-white hover:bg-[#F6F5FA] transition-colors`}
            style={{ borderColor: line, color: muted }}>
            <Icon name="arrow_back" className="!text-[18px] group-hover:text-[#4B3F8F]" />
            <span className={`${label} [writing-mode:vertical-rl] rotate-180 whitespace-nowrap group-hover:text-[#4B3F8F]`}>All use cases</span>
          </button>
        )}
      </div>

      <main key={useCase ?? 'start'} className={`cg-${motion} flex-1 min-w-0 max-w-[1480px] mx-auto flex flex-col gap-7 px-6 pt-11 ${!group && lastSaved ? 'pb-32' : 'pb-10'}`}>
        {errors.length > 0 && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded border border-red-300 bg-red-50 text-[14px] leading-[1.6] text-red-800">
            <Icon name="error" className="!text-[16px] mt-0.5" />
            <div className="flex-1 space-y-1">{errors.map((e, i) => <p key={i}>{e}</p>)}</div>
            <button type="button" onClick={() => setErrors([])} aria-label="Dismiss" className="shrink-0"><Icon name="close" className="!text-[16px]" /></button>
          </div>
        )}

        {!group ? (
          <>
            <div className="flex flex-col gap-4">
              <p className={`${label} cg-item`} style={{ ...order(0), color: accent }}>Step 1 of 2</p>
              <h1 className="text-[28px] leading-[1.15] font-normal cg-item" style={order(1)}>What is the core use case for your data?</h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {CHART_GROUPS.map((g, gi) => {
                const list = types(g.id);
                const ready = list.filter(c => c.available).length;
                return (
                  <button key={g.id} type="button" onClick={() => goTo(g.id)} className={`group cg-item ${card} ${hover}`} style={{ ...order(3 + gi), borderColor: line, display: 'grid', gridTemplateRows: 'subgrid', gridRow: 'span 4', rowGap: 20 }}>
                    <h2 className="text-[24px] leading-[1.2] font-normal">{g.label}</h2>
                    <UseCaseIcon id={g.id} />
                    <p className="text-[14px] leading-[1.6]" style={{ color: muted }}>{g.description}</p>
                    <div className="pt-4 border-t flex items-start justify-between gap-4" style={{ borderColor: line }}>
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <span className={label} style={{ color: muted }}>{list.length} chart{list.length > 1 ? 's' : ''}{ready < list.length ? ` · ${ready} ready now` : ''}</span>
                        <span className="text-[13px] leading-[1.45]" style={{ color: ink }}>{list.map(c => c.name).join(', ')}</span>
                      </div>
                      <span className={`${label} shrink-0 flex items-center gap-1 group-hover:text-[#4B3F8F]`} style={{ color: ink }}>Choose <Icon name="arrow_forward" className="!text-[16px]" /></span>
                    </div>
                  </button>
                );
              })}
            </div>

          </>
        ) : (
          <>
            <div className="flex flex-col gap-4">
              <p className={`${label} cg-item`} style={{ ...order(0), color: accent }}>Step 2 of 2 · {group.label}</p>
              <h1 className="text-[28px] leading-[1.15] font-normal cg-item" style={order(1)}>Which chart fits your data?</h1>
              <p className="text-[14px] leading-[1.6] max-w-[640px] cg-item" style={{ ...order(2), color: muted }}>{group.description}</p>
            </div>

            <div className={`grid grid-cols-1 sm:grid-cols-2 ${types(group.id).length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
              {types(group.id).map((c, ci) => (
                <button key={c.id} type="button" disabled={!c.available} onClick={() => exitThen(c.id, () => onPick(c.id as ChartType))}
                  className={`cg-item ${picked === c.id ? 'cg-picked' : ''} ${card} gap-4 ${c.available ? hover : 'cursor-not-allowed'}`} style={{ ...order(3 + ci), borderColor: line }}>
                  <span className={`flex flex-col gap-4 flex-1 ${c.available ? '' : 'opacity-50'}`}>
                  <span className="flex flex-col gap-1.5">
                    <span className="text-[24px] leading-[1.2]">{c.name}</span>
                    {c.tag && <span className={label} style={{ color: accent }}>{c.tag}</span>}
                    {!c.available && <span className={label} style={{ color: muted }}>Coming soon</span>}
                  </span>
                  <ChartIcon id={c.id} />
                  <span className="text-[14px] leading-[1.6]" style={{ color: muted }}>{c.use}</span>
                  <span className="text-[14px] leading-[1.6] pt-4 border-t" style={{ borderColor: line, color: muted }}>Example: {c.example}</span>
                  {c.max && c.max.count > 1 && (
                    <span className={`${label} mt-auto`} style={{ color: muted }}>
                      Up to {c.max.count} {c.max.noun === 'category' ? 'categories' : `${c.max.noun}s`}
                    </span>
                  )}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
      </div>

      {pasteOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#130831]/30 p-6" onMouseDown={e => { if (e.target === e.currentTarget) setPasteOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="paste-spec-title" className="w-full max-w-[640px] rounded-xl bg-white border p-6 flex flex-col gap-4 shadow-[0_8px_40px_rgba(19,8,49,0.18)]" style={{ borderColor: line }}>
            <p className={label} style={{ color: accent }}>Chart spec</p>
            <h2 id="paste-spec-title" className="text-[24px] leading-[1.2] font-normal">Paste a chart spec</h2>
            <p className="text-[14px] leading-[1.6]" style={{ color: muted }}>Paste a spec from ChartGen or an AI tool. It’s checked before it opens, and you can review and change everything in the editor.</p>
            <textarea autoFocus value={pasteText} onChange={e => setPasteText(e.target.value)} rows={12} spellCheck={false}
              aria-label="Chart spec JSON" placeholder={'{\n  "spec": "capacity-chart/v1",\n  "type": "bar",\n  "data": { "rows": [ { "label": "A", "values": [45] } ] }\n}'}
              className="w-full rounded-md border p-3 font-mono text-[12px] leading-[1.5] focus:outline-none focus:border-[#4B3F8F]" style={{ borderColor: line, color: ink }} />
            {pasteErrors.length > 0 && (
              <div role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-[14px] leading-[1.6] text-red-800 space-y-1">
                {pasteErrors.map((e, i) => <p key={i}>{e}</p>)}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <LightButton onClick={() => setPasteOpen(false)}>Cancel</LightButton>
              <button type="button" disabled={!pasteText.trim()} onClick={openPasted}
                className={`${label} rounded-md px-4 h-9 inline-flex items-center gap-1.5 bg-[#130831] text-white disabled:opacity-40`}>
                Open chart<Icon name="arrow_forward" className="!text-[16px]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Continue where you left off: pinned to the bottom of the window on step 1. */}
      {!group && lastSaved && (
        <div className={`${motion === 'leave-fwd' || motion === 'exit' ? 'cg-bar-out' : 'cg-bar-in'} fixed bottom-0 inset-x-0 z-10 bg-white border-t`} style={{ borderColor: line }}>
          <div className="flex">
            <div className="w-14 shrink-0" />
            <div className="flex-1 min-w-0 max-w-[1480px] mx-auto px-6 flex items-stretch">
              <button type="button" onClick={() => exitThen('continue', onContinue)} className="group flex-1 min-w-0 flex items-center gap-6 py-4 text-left">
                <span className={`${label} shrink-0`} style={{ color: muted }}>Continue where you left off</span>
                <span className="text-[14px] truncate">{lastSaved.settings.title || 'Untitled chart'} · {chartInfo(lastSaved.settings.chartType).name}</span>
                <span className={`${label} ml-auto shrink-0 hidden md:inline`} style={{ color: muted }}>{new Date(lastSaved.savedAt).toLocaleString()}</span>
                <span className={`${label} shrink-0 flex items-center gap-1 group-hover:text-[#4B3F8F]`}>Continue <Icon name="arrow_forward" className="!text-[16px]" /></span>
              </button>
              <button type="button" onClick={onClearSaved} aria-label="Clear the autosaved chart"
                className={`${label} shrink-0 border-l ml-6 pl-6 flex items-center gap-1.5 hover:text-[#4B3F8F]`} style={{ borderColor: line, color: muted }}>
                <Icon name="close" className="!text-[16px]" />Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
