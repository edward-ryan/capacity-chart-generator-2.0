import React from 'react';

export const Icon = ({ name, className = '' }: { name: string; className?: string }) => (
  <span aria-hidden="true" className={`material-symbols-outlined select-none ${className}`}>{name}</span>
);

export const Label: React.FC<{ htmlFor?: string; children: React.ReactNode; className?: string }> = ({ htmlFor, children, className = '' }) => (
  <label htmlFor={htmlFor} className={`font-mono text-[11px] text-[#a1a1aa] uppercase tracking-wide ${className}`}>{children}</label>
);

export const ShowToggle = ({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    aria-label={`${active ? 'Hide' : 'Show'} ${label}`}
    title={active ? 'Hide' : 'Show'}
    className={`w-8 h-8 flex items-center justify-center rounded hover:bg-zinc-700 ${active ? 'text-[#e4e4e7]' : 'text-zinc-500'}`}
  >
    <Icon name={active ? 'visibility' : 'visibility_off'} className="!text-[18px]" />
  </button>
);

export function Segmented<T extends string>({ value, options, onChange, label, disabled }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string; disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex bg-black/20 border border-[#2e2e33] rounded-md p-1 gap-1 ${disabled ? 'opacity-50' : ''}`}>
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={disabled}
          onClick={() => onChange(o.value)}
          className={`flex-1 py-1.5 px-2 font-mono text-[11px] uppercase tracking-wider rounded transition-colors ${value === o.value ? 'bg-[#BFB9DA]/20 text-[#BFB9DA]' : 'text-[#a1a1aa] hover:text-[#e4e4e7]'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const Field: React.FC<{ label: string; htmlFor?: string; show?: boolean; onToggle?: () => void; children: React.ReactNode }> = ({ label, htmlFor, show, onToggle, children }) => (
  <div className="space-y-1.5">
    <div className="flex justify-between items-center min-h-[32px]">
      <Label htmlFor={htmlFor}>{label}</Label>
      {onToggle && <ShowToggle active={!!show} onClick={onToggle} label={label.toLowerCase()} />}
    </div>
    {children}
  </div>
);

export const inputCls = 'w-full p-2.5 bg-zinc-800 border border-[#2e2e33] rounded font-mono text-[12px] text-[#e4e4e7] focus:outline-none focus:ring-1 focus:ring-[#BFB9DA]';

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'default' }> = ({ variant = 'default', className = '', children, ...rest }) => {
  const v = variant === 'primary'
    ? 'bg-[#BFB9DA] text-[#130831] border-[#BFB9DA] hover:bg-[#d2cde6]'
    : variant === 'ghost'
      ? 'bg-transparent text-[#a1a1aa] border-transparent hover:text-[#e4e4e7]'
      : 'bg-[#27272a] text-[#e4e4e7] border-[#3a3a40] hover:bg-zinc-700';
  return (
    <button type="button" {...rest} className={`font-mono text-[11px] uppercase tracking-wider border rounded-md px-3.5 h-9 inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${v} ${className}`}>
      {children}
    </button>
  );
};

export const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-3 border-t border-[#2e2e33] pt-4 first:border-t-0 first:pt-0">
    <h3 className="font-mono text-[11px] text-[#e4e4e7] uppercase tracking-wider">{title}</h3>
    {children}
  </section>
);
