import React, { useEffect, useRef, useState } from 'react';
import { ChartSettings, ChartType } from '../types';
import { Icon } from './ui';
import { parseSettingsFile } from '../lib/settingsFile';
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

/** “ChartGen v2.0” lockup beside the logo. Shared with the editor header. */
export const Brand: React.FC<{ dark?: boolean }> = ({ dark }) => (
  <div className="flex items-center gap-[18px]">
    <img src="/Capacity_Logo_White_2000w.svg" alt="Capacity" className="h-[22px] w-auto" style={dark ? undefined : { filter: 'brightness(0)' }} />
    <span className={`font-mono text-[14px] uppercase tracking-[0.08em] leading-[12px] ${dark ? 'text-white' : ''}`}>ChartGen<br />v2.0</span>
  </div>
);

/** Grey square standing in for the illustrations still to come. */
const Placeholder = () => <div aria-hidden="true" className="w-[141px] h-[141px] bg-[#D9D9D9] self-center shrink-0" />;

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
  const [error, setError] = useState('');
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
      const r = parseSettingsFile(text);
      if (r.error || !r.settings) setError(r.error || 'This file couldn’t be opened.');
      else exitThen('open', () => onOpen(r.settings!, r.notes));
    });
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
          <LightButton onClick={() => exitThen('skip', onSkip)}>Skip to editor<Icon name="arrow_forward" className="!text-[16px]" /></LightButton>
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={openFile} aria-label="Open saved chart file" />
      </header>

      <main key={useCase ?? 'start'} className={`cg-${motion} w-full max-w-[1240px] self-center flex flex-col gap-7 px-6 pt-11 pb-10`}>
        {error && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded border border-red-300 bg-red-50 text-[14px] text-red-800">
            <Icon name="error" className="!text-[16px]" />{error}
          </div>
        )}

        {!group ? (
          <>
            <div className="flex flex-col gap-4">
              <p className={`${label} cg-item`} style={{ ...order(0), color: accent }}>Step 1 of 2</p>
              <h1 className="text-[28px] leading-[1.15] font-normal cg-item" style={order(1)}>What is the core use case for your data?</h1>
            </div>

            {lastSaved && (
              <div className="cg-item flex items-stretch rounded-lg border bg-white hover:border-[#4B3F8F] transition-colors" style={{ ...order(2), borderColor: line }}>
                <button type="button" onClick={() => exitThen('continue', onContinue)} className="flex-1 min-w-0 flex items-center justify-between gap-4 px-4 py-3 text-left">
                  <span className="text-[14px] min-w-0">
                    <span className={`${label} block mb-1`} style={{ color: muted }}>Continue where you left off</span>
                    {lastSaved.settings.title || 'Untitled chart'} · {chartInfo(lastSaved.settings.chartType).name}
                  </span>
                  <span className={`${label} shrink-0`} style={{ color: muted }}>{new Date(lastSaved.savedAt).toLocaleString()}</span>
                </button>
                <button type="button" onClick={onClearSaved} aria-label="Clear the autosaved chart"
                  className={`${label} shrink-0 border-l px-4 flex items-center gap-1.5 hover:text-[#4B3F8F]`} style={{ borderColor: line, color: muted }}>
                  <Icon name="close" className="!text-[16px]" />Clear
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {CHART_GROUPS.map((g, gi) => {
                const list = types(g.id);
                const ready = list.filter(c => c.available).length;
                return (
                  <button key={g.id} type="button" onClick={() => goTo(g.id)} className={`group cg-item ${card} ${hover}`} style={{ ...order(3 + gi), borderColor: line }}>
                    <h2 className="text-[24px] leading-[1.2] font-normal">{g.label}</h2>
                    <Placeholder />
                    <p className="text-[14px] leading-[1.6]" style={{ color: muted }}>{g.description}</p>
                    <div className={`mt-auto flex items-center justify-between pt-4 border-t ${label}`} style={{ borderColor: line, color: muted }}>
                      <span>{list.length} chart{list.length > 1 ? 's' : ''}{ready < list.length ? ` · ${ready} ready now` : ''}</span>
                      <span className="flex items-center gap-1 group-hover:text-[#4B3F8F]" style={{ color: ink }}>Choose <Icon name="arrow_forward" className="!text-[16px]" /></span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-4">
              {/* The back link shares the breadcrumb's row, and hangs in the margin on wide screens, so the heading never moves. */}
              <div className="relative flex items-center gap-4 cg-item" style={order(0)}>
                <button type="button" onClick={() => goTo(null)}
                  className={`${label} flex items-center gap-1 whitespace-nowrap hover:text-[#4B3F8F] min-[1560px]:absolute min-[1560px]:right-full min-[1560px]:mr-10`} style={{ color: muted }}>
                  <Icon name="arrow_back" className="!text-[16px]" />All use cases
                </button>
                <span aria-hidden="true" className="min-[1560px]:hidden" style={{ color: line }}>/</span>
                <p className={label} style={{ color: accent }}>Step 2 of 2 · {group.label}</p>
              </div>
              <h1 className="text-[28px] leading-[1.15] font-normal cg-item" style={order(1)}>Which chart fits your data?</h1>
              <p className="text-[14px] leading-[1.6] max-w-[640px] cg-item" style={{ ...order(2), color: muted }}>{group.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {types(group.id).map((c, ci) => (
                <button key={c.id} type="button" disabled={!c.available} onClick={() => exitThen(c.id, () => onPick(c.id as ChartType))}
                  className={`cg-item ${picked === c.id ? 'cg-picked' : ''} ${card} gap-4 ${c.available ? hover : 'cursor-not-allowed'}`} style={{ ...order(3 + ci), borderColor: line }}>
                  <span className={`flex flex-col gap-4 flex-1 ${c.available ? '' : 'opacity-50'}`}>
                  <span className="flex flex-col gap-1.5">
                    <span className="text-[24px] leading-[1.2]">{c.name}</span>
                    {!c.available && <span className={label} style={{ color: muted }}>Coming soon</span>}
                  </span>
                  <Placeholder />
                  {c.tag && <span className={label} style={{ color: accent }}>{c.tag}</span>}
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
  );
};
