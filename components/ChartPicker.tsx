import React from 'react';
import { ChartTypeId } from '../types';
import { CHART_GROUPS, CHART_TYPES } from '../lib/chartTypes';
import { Fit } from '../lib/chartFit';

const TONES = {
  dark: { L: '#BFB9DA', D: '#e4e4e7', M: '#71717a', ring: '#3a3a40' },
  light: { L: '#9C93CC', D: '#130831', M: '#8A85A0', ring: '#DAD6E8' },
};

/** Small icons drawn after the ones in the data viz guidelines. */
export const ChartThumb = ({ id, tone = 'dark', height = 56 }: { id: ChartTypeId; tone?: 'dark' | 'light'; height?: number }) => {
  const { L, D, M, ring } = TONES[tone];
  const common = { width: '100%', height, viewBox: '0 0 220 64', 'aria-hidden': true } as any;
  switch (id) {
    case 'donut':
      return <svg {...common}><circle cx="110" cy="32" r="23" stroke={ring} strokeWidth="14" fill="none" /><path d="M110 9A23 23 0 1 1 87 32" stroke={L} strokeWidth="14" fill="none" /></svg>;
    case 'stacked':
      return <svg {...common}><rect x="4" y="18" width="92" height="28" fill={D} /><rect x="100" y="18" width="62" height="28" fill={L} /><rect x="166" y="18" width="34" height="28" fill={D} /><rect x="204" y="18" width="12" height="28" fill={D} /></svg>;
    case 'bar':
      return <svg {...common}><rect x="40" y="18" width="30" height="46" fill={L} /><rect x="86" y="30" width="9" height="34" fill={D} /><rect x="112" y="4" width="9" height="60" fill={D} /><rect x="138" y="40" width="9" height="24" fill={D} /><rect x="164" y="14" width="9" height="50" fill={D} /></svg>;
    case 'bullet':
      return <svg {...common}>{[10, 30, 50].map((y, i) => (
        <g key={y}><rect x="40" y={y - 4} width={[130, 100, 70][i]} height="8" fill={D} />
          {Array.from({ length: [16, 12, 6][i] }, (_, j) => <rect key={j} x={40 + j * 9} y={y - 7} width="2" height="14" fill={M} />)}</g>
      ))}</svg>;
    case 'bubble':
      return <svg {...common}>{[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => {
        const rad = [1.5, 2, 3, 5, 8][(r + c) % 5];
        return <circle key={`${r}${c}`} cx={64 + c * 23} cy={8 + r * 12} r={Math.min(rad, 6)} fill={c === 4 ? L : D} />;
      }))}</svg>;
    case 'grouped':
      return <svg {...common}>{[0, 1].map(g => (
        <g key={g}>
          {Array.from({ length: [18, 12][g] }, (_, j) => <rect key={j} x={40 + j * 7} y={4 + g * 32} width="2" height="7" fill={D} />)}
          <rect x="40" y={14 + g * 32} width={[90, 120][g]} height="7" fill={D} />
          <rect x="40" y={24 + g * 32} width={[110, 70][g]} height="7" fill={L} />
        </g>
      ))}</svg>;
    case 'line':
      return <svg {...common}><path d="M2 48L46 18L90 34L134 12L178 28L218 8" stroke={L} strokeWidth="3" fill="none" /><path d="M2 58L46 42L90 48L134 36L178 44L218 34" stroke={D} strokeWidth="3" fill="none" /></svg>;
  }
};

interface ChartPickerProps {
  selected?: ChartTypeId;
  /** How well each type suits the current data. Without it, every ready type can be picked. */
  fits?: Record<ChartTypeId, Fit>;
  onPick: (id: ChartTypeId) => void;
  /** Offered on a part-of-whole type when the values could be converted to percentages. */
  onConvert?: (id: ChartTypeId) => void;
  compact?: boolean;
}

/**
 * Chart types grouped by core data use case, following the data viz
 * guidelines. Types still being built are visible but can't be picked yet.
 */
export const ChartPicker: React.FC<ChartPickerProps> = ({ selected, fits, onPick, onConvert, compact }) => (
  <div className={compact ? 'space-y-5' : 'space-y-6'}>
    {CHART_GROUPS.map(g => (
      <section key={g.id} className={compact ? 'space-y-2' : 'grid grid-cols-[220px_minmax(0,1fr)] gap-5 items-start'}>
        <div className={compact ? '' : 'pt-1 space-y-1.5'}>
          <h2 className="font-mono text-[11px] text-[#e4e4e7] uppercase tracking-[0.08em] font-normal">{g.label}</h2>
          {!compact && <p className="text-[14px] leading-[1.6] text-[#a1a1aa]">{g.description}</p>}
        </div>
        <div className={compact ? 'flex flex-col gap-1.5' : 'grid grid-cols-4 gap-3'}>
          {CHART_TYPES.filter(c => c.group === g.id).map(c => {
            const isSel = selected === c.id;
            const fit = fits?.[c.id];
            const blocked = fit?.level === 'blocked';
            const disabled = !c.available || blocked;
            const note = c.available ? fit?.reason : undefined;
            return (
              <div key={c.id} className="flex flex-col gap-1.5">
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={isSel}
                  aria-describedby={note ? `fit-${c.id}` : undefined}
                  onClick={() => onPick(c.id)}
                  className={`w-full h-full text-left rounded-lg border p-3.5 flex flex-col gap-2 transition-colors
                    ${isSel ? (blocked ? 'border-red-700/70 bg-red-900/15' : 'border-[#BFB9DA] bg-[#BFB9DA]/[0.14]') : 'border-[#2e2e33] bg-[#202023] hover:border-[#71717a]'}
                    ${disabled && !isSel ? 'cursor-not-allowed hover:border-[#2e2e33]' : ''}
                    ${!c.available ? 'opacity-50' : blocked && !isSel ? 'opacity-60' : ''}`}
                >
                  {!compact && <ChartThumb id={c.id} />}
                  {c.tag && <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#a1a1aa]">{c.tag}</span>}
                  <span className={`text-[16px] leading-tight ${isSel && !blocked ? 'text-[#BFB9DA]' : 'text-[#e4e4e7]'}`}>
                    {c.name}
                    {c.available && fit?.level === 'suggested' && <span className="ml-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#E9FF70]">Suggested</span>}
                    {c.available && blocked && <span className="ml-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-red-300">Doesn’t fit</span>}
                    {!c.available && <span className="ml-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#a1a1aa]">Coming soon</span>}
                  </span>
                  {!compact && !note && <span className="text-[14px] leading-[1.6] text-[#a1a1aa]">Example: {c.example}</span>}
                  {note && (
                    <span id={`fit-${c.id}`} className={`text-[14px] leading-[1.6] ${blocked ? 'text-red-300/90' : 'text-amber-300/90'}`}>{note}</span>
                  )}
                </button>
                {c.available && fit?.canConvert && onConvert && !isSel && (
                  <button type="button" onClick={() => onConvert(c.id)}
                    className="text-left font-mono text-[11px] uppercase tracking-[0.08em] text-[#BFB9DA] underline underline-offset-2 hover:text-white px-1">
                    Convert to % of total and use
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    ))}
  </div>
);
