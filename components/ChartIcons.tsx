import React from 'react';
import { ChartTypeId } from '../types';
import { ChartTypeInfo } from '../lib/chartTypes';

/**
 * Start screen icons. The use-case icons, the donut and the time series
 * come from Figma (ChartGen Work, frame 263:9839). The other chart icons are
 * drawn to match: 1px hatching on a 6.69 spacing, solid bars, 3px lines,
 * and the same navy, blue and red.
 */
const N = '#160635';
const B = '#1360F9';
const R = '#E6194D';
const SPACING = 6.6925;

/** Icons are cropped to what's drawn and fitted to the same box, so they carry the same weight. */
const MAX_H = 124;
const MAX_W = 220;

const Svg: React.FC<{ box: [number, number, number, number]; label: string; children: React.ReactNode }> = ({ box, label, children }) => {
  const pad = 2;
  const [x, y, w, h] = [box[0] - pad, box[1] - pad, box[2] + pad * 2, box[3] + pad * 2];
  const s = Math.min(MAX_H / h, MAX_W / w);
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} role="img" aria-label={label} fill="none" width={Math.round(w * s)} height={Math.round(h * s)} style={{ maxWidth: '100%' }}>
      {children}
    </svg>
  );
};

/** Vertical 1px ticks from x0 to x1, spanning y0–y1. */
const hatch = (x0: number, x1: number, y0: number, y1: number, color: string, key: string) => {
  const out: React.ReactNode[] = [];
  for (let x = x0 + SPACING; x <= x1 + 0.01; x += SPACING) {
    out.push(<path key={`${key}-${x.toFixed(2)}`} d={`M${x.toFixed(2)} ${y0}V${y1}`} stroke={color} />);
  }
  return out;
};

// ── From Figma ───────────────────────────────────────────────────────────

/** Three hatched bars of different lengths, used for Comparison (Figma 263:9743). */
const CompareIcon = () => (
  <Svg box={[0.5, 0, 189.7, 173.7]} label="Parts of a whole">
    <path d="M190.21 14.78H0.5V29.56H190.21V14.78Z" fill={R} />
    <path d="M54.04 140.43H0.5V155.21H54.04V140.43Z" fill={R} />
    <path d="M114.28 77.6101H0.5V92.3901H114.28V77.6101Z" fill={R} />
    <path d="M0.5 0V173.7" stroke={R} />
    {hatch(0.5, 161.13, 0, 44.35, R, 'a')}
    {hatch(0.5, 127.67, 64.83, 109.17, R, 'b')}
    {hatch(0.5, 67.43, 125.65, 170, R, 'c')}
  </Svg>
);

/** Donut with radial hatching in the open part (Figma 263:9802). */
const DonutIcon = () => {
  const c = 88.02, r = 88.015;
  const spokes = Array.from({ length: 30 }, (_, i) => {
    const a = (i * 6 * Math.PI) / 180;
    const dx = r * Math.sin(a), dy = r * Math.cos(a);
    return <path key={i} d={`M${(c - dx).toFixed(2)} ${(c - dy).toFixed(2)}L${(c + dx).toFixed(2)} ${(c + dy).toFixed(2)}`} stroke={B} />;
  });
  return (
    <Svg box={[4.3, 4.3, 167.4, 167.4]} label="Donut">
      <path d="M155.73 38.82C142.13 20.13 120.99 7.28001 96.7701 4.76001L93.4301 36.56C108.4 38.12 121.46 46.06 129.87 57.61C136.08 66.15 139.76 76.65 139.76 88.01C139.76 116.58 116.6 139.75 88.0201 139.75C86.1901 139.75 84.3901 139.65 82.6101 139.47C67.6401 137.91 54.5801 129.97 46.1701 118.42L20.3101 137.21C33.9101 155.9 55.0501 168.75 79.2701 171.27C82.1501 171.57 85.0601 171.73 88.0201 171.73C134.25 171.73 171.73 134.25 171.73 88.02C171.73 69.63 165.78 52.64 155.73 38.82Z" fill={B} />
      <mask id="cg-donut-mask" style={{ maskType: 'luminance' }} maskUnits="userSpaceOnUse" x="4" y="4" width="168" height="168">
        <path d="M88.0201 4.31006C41.7901 4.31006 4.31006 41.7901 4.31006 88.0201C4.31006 134.25 41.7901 171.73 88.0201 171.73C134.25 171.73 171.73 134.25 171.73 88.0201C171.73 41.7901 134.25 4.31006 88.0201 4.31006ZM88.0201 139.6C59.5301 139.6 36.4401 116.51 36.4401 88.0201C36.4401 59.5301 59.5301 36.4401 88.0201 36.4401C116.51 36.4401 139.6 59.5301 139.6 88.0201C139.6 116.51 116.51 139.6 88.0201 139.6Z" fill="white" />
      </mask>
      <g mask="url(#cg-donut-mask)">{spokes}</g>
    </Svg>
  );
};

