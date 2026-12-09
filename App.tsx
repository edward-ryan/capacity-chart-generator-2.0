import React, { useEffect, useMemo, useRef, useState, useLayoutEffect } from 'react';
import { ChartSettings, ChartType, CheckIssue, StepId } from './types';
import { ChartPreview, buildSvg } from './components/ChartPreview';
import { Brand, StartScreen } from './components/StartScreen';
import { ChartStep, DataStep, ExportStep, StyleStep, TextStep } from './components/steps';
import { Button, Icon } from './components/ui';
import { useHistory } from './lib/useHistory';
import { CANVAS_PRESETS, CUSTOM_MAX, CUSTOM_MIN, DEFAULT_SETTINGS, getCanvasDimensions, settingsForNewChart, switchChartType } from './lib/chartTypes';
import { summarize } from './lib/checks';
import { checkChart as runChecks, formatSpec, renderSVG, settingsToSpec, svgFromSettings, validateSpec } from './lib/renderer';
import { parseSettingsFile, serializeSettings } from './lib/settingsFile';
import { openChart } from './lib/openChart';
import { assessCurrent, toPercentages } from './lib/chartFit';
import { seriesCount } from './lib/series';
import { chartInfo } from './lib/chartTypes';

const STEPS: { id: StepId; label: string }[] = [
  { id: 'chart', label: 'Chart' },
  { id: 'data', label: 'Data' },
  { id: 'text', label: 'Text' },
  { id: 'style', label: 'Style' },
  { id: 'export', label: 'Export' },
];

const AUTOSAVE_KEY = 'chartgen2.autosave';

const readAutosave = (): { settings: ChartSettings; savedAt: string } | null => {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const r = parseSettingsFile(raw);
    const savedAt = JSON.parse(raw).savedAt || new Date().toISOString();
    return r.settings ? { settings: r.settings, savedAt } : null;
  } catch { return null; }
};

/** Keeps a drawing error from blanking the whole app. */
class PreviewBoundary extends React.Component<{ onUndo: () => void; resetKey: string; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error('Preview error:', e); }
  componentDidUpdate(prev: { resetKey: string }) { if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false }); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-[14px] text-[#e4e4e7]">
        <p>The chart couldn’t be drawn with these settings. Your data is safe.</p>
        <Button onClick={this.props.onUndo}>Undo last change</Button>
      </div>
    );
  }
}

/** Width and height fields that apply on Enter or when you leave the field, so typing isn't fought. */
const SizeInput = ({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) => {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const n = parseInt(draft, 10);
    if (isNaN(n)) { setDraft(String(value)); return; }
    const c = Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, n));
    setDraft(String(c));
    onCommit(c);
  };
  return (
    <label className="flex items-center gap-1.5">
      <span className="font-mono text-[11px] text-[#a1a1aa] uppercase">{label}</span>
      <input
        type="text" inputMode="numeric" value={draft} aria-label={`Custom ${label === 'W' ? 'width' : 'height'} in pixels`}
        onChange={e => setDraft(e.target.value.replace(/[^\d]/g, ''))}
        onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        className="w-16 bg-zinc-900 border border-[#2e2e33] rounded px-1.5 py-1 font-mono text-[12px] text-center text-[#e4e4e7] focus:outline-none focus:ring-1 focus:ring-[#BFB9DA]"
      />
    </label>
  );
};

