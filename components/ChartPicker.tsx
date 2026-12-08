import React from 'react';
import { ChartTypeId } from '../types';
import { CHART_GROUPS, CHART_TYPES } from '../lib/chartTypes';
import { Fit } from '../lib/chartFit';

const L = '#BFB9DA', D = '#e4e4e7';

export const ChartThumb = ({ id }: { id: ChartTypeId }) => {
  const common = { width: '100%', height: 56, viewBox: '0 0 220 64', 'aria-hidden': true } as any;
  switch (id) {
    case 'time': return <svg {...common}><path d="M2 48L46 18L90 34L134 12L178 28L218 8" stroke={L} strokeWidth="3" fill="none" /><path d="M2 58L46 42L90 48L134 36L178 44L218 34" stroke={D} strokeWidth="3" fill="none" /></svg>;
    case 'bar': return <svg {...common}><rect x="16" y="30" width="10" height="34" fill={D} /><rect x="62" y="16" width="10" height="48" fill={D} /><rect x="108" y="24" width="10" height="40" fill={D} /><rect x="154" y="4" width="40" height="60" fill={L} /></svg>;
    case 'multibar': return <svg {...common}><rect x="18" y="20" width="16" height="44" fill={L} /><rect x="36" y="34" width="16" height="30" fill={D} /><rect x="84" y="8" width="16" height="56" fill={L} /><rect x="102" y="28" width="16" height="36" fill={D} /><rect x="150" y="30" width="16" height="34" fill={L} /><rect x="168" y="16" width="16" height="48" fill={D} /></svg>;
    case 'stacked': return <svg {...common}><rect x="4" y="16" width="92" height="32" fill={D} /><rect x="100" y="16" width="62" height="32" fill={L} /><rect x="166" y="16" width="34" height="32" fill={D} /><rect x="204" y="16" width="12" height="32" fill={D} /></svg>;
    case 'donut': return <svg {...common}><circle cx="110" cy="32" r="23" stroke="#3a3a40" strokeWidth="14" fill="none" /><path d="M110 9A23 23 0 1 1 87 32" stroke={L} strokeWidth="14" fill="none" /></svg>;
    case 'multidonut': return <svg {...common}><path d="M110 9A23 23 0 0 1 133 32" stroke={L} strokeWidth="14" fill="none" /><path d="M133 32A23 23 0 0 1 96 50" stroke={D} strokeWidth="14" fill="none" /><path d="M96 50A23 23 0 0 1 110 9" stroke="#71717a" strokeWidth="14" fill="none" /></svg>;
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

/** Chart types grouped by what they show. Types still being built are visible but can't be picked yet. */
export const ChartPicker: React.FC<ChartPickerProps> = ({ selected, fits, onPick, onConvert, compact }) => (
  <div className={compact ? 'space-y-5' : 'space-y-4'}>
    {CHART_GROUPS.map(g => (
      <section key={g.id} className={compact ? 'space-y-2' : 'grid grid-cols-[150px_repeat(3,minmax(0,1fr))] gap-3.5 items-stretch'}>
        <h2 className={`font-mono text-[11px] text-[#a1a1aa] uppercase tracking-wider font-normal ${compact ? '' : 'pt-3.5'}`}>{g.label}</h2>
        <div className={compact ? 'grid grid-cols-2 gap-2' : 'contents'}>
          {CHART_TYPES.filter(c => c.group === g.id).map(c => {
            const isSel = selected === c.id;
            const fit = fits?.[c.id];
            const blocked = fit?.level === 'blocked';
            const disabled = !c.available || blocked;
            const note = !c.available ? 'Coming soon' : fit?.reason;
            return (
              <div key={c.id} className="flex flex-col gap-1.5">
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={isSel}
                  aria-describedby={note ? `fit-${c.id}` : undefined}
                  onClick={() => onPick(c.id)}
                  className={`h-full text-left rounded-lg border p-3.5 flex flex-col gap-2.5 font-mono transition-colors
                    ${isSel ? (blocked ? 'border-red-700/70 bg-red-900/15' : 'border-[#BFB9DA] bg-[#BFB9DA]/[0.14]') : 'border-[#2e2e33] bg-[#202023] hover:border-[#71717a]'}
                    ${disabled && !isSel ? 'opacity-50 cursor-not-allowed hover:border-[#2e2e33]' : ''}`}
                >
                  {!compact && <ChartThumb id={c.id} />}
                  <span className={`text-[13px] ${isSel && !blocked ? 'text-[#BFB9DA]' : 'text-[#e4e4e7]'}`}>
                    {c.name}
                    {c.available && fit?.level === 'suggested' && <span className="ml-1.5 text-[10px] uppercase tracking-wider text-[#E9FF70]">Suggested</span>}
                    {c.available && blocked && <span className="ml-1.5 text-[10px] uppercase tracking-wider text-red-300">Doesn’t fit</span>}
                  </span>
                  {!compact && c.available && !note && <span className="text-[11px] leading-snug text-[#a1a1aa]">{c.use}</span>}
                  {note && (
                    <span id={`fit-${c.id}`} className={`text-[11px] leading-snug ${!c.available ? 'text-[#a1a1aa]' : blocked ? 'text-red-300/90' : 'text-amber-300/90'}`}>{note}</span>
                  )}
                </button>
                {c.available && fit?.canConvert && onConvert && !isSel && (
                  <button type="button" onClick={() => onConvert(c.id)}
                    className="text-left font-mono text-[10px] uppercase tracking-wider text-[#BFB9DA] underline underline-offset-2 hover:text-white px-1">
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