/** Two lines over time (Figma 263:9738). */
const TimeIcon = () => (
  <Svg box={[1.3, 19.3, 262.6, 108.8]} label="Time series">
    <path d="M1.31055 128.095L17.0543 124.602C17.9304 124.408 18.732 123.965 19.363 123.327L30.8363 111.722C31.9566 110.589 33.5775 110.106 35.1355 110.44L49.1109 113.44C49.8843 113.606 50.6028 113.966 51.199 114.486L65.4879 126.945C66.338 127.686 67.4278 128.095 68.5557 128.095H80.0635C81.7283 128.095 83.2672 127.208 84.1021 125.767L94.4266 107.956C96.1463 104.989 100.371 104.827 102.313 107.654L112.316 122.214C114.221 124.988 118.347 124.895 120.126 122.038L131.914 103.105C132.53 102.115 133.494 101.392 134.617 101.077L163.466 92.9942C164.662 92.659 165.676 91.8608 166.282 90.7762L181.532 63.4812C181.744 63.1025 181.902 62.6961 182.001 62.2738L191.272 22.8883C192.442 17.9144 199.605 18.1667 200.423 23.2106L212.739 99.1515C213.24 102.241 216.58 103.972 219.394 102.599L227.307 98.7376C229.345 97.7435 231.802 98.3567 233.133 100.192L240.922 110.928C243.247 114.132 248.254 113.171 249.226 109.333L263.863 51.541" strokeWidth="3.19" strokeLinejoin="round" stroke={N} />
    <path d="M263.864 35.2994L247.289 36.352C246.949 36.3735 246.613 36.4322 246.286 36.5268L233.317 40.2824C232.803 40.4313 232.267 40.4906 231.732 40.4578L215.312 39.4487C215.028 39.4312 214.745 39.3877 214.468 39.3185L198.925 35.4384C198.555 35.3461 198.175 35.2994 197.794 35.2994H183.511C182.794 35.2994 182.087 35.4646 181.444 35.7821L168.947 41.9544C167.738 42.5517 166.329 42.5967 165.084 42.0779L150.707 36.0861C149.503 35.5846 148.145 35.6092 146.961 36.1539L133.055 42.5487C132.557 42.7774 132.023 42.9169 131.478 42.9606L100.767 45.4241C100.155 45.4732 99.558 45.6427 99.0114 45.9228L84.1851 53.5198C83.6165 53.8112 83.1137 54.2162 82.708 54.7097L72.8324 66.7217C70.7518 69.2524 66.7797 68.9085 65.1649 66.0579L52.9937 44.571C52.0496 42.9043 50.1832 41.9836 48.2862 42.2486L35.5602 44.0265C34.7627 44.1379 33.9499 44.0411 33.2009 43.7455L21.4392 39.1041C19.6128 38.3833 17.5306 38.8825 16.2295 40.3532L1.3109 57.2166" strokeWidth="3.19" strokeLinejoin="round" stroke={B} />
  </Svg>
);

// ── Drawn to match ───────────────────────────────────────────────────────

/** One bar split into solid shares, the highlighted one in blue, with leader lines out to the labels. */
const StackedIcon = () => (
  <Svg box={[0.5, 8, 190, 158]} label="Horizontal stacked bar">
    <path d="M0.5 50H78.5V124H0.5Z" fill={N} />
    <path d="M82.5 50H128.5V124H82.5Z" fill={B} />
    <path d="M132.5 50H158.5V124H132.5Z" fill={N} />
    <path d="M162.5 50H180.5V124H162.5Z" fill={N} />
    <path d="M184.5 50H190.5V124H184.5Z" fill={N} />
    <path d="M0.5 124V166M82.5 8V50M132.5 124V166M162.5 8V50M190 124V166" stroke={N} />
  </Svg>
);