const App: React.FC = () => {
  const [screen, setScreen] = useState<'start' | 'editor'>('start');
  // The editor's entrance animation runs once each time it opens, then the class is
  // removed so later re-renders of the preview never replay it.
  const [intro, setIntro] = useState(false);
  useLayoutEffect(() => {
    if (screen !== 'editor') return;
    setIntro(true);
    const id = window.setTimeout(() => setIntro(false), 1100);
    return () => window.clearTimeout(id);
  }, [screen]);
  const [step, setStep] = useState<StepId>('data');
  const [lastSaved, setLastSaved] = useState(readAutosave);
  const [openNotes, setOpenNotes] = useState<string[]>([]);
  const [isDarkCanvas, setIsDarkCanvas] = useState(false); // Light preview by default
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const history = useHistory<ChartSettings>(DEFAULT_SETTINGS);
  const s = history.state;
  const panelRef = useRef<HTMLDivElement>(null);

  // Autosave so a refresh never loses work.
  useEffect(() => {
    if (screen !== 'editor') return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_KEY, serializeSettings(s));
        setSavedAt(new Date());
      } catch { /* storage unavailable: work still lives in memory */ }
    }, 400);
    return () => clearTimeout(t);
  }, [s, screen]);

  // Test hook for the stress-test suite. Only exists when the URL has ?test.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('test')) return;
    (window as any).__chartgen = {
      load: (raw: unknown) => {
        const r = parseSettingsFile(JSON.stringify(raw));
        if (r.settings) { history.reset(r.settings); setScreen('editor'); }
        return r;
      },
      check: (raw: unknown) => {
        const r = parseSettingsFile(JSON.stringify(raw));
        return r.settings ? runChecks(r.settings) : [{ severity: 'error', message: r.error }];
      },
      svg: (raw: unknown) => {
        const r = parseSettingsFile(JSON.stringify(raw));
        return r.settings ? buildSvg(r.settings) : '';
      },
      // Settings → spec → settings must draw the same chart.
      roundtrip: (raw: unknown) => {
        const r = parseSettingsFile(JSON.stringify(raw));
        if (!r.settings) return { ok: false, error: r.error };
        const spec = settingsToSpec(r.settings);
        const back = validateSpec(JSON.parse(JSON.stringify(spec)));
        if (!back.settings) return { ok: false, spec, errors: back.errors };
        return { ok: svgFromSettings(back.settings) === svgFromSettings(r.settings), spec, warnings: back.warnings };
      },
      renderSpec: (spec: unknown) => renderSVG(spec),
      sampleSpec: (type: ChartType) => settingsToSpec(settingsForNewChart(type, true)),
      formatSpec: (v: unknown) => formatSpec(v),
    };
  }, [history.reset]);

  // Live layout check.
  const [issues, setIssues] = useState<CheckIssue[]>([]);
  useEffect(() => {
    if (screen !== 'editor') return;
    const t = setTimeout(() => {
      document.fonts.ready.then(() => {
        try { setIssues(runChecks(s)); } catch (e) { console.error('Check error:', e); }
      });
    }, 250);
    return () => clearTimeout(t);
  }, [s, screen]);
  const sum = summarize(issues);
  const fit = assessCurrent(s);

  // Keyboard undo / redo (outside text fields, which have their own).
  const { undo, redo } = history;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen !== 'editor') return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, undo, redo]);

  useEffect(() => { panelRef.current?.scrollTo({ top: 0 }); }, [step]);

  const startNew = (type: ChartType, withSample: boolean) => {
    history.reset(settingsForNewChart(type, withSample));
    setOpenNotes([]);
    setStep('data');
    setScreen('editor');
  };

  const switchTo = (t: ChartType) => history.update(switchChartType(s, t));
  // Never silent: only runs when someone presses “Convert to % of total”, and can be undone.
  const convertCurrent = () => history.update({ data: toPercentages(s.data) });
  /** Opens a pasted chart spec in the editor (undoable). Returns why it couldn't, if it couldn't. */
  const openSpecText = (text: string): string[] => {
    const r = openChart(text);
    if (!r.settings) return r.errors;
    history.update(r.settings);
    setOpenNotes(r.notes);
    return [];
  };

  const download = (format: 'png' | 'svg' | 'zip' | 'json' | 'spec') => {
    window.dispatchEvent(new CustomEvent('download-chart', { detail: { format } }));
  };

  const stepIndex = STEPS.findIndex(x => x.id === step);
  const { width: cw, height: ch } = getCanvasDimensions(s);

  const stepIssueCount = useMemo(() => {
    const m: Record<string, number> = {};
    issues.filter(i => i.severity === 'error').forEach(i => { if (i.step) m[i.step] = (m[i.step] || 0) + 1; });
    return m;
  }, [issues]);

  if (screen === 'start') {
    return (
      <StartScreen
        lastSaved={lastSaved}
        onPick={type => startNew(type, true)}
        onSkip={() => { startNew('bar', true); setStep('chart'); }}
        onClearSaved={() => { try { localStorage.removeItem(AUTOSAVE_KEY); } catch { /* storage blocked */ } setLastSaved(null); }}
        onOpen={(settings, notes) => { history.reset(settings); setOpenNotes(notes); setStep('data'); setScreen('editor'); }}
        onContinue={() => { if (lastSaved) { history.reset(lastSaved.settings); setStep('data'); setScreen('editor'); } }}
      />
    );
  }

  return (
    <div className={`${intro ? 'cg-editor-in ' : ''}h-screen w-full flex flex-col bg-[#0f0f12] text-[#e4e4e7] min-w-0 overflow-hidden`}>
      {/* Header: logo, steps, save state */}
      <header className="min-h-16 shrink-0 bg-[#18181b] border-b border-[#2e2e33] flex flex-wrap items-center justify-between gap-3 px-5 py-2">
        <button type="button" onClick={() => { setLastSaved(readAutosave()); setScreen('start'); }} aria-label="Back to start">
          <Brand dark />
        </button>
        <nav aria-label="Chart steps" className="flex items-center gap-1 bg-black/20 border border-[#2e2e33] rounded-md p-1">
          {STEPS.map((st, i) => (
            <button
              key={st.id}
              type="button"
              aria-current={step === st.id ? 'step' : undefined}
              onClick={() => setStep(st.id)}
              className={`relative font-mono text-[11px] uppercase tracking-[0.08em] rounded-md px-3.5 h-9 transition-colors ${step === st.id ? 'bg-[#BFB9DA]/20 text-[#BFB9DA]' : 'text-[#a1a1aa] hover:text-[#e4e4e7]'}`}
            >
              {i + 1} {st.label}
              {stepIssueCount[st.id] ? <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-red-400" aria-label="needs fixing" /> : null}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#a1a1aa]" aria-live="polite">{savedAt ? 'Saved' : ''}</span>
          <Button onClick={undo} disabled={!history.canUndo} aria-label="Undo" title="Undo (⌘Z)"><Icon name="undo" className="!text-[16px]" /></Button>
          <Button onClick={redo} disabled={!history.canRedo} aria-label="Redo" title="Redo (⇧⌘Z)"><Icon name="redo" className="!text-[16px]" /></Button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        {/* Step panel */}
        <aside className={`${(s.chartType === 'line' || s.chartType === 'bubble') && seriesCount(s) > 3 ? 'md:w-[520px]' : 'md:w-[400px]'} shrink-0 transition-[width] bg-[#18181b] border-b md:border-b-0 md:border-r border-[#2e2e33] flex flex-col max-h-[55vh] md:max-h-none`}>
          <div ref={panelRef} className="flex-1 overflow-y-auto p-5">
            {openNotes.length > 0 && (
              <div role="status" className="mb-4 rounded border border-[#3a3a40] bg-[#202023] p-2.5 text-[14px] leading-[1.6] text-[#c7c3dc] space-y-1">
                {openNotes.map((n, i) => <p key={i}>{n}</p>)}
                <button type="button" className="underline text-[11px] uppercase tracking-[0.08em] opacity-70" onClick={() => setOpenNotes([])}>Dismiss</button>
              </div>
            )}
            {step === 'data' && <DataStep s={s} update={history.update} issues={issues} onSwitch={switchTo} onConvert={convertCurrent} onOpenSpec={openSpecText} />}
            {step === 'chart' && <ChartStep s={s} update={history.update} issues={issues} onPick={switchTo} onSwitch={switchTo} onConvert={convertCurrent} onConvertTo={t => history.update({ chartType: t, data: toPercentages(s.data) })} />}
            {step === 'text' && <TextStep s={s} update={history.update} issues={issues} />}
            {step === 'style' && <StyleStep s={s} update={history.update} issues={issues} />}
            {step === 'export' && <ExportStep s={s} update={history.update} issues={issues} onGo={setStep} onDownload={download} blocked={fit.level === 'blocked'} />}
          </div>
          <div className="p-4 border-t border-[#2e2e33] flex gap-2">
            {stepIndex > 0 && <Button onClick={() => setStep(STEPS[stepIndex - 1].id)}>Back</Button>}
            {stepIndex < STEPS.length - 1 && (
              <Button variant="primary" className="flex-1 h-11" onClick={() => setStep(STEPS[stepIndex + 1].id)}>
                Continue to {STEPS[stepIndex + 1].label.toLowerCase()}
              </Button>
            )}
          </div>
        </aside>

        {/* Preview */}
        <main className={`relative flex-1 min-w-0 min-h-[300px] ${isDarkCanvas ? 'bg-[#27272a]' : 'bg-gray-100'}`}>
          <PreviewBoundary onUndo={undo} resetKey={JSON.stringify(s)}>
            <ChartPreview settings={s} />
          </PreviewBoundary>
          {fit.level === 'blocked' && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0f0f12]/80 backdrop-blur-[2px] p-8">
              <div role="alert" className="max-w-sm text-center space-y-3">
                <Icon name="block" className="!text-[28px] text-red-300" />
                <p className="text-[14px] text-[#e4e4e7]">This data doesn’t fit a {chartInfo(s.chartType).name.toLowerCase()}.</p>
                <p className="text-[14px] leading-[1.6] text-[#a1a1aa]">{fit.reason}</p>
                <Button onClick={() => setStep('chart')}>Choose another chart</Button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Footer: canvas size and layout status */}
      <footer className="min-h-14 shrink-0 bg-[#18181b] border-t border-[#2e2e33] flex flex-wrap items-center justify-between gap-3 px-5 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] text-[#a1a1aa] uppercase tracking-[0.08em] mr-1">Size</span>
          {CANVAS_PRESETS.map(p => (
            <Button key={p.id} aria-pressed={s.canvasType === p.id} onClick={() => history.update({ canvasType: p.id })}
              className={s.canvasType === p.id ? '!text-[#BFB9DA] !border-[#BFB9DA]/60' : ''}>
              {p.label} <span className="opacity-60 normal-case">{p.w}×{p.h}</span>
            </Button>
          ))}
          <Button aria-pressed={s.canvasType === 'custom'} onClick={() => history.update({ canvasType: 'custom' })}
            className={s.canvasType === 'custom' ? '!text-[#BFB9DA] !border-[#BFB9DA]/60' : ''}>Custom</Button>
          {s.canvasType === 'custom' && (
            <div className="flex items-center gap-2 ml-1">
              <SizeInput label="W" value={cw} onCommit={v => history.update({ customWidth: v })} />
              <span className="text-[#52525b]">×</span>
              <SizeInput label="H" value={ch} onCommit={v => history.update({ customHeight: v })} />
            </div>
          )}
          <button type="button" onClick={() => setIsDarkCanvas(v => !v)} aria-label={isDarkCanvas ? 'Light preview background' : 'Dark preview background'}
            className="ml-2 w-9 h-9 flex items-center justify-center rounded hover:bg-zinc-700 text-[#a1a1aa]">
            <Icon name={isDarkCanvas ? 'light_mode' : 'dark_mode'} className="!text-[18px]" />
          </button>
        </div>
        <button type="button" onClick={() => setStep('export')}
          className={`font-mono text-[11px] uppercase tracking-[0.08em] flex items-center gap-1.5 ${sum.errors ? 'text-red-300' : sum.warnings ? 'text-amber-300' : 'text-[#E9FF70]'}`}>
          <Icon name={sum.errors ? 'error' : sum.warnings ? 'warning' : 'check_circle'} className="!text-[16px]" />
          {sum.errors ? `${sum.errors} to fix · Review`
            : sum.warnings ? `${sum.warnings} note${sum.warnings > 1 ? 's' : ''} · Review`
            : 'Layout check passed'}
        </button>
      </footer>
    </div>
  );
};

export default App;
