import React, { useRef, useState } from 'react';
import { ChartSettings, ChartType } from '../types';
import { ChartThumb } from './ChartPicker';
import { Icon } from './ui';
import { parseSettingsFile } from '../lib/settingsFile';
import { CHART_GROUPS, CHART_TYPES, ChartTypeInfo, chartInfo } from '../lib/chartTypes';

interface StartScreenProps {
  lastSaved?: { settings: ChartSettings; savedAt: string } | null;
  onPick: (type: ChartType) => void;
  onOpen: (s: ChartSettings, notes: string[]) => void;
  onContinue: () => void;
}

type GroupId = ChartTypeInfo['group'];

// Light theme, matching the brand guidelines pages.
const ink = '#130831', muted = '#5B5670', line = '#DAD6E8', accent = '#4B3F8F';

const LightButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', children, ...rest }) => (
  <button type="button" {...rest}
    className={`font-mono text-[11px] uppercase tracking-wider border rounded-md px-3.5 h-9 inline-flex items-center gap-1.5 bg-white text-[#130831] border-[#DAD6E8] hover:border-[#4B3F8F] transition-colors ${className}`}>
    {children}
  </button>
);

/**
 * First step for every chart, paced like the data viz guidelines:
 * 1. choose the core use case (parts of a whole, comparison, time series),
 * 2. choose a chart within it.
 */
export const StartScreen: React.FC<StartScreenProps> = ({ lastSaved, onPick, onOpen, onContinue }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [useCase, setUseCase] = useState<GroupId | null>(null);

  const openFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    file.text().then(text => {
      const r = parseSettingsFile(text);
      if (r.error || !r.settings) setError(r.error || 'This file couldn’t be opened.');
      else onOpen(r.settings, r.notes);
    });
  };

  const group = CHART_GROUPS.find(g => g.id === useCase);
  const types = (id: GroupId) => CHART_TYPES.filter(c => c.group === id);

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#F7F6FB]" style={{ color: ink }}>
      <header className="h-16 shrink-0 bg-white border-b flex items-center justify-between px-6" style={{ borderColor: line }}>
        <div className="flex items-center gap-[18px]">
          <img src="/Capacity_Logo_White_2000w.svg" alt="Capacity" className="h-5 w-auto" style={{ filter: 'brightness(0)' }} />
          <span className="font-mono text-[11px] tracking-widest uppercase">Chart Generator</span>
        </div>
        <LightButton onClick={() => fileRef.current?.click()}><Icon name="folder_open" className="!text-[16px]" />Open saved chart</LightButton>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={openFile} aria-label="Open saved chart file" />
      </header>

      <main className="w-full max-w-[1240px] self-center flex flex-col gap-7 px-6 pt-10 pb-10">
        {error && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded border border-red-300 bg-red-50 font-mono text-[12px] text-red-800">
            <Icon name="error" className="!text-[16px]" />{error}
          </div>
        )}

        {!group ? (
          <>
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: accent }}>Step 1 of 2</p>
              <h1 className="text-[28px] font-mono font-normal">What is the core use case for your data?</h1>
              <p className="font-mono text-[13px]" style={{ color: muted }}>Choose one, then pick the chart that fits.</p>
            </div>

            {lastSaved && (
              <button type="button" onClick={onContinue}
                className="flex items-center justify-between gap-4 rounded-lg border bg-white px-4 py-3 text-left hover:border-[#4B3F8F]" style={{ borderColor: line }}>
                <span className="font-mono text-[12px]">
                  <span className="uppercase tracking-wider text-[11px] block mb-1" style={{ color: muted }}>Continue where you left off</span>
                  {lastSaved.settings.title || 'Untitled chart'} · {chartInfo(lastSaved.settings.chartType).name}
                </span>
                <span className="font-mono text-[11px]" style={{ color: muted }}>{new Date(lastSaved.savedAt).toLocaleString()}</span>
              </button>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {CHART_GROUPS.map(g => {
                const list = types(g.id);
                const ready = list.filter(c => c.available).length;
                return (
                  <button key={g.id} type="button" onClick={() => setUseCase(g.id)}
                    className="group text-left rounded-xl border bg-white p-6 flex flex-col gap-5 hover:border-[#4B3F8F] hover:shadow-[0_4px_24px_rgba(19,8,49,0.08)] transition-all"
                    style={{ borderColor: line }}>
                    <div className="grid grid-cols-2 gap-3 min-h-[96px] items-center">
                      {list.slice(0, 4).map(c => <div key={c.id} className={c.available ? '' : 'opacity-40'}><ChartThumb id={c.id} tone="light" height={40} /></div>)}
                    </div>
                    <div className="space-y-2">
                      <h2 className="font-mono text-[18px] font-normal">{g.label}</h2>
                      <p className="font-mono text-[12px] leading-relaxed" style={{ color: muted }}>{g.description}</p>
                    </div>
                    <div className="mt-auto flex items-center justify-between font-mono text-[11px] uppercase tracking-wider pt-4 border-t" style={{ borderColor: line, color: muted }}>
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
            <div className="space-y-3">
              <button type="button" onClick={() => setUseCase(null)} className="font-mono text-[11px] uppercase tracking-wider flex items-center gap-1 hover:text-[#4B3F8F]" style={{ color: muted }}>
                <Icon name="arrow_back" className="!text-[16px]" />All use cases
              </button>
              <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: accent }}>Step 2 of 2 · {group.label}</p>
              <h1 className="text-[28px] font-mono font-normal">Which chart fits your data?</h1>
              <p className="font-mono text-[13px] max-w-[640px]" style={{ color: muted }}>{group.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {types(group.id).map(c => (
                <button key={c.id} type="button" disabled={!c.available} onClick={() => onPick(c.id as ChartType)}
                  className={`text-left rounded-xl border bg-white p-5 flex flex-col gap-3 transition-all ${c.available ? 'hover:border-[#4B3F8F] hover:shadow-[0_4px_24px_rgba(19,8,49,0.08)]' : 'opacity-50 cursor-not-allowed'}`}
                  style={{ borderColor: line }}>
                  <ChartThumb id={c.id} tone="light" height={64} />
                  {c.tag && <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: accent }}>{c.tag}</span>}
                  <span className="font-mono text-[15px]">
                    {c.name}
                    {!c.available && <span className="ml-1.5 text-[10px] uppercase tracking-wider" style={{ color: muted }}>Coming soon</span>}
                  </span>
                  <span className="font-mono text-[12px] leading-relaxed" style={{ color: muted }}>{c.use}</span>
                  <span className="font-mono text-[11px] leading-relaxed pt-3 mt-auto border-t" style={{ borderColor: line, color: muted }}>Example: {c.example}</span>
                  {c.max && c.max.count > 1 && (
                    <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: muted }}>
                      Up to {c.max.count} {c.max.noun === 'category' ? 'categories' : `${c.max.noun}s`}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
};