/** Thin bars on a baseline, with one wide highlighted bar. */
const BarIcon = () => (
  <Svg box={[0.5, 14, 190, 156.5]} label="Varied width bar">
    {[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M0.5 ${(170 - i * 25).toFixed(1)}H8.5`} stroke={N} />)}
    <path d="M18 70H26V170H18Z" fill={N} />
    <path d="M44 30H52V170H44Z" fill={N} />
    <path d="M70 95H78V170H70Z" fill={N} />
    <path d="M96 14H132V170H96Z" fill={R} />
    <path d="M150 112H158V170H150Z" fill={N} />
    <path d="M176 55H184V170H176Z" fill={N} />
    <path d="M12 170.5H190.5" stroke={N} />
  </Svg>
);

/** Solid main bars over hatched comparisons; the top row highlighted. */
const BulletIcon = () => {
  const rows: [number, number, string][] = [[176, 150, B], [116, 160, N], [84, 54, N]];
  return (
    <Svg box={[0.5, 0, 175.5, 173.7]} label="Bullet">
      <path d="M0.5 0V173.7" stroke={N} />
      {rows.map(([main, comp, color], i) => {
        const cy = 22.17 + i * 62.82;
        return (
          <g key={i}>
            {hatch(0.5, comp, cy - 22.17, cy + 22.17, color, `b${i}`)}
            <path d={`M0.5 ${(cy - 7.39).toFixed(2)}H${main}V${(cy + 7.39).toFixed(2)}H0.5Z`} fill={color} />
          </g>
        );
      })}
    </Svg>
  );
};

/** Groups of three: hatched, solid navy and highlighted bars. */
const GroupedIcon = () => {
  const groups = [[172, 112, 132], [98, 58, 146], [150, 124, 80]];
  return (
    <Svg box={[0.5, 0, 167.3, 173.7]} label="Grouped bar">
      <path d="M0.5 0V173.7" stroke={N} />
      {groups.map(([a, b, c], g) => {
        const top = 8 + g * 58;
        return (
          <g key={g}>
            {hatch(0.5, a, top, top + 11, N, `g${g}`)}
            <path d={`M0.5 ${top + 16}H${b}V${top + 27}H0.5Z`} fill={N} />
            <path d={`M0.5 ${top + 32}H${c}V${top + 43}H0.5Z`} fill={B} />
          </g>
        );
      })}
    </Svg>
  );
};

/** A grid with bubbles sized by value; last column highlighted. */
const BubbleIcon = () => {
  const cols = [44, 80, 116, 152];
  const rows = [66, 96, 126, 156];
  const radii = [[3, 5, 2, 13], [5, 3, 4, 11], [8, 4, 3, 8], [12, 6, 5, 5]];
  return (
    <Svg box={[20, 46, 145, 122]} label="Bubble matrix">
      {rows.map(y => <path key={`r${y}`} d={`M20 ${y}H${cols[cols.length - 1]}`} stroke={N} />)}
      {cols.map((x, j) => (
        <path key={`c${x}`} d={`M${x} ${rows[rows.length - 1]}V46`} stroke={j === cols.length - 1 ? R : N} />
      ))}
      {rows.map((y, i) => cols.map((x, j) => (
        <circle key={`${i}-${j}`} cx={x} cy={y} r={radii[i][j]} fill={j === cols.length - 1 ? R : N} />
      )))}
    </Svg>
  );
};

const USE_CASE: Record<ChartTypeInfo['group'], React.FC> = { whole: DonutIcon, compare: CompareIcon, time: TimeIcon };
const CHART: Record<ChartTypeId, React.FC> = {
  donut: DonutIcon, stacked: StackedIcon, bar: BarIcon, bullet: BulletIcon,
  bubble: BubbleIcon, grouped: GroupedIcon, line: TimeIcon,
};

const Frame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div aria-hidden="true" className="h-[124px] w-full flex items-center justify-center shrink-0">{children}</div>
);

export const UseCaseIcon: React.FC<{ id: ChartTypeInfo['group'] }> = ({ id }) => { const I = USE_CASE[id]; return <Frame><I /></Frame>; };
export const ChartIcon: React.FC<{ id: ChartTypeId }> = ({ id }) => { const I = CHART[id]; return <Frame><I /></Frame>; };
