import { ChartSettings, StepId } from '../../types';
import { getCanvasDimensions } from '../chartTypes';

/** Reports something the draw code noticed. Defaults to an automatic adjustment; 'error' marks a layout that can't work. */
export type Note = (message: string, opts?: { step?: StepId; fix?: string; key?: string; severity?: 'adjusted' | 'warning' | 'error' }) => void;

/** Everything a chart's draw function needs. Sizes are scaled by k so smaller canvases stay in proportion. */
export interface DrawCtx {
  p: any;
  s: ChartSettings;
  W: number;
  H: number;
  /** Scale factor: 1 at the 1500px presets. */
  k: number;
  /** Outer margin. */
  m: number;
  fg: string;
  hi: string;
  /** Reports an automatic adjustment (a label shortened, a donut resized). */
  note: Note;
}

export const isDarkColor = (color: string) => {
  const hex = (color || '#ffffff').replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.6;
};

export const makeCtx = (p: any, s: ChartSettings, note?: Note): DrawCtx => {
  const { width: W, height: H } = getCanvasDimensions(s);
  const k = Math.min(2, Math.max(0.35, Math.min(W, H) / 1500));
  const fg = s.contentColor || '#000000';
  return {
    p, s, W, H, k,
    m: 100 * k,
    fg,
    hi: isDarkColor(s.backgroundColor) ? '#EBFA64' : '#1360F9',
    note: note || (() => {}),
  };
};

/**
 * Only the weights we ship are used: Basel Grotesk Regular, Basel Grotesk Mono
 * Regular and Basel Classic Medium. Never ask for bold, or the browser fakes it
 * by smearing the regular face (audit bug M6).
 */
export const setFont = (p: any, family: string, size: number) => {
  p.textFont(family);
  p.textSize(size);
  p.textStyle(p.NORMAL);
};

/** The real weight of each face, used for SVG export so other apps pick the right font. */
export const FONT_WEIGHT: Record<string, string> = {
  'Basel Classic': '500',
  'Basel Grotesk': '400',
  'Basel Grotesk Mono': '400',
};

/**
 * How each face is named in exported SVGs. Illustrator matches fonts by
 * PostScript name (its own SVG export writes them that way), so that comes
 * first; when there is no exact match it otherwise guesses, and with a family
 * name alone it lands on another Basel face without warning. The family name
 * follows for browsers, then a generic family so anything still missing falls
 * back to a system font instead of a look-alike.
 * If the installed fonts use different PostScript names, change them here.
 */
export const SVG_FONT_FAMILY: Record<string, string> = {
  'Basel Classic': "'BaselClassic-Medium', 'Basel Classic', serif",
  'Basel Grotesk': "'BaselGrotesk-Regular', 'Basel Grotesk', sans-serif",
  'Basel Grotesk Mono': "'BaselGroteskMono-Regular', 'Basel Grotesk Mono', monospace",
};

const ELLIPSIS = '…';

/** Shortens text with an ellipsis so it fits maxW. Uses the current font. */
export const ellipsize = (p: any, text: string, maxW: number): string => {
  if (p.textWidth(text) <= maxW) return text;
  let t = text;
  while (t.length > 0 && p.textWidth(t.trimEnd() + ELLIPSIS) > maxW) t = t.slice(0, -1);
  return t.trimEnd() + ELLIPSIS;
};

/**
 * Wraps text to maxW using the current font. Respects typed line breaks,
 * breaks words that are too long on their own, and shortens the last line
 * with an ellipsis if there are more lines than maxLines.
 * Used by both the PNG and SVG output, so they always match.
 */
export const wrapText = (p: any, text: string, maxW: number, maxLines = Infinity): { lines: string[]; truncated: boolean } => {
  const lines: string[] = [];
  const paragraphs = String(text ?? '').split('\n');
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); continue; }
    let line = '';
    for (let word of words) {
      // Break single words that are wider than the line.
      while (p.textWidth(word) > maxW && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && p.textWidth(word.slice(0, cut)) > maxW) cut--;
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      const test = line ? `${line} ${word}` : word;
      if (line && p.textWidth(test) > maxW) { lines.push(line); line = word; }
      else line = test;
    }
    lines.push(line);
  }
  // Drop trailing empty lines from stray returns.
  while (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = ellipsize(p, kept[maxLines - 1] + ' ' + lines[maxLines], maxW);
    return { lines: kept, truncated: true };
  }
  return { lines, truncated: false };
};

/** Width of the longest single word, so callers can shrink type before breaking a word. */
export const widestWord = (p: any, text: string) =>
  String(text ?? '').split(/\s+/).filter(Boolean).reduce((m, w) => Math.max(m, p.textWidth(w)), 0);

export const maxWidth = (p: any, lines: string[]) => lines.reduce((m, l) => Math.max(m, p.textWidth(l)), 0);

export const short = (t: string, n = 28) => {
  const s = String(t).replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};
