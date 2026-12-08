import React, { useRef, useState } from 'react';
import { ChartSettings, ChartType } from '../types';
import { ChartPicker } from './ChartPicker';
import { Button, Icon } from './ui';
import { parseSettingsFile } from '../lib/settingsFile';
import { chartInfo } from '../lib/chartTypes';

interface StartScreenProps {
  lastSaved?: { settings: ChartSettings; savedAt: string } | null;
  onPick: (type: ChartType) => void;
  onStartWithData: () => void;
  onOpen: (s: ChartSettings, notes: string[]) => void;
  onContinue: () => void;
}

/** First step for every chart: pick what to show, start from data, or open a saved chart. */
export const StartScreen: React.FC<StartScreenProps> = ({ lastSaved, onPick, onStartWithData, onOpen, onContinue }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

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

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#18181b] text-[#e4e4e7]">
      <header className="h-16 shrink-0 border-b border-[#2e2e33] flex items-center justify-between px-6">
        <div className="flex items-center gap-[18px]">
          <img src="/Capacity_Logo_White_2000w.svg" alt="Capacity" className="h-5 w-auto" />
          <span className="font-mono text-[11px] tracking-widest uppercase text-white">Chart Generator</span>
        </div>
        <Button onClick={() => fileRef.current?.click()}><Icon name="folder_open" className="!text-[16px]" />Open saved chart</Button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={openFile} aria-label="Open saved chart file" />
      </header>

      <main className="w-full max-w-[1160px] self-center flex flex-col gap-6 px-6 pt-9 pb-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-2">
            <h1 className="text-[24px] font-mono font-normal">What do you want to show?</h1>
            <p className="font-mono text-[13px] text-[#a1a1aa]">Choose a chart, or start with your data and we’ll suggest one.</p>
          </div>
          <Button variant="primary" className="h-11" onClick={onStartWithData}>Start with my data</Button>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded border border-red-900/60 bg-red-900/20 font-mono text-[12px] text-red-300">
            <Icon name="error" className="!text-[16px]" />{error}
          </div>
        )}

        {lastSaved && (
          <button type="button" onClick={onContinue} className="flex items-center justify-between gap-4 rounded-lg border border-[#2e2e33] bg-[#202023] px-4 py-3 text-left hover:border-[#71717a]">
            <span className="font-mono text-[12px]">
              <span className="text-[#a1a1aa] uppercase tracking-wider text-[11px] block mb-1">Continue where you left off</span>
              {lastSaved.settings.title || 'Untitled chart'} · {chartInfo(lastSaved.settings.chartType).name}
            </span>
            <span className="font-mono text-[11px] text-[#a1a1aa]">{new Date(lastSaved.savedAt).toLocaleString()}</span>
          </button>
        )}

        <ChartPicker onPick={id => { const c = chartInfo(id); if (c.available) onPick(id as ChartType); }} />
      </main>
    </div>
  );
};
