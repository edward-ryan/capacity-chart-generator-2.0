import { FONT_WEIGHT, SVG_FONT_FAMILY } from './common';
/**
 * A small stand-in for p5 that writes SVG elements and records where every
 * piece of text and every bar lands. The same draw code runs here as on the
 * canvas, which keeps the SVG export identical to the PNG and lets the
 * layout check measure the real output.
 */

export interface TextRecord {
  str: string;
  /** Corners of the text box in canvas coordinates. */
  quad: [number, number][];
  size: number;
}

export interface RectRecord {
  x: number; y: number; w: number; h: number;
  fill: string | null;
}

export const createMockP5 = (width: number, height: number) => {
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = document.createElementNS(NS, 'svg') as SVGSVGElement;
  svgEl.setAttribute('width', String(width));
  svgEl.setAttribute('height', String(height));
  svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svgEl.setAttribute('xmlns', NS);

  const mc = document.createElement('canvas');
  const mctx = mc.getContext('2d')!;

  const texts: TextRecord[] = [];
  const rects: RectRecord[] = [];

  let _fill: string | null = '#000000';
  let _stroke: string | null = '#000000';
  let _sw = 1;
  let _fontSize = 12;
  let _fontFamily = 'sans-serif';
  let _fontWeight = 'normal';
  let _hAlign = 'left';
  let _vAlign = 'alphabetic';
  let _leading = 0;
  let _path: string[] = [];
  let _dash: number[] = [];
  let _matrix = new DOMMatrix();
  const stack: any[] = [];

  const mkEl = (tag: string, attrs: Record<string, string | number | undefined | null>) => {
    const el = document.createElementNS(NS, tag) as SVGElement;
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) el.setAttribute(k, String(v));
    return el;
  };
  const isIdentity = () => _matrix.isIdentity;
  const appendEl = (el: SVGElement) => {
    if (!isIdentity()) {
      const { a, b, c, d, e, f } = _matrix;
      el.setAttribute('transform', `matrix(${a} ${b} ${c} ${d} ${e} ${f})`);
    }
    svgEl.appendChild(el);
  };
  const colorStr = (c: string | number | null) => (c === null ? 'none' : typeof c === 'number' ? `rgb(${c},${c},${c})` : c);
  const syncFont = () => { mctx.font = `${_fontWeight} ${_fontSize}px '${_fontFamily}'`; };
  const anchor = () => (_hAlign === 'center' ? 'middle' : _hAlign === 'right' ? 'end' : 'start');
  const baseline = () => {
    if (_vAlign === 'center') return 'central';
    if (_vAlign === 'top') return 'hanging';
    if (_vAlign === 'bottom') return 'text-after-edge';
    return 'alphabetic';
  };

  /** Records the text box (cap height to baseline, plus descenders) after transforms. */
  const recordText = (str: string, x: number, y: number) => {
    if (!str.trim()) return;
    const w = mctx.measureText(str).width;
    const asc = _fontSize * 0.72;
    const desc = _fontSize * 0.2;
    let base = y;
    if (_vAlign === 'top') base = y + _fontSize * 0.8;
    else if (_vAlign === 'bottom') base = y - _fontSize * 0.2;
    else if (_vAlign === 'center') base = y + (_fontSize * 0.8 - _fontSize * 0.2) / 2;
    let x0 = x;
    if (_hAlign === 'center') x0 = x - w / 2;
    else if (_hAlign === 'right') x0 = x - w;
    const pts: [number, number][] = [[x0, base - asc], [x0 + w, base - asc], [x0 + w, base + desc], [x0, base + desc]];
    const quad = pts.map(([px, py]) => {
      const pt = _matrix.transformPoint(new DOMPoint(px, py));
      return [pt.x, pt.y] as [number, number];
    });
    texts.push({ str, quad, size: _fontSize });
  };

  const CLOSE = 'close';
  const p: any = {
    _renderer: true,
    width, height,
    CENTER: 'center', LEFT: 'left', RIGHT: 'right', TOP: 'top', BOTTOM: 'bottom', BASELINE: 'alphabetic',
    BOLD: 'bold', NORMAL: 'normal', CLOSE, ROUND: 'round', SQUARE: 'square',
    strokeJoin: () => {}, strokeCap: () => {},
    drawingContext: { setLineDash: (arr: number[]) => { _dash = [...arr]; } },
    TWO_PI: Math.PI * 2, HALF_PI: Math.PI / 2, QUARTER_PI: Math.PI / 4, PI: Math.PI,
    radians: (d: number) => (d * Math.PI) / 180,

    background: (c: string | number) => { svgEl.appendChild(mkEl('rect', { x: 0, y: 0, width, height, fill: colorStr(c) })); },
    fill: (c: string | number) => { _fill = colorStr(c); },
    noFill: () => { _fill = null; },
    stroke: (c: string | number) => { _stroke = colorStr(c); },
    noStroke: () => { _stroke = null; },
    strokeWeight: (w: number) => { _sw = w; },

    line: (x1: number, y1: number, x2: number, y2: number) => {
      appendEl(mkEl('line', { x1, y1, x2, y2, stroke: _stroke ?? 'none', 'stroke-width': _stroke ? _sw : undefined, fill: 'none', 'stroke-dasharray': _dash.length ? _dash.join(' ') : undefined }));
    },
    rect: (x: number, y: number, w: number, h: number) => {
      appendEl(mkEl('rect', { x, y, width: w, height: h, fill: _fill ?? 'none', stroke: _stroke ?? 'none', 'stroke-width': _stroke ? _sw : undefined }));
      if (isIdentity() && _fill && w > 0.5 && h > 0.5) rects.push({ x, y, w, h, fill: _fill });
    },
    ellipse: (cx: number, cy: number, w: number, h: number) => {
      appendEl(mkEl('ellipse', { cx, cy, rx: w / 2, ry: h / 2, fill: _fill ?? 'none', stroke: _stroke ?? 'none', 'stroke-width': _stroke ? _sw : undefined }));
    },
    beginShape: () => { _path = []; },
    vertex: (x: number, y: number) => { _path.push(`${_path.length ? 'L' : 'M'} ${x} ${y}`); },
    endShape: (mode?: string) => {
      if (mode === CLOSE) _path.push('Z');
      appendEl(mkEl('path', { d: _path.join(' '), fill: _fill ?? 'none', stroke: _stroke ?? 'none', 'stroke-width': _stroke ? _sw : undefined, 'stroke-dasharray': _dash.length ? _dash.join(' ') : undefined, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      _path = [];
    },

    textFont: (name: string) => { _fontFamily = name; _fontWeight = FONT_WEIGHT[name] || '400'; syncFont(); },
    textSize: (size: number) => { _fontSize = size; syncFont(); },
    textStyle: (_style: string) => { _fontWeight = FONT_WEIGHT[_fontFamily] || '400'; syncFont(); },
    textAlign: (h: string, v?: string) => { _hAlign = h; if (v !== undefined) _vAlign = v; },
    textLeading: (n: number) => { _leading = n; },
    textWidth: (str: string) => { syncFont(); return mctx.measureText(String(str)).width; },
    text: (str: string | number, x: number, y: number) => {
      const s = String(str);
      syncFont();
      const el = mkEl('text', {
        x, y,
        'font-family': SVG_FONT_FAMILY[_fontFamily] ?? `'${_fontFamily}'`, 'font-size': _fontSize, 'font-weight': _fontWeight,
        fill: _fill ?? 'none', stroke: 'none', 'text-anchor': anchor(), 'dominant-baseline': baseline(),
      });
      el.textContent = s;
      appendEl(el);
      recordText(s, x, y);
    },

    push: () => { stack.push({ _fill, _stroke, _sw, _fontSize, _fontFamily, _fontWeight, _hAlign, _vAlign, _leading, _dash: [..._dash], m: DOMMatrix.fromMatrix(_matrix) }); },
    pop: () => {
      const st = stack.pop(); if (!st) return;
      ({ _fill, _stroke, _sw, _fontSize, _fontFamily, _fontWeight, _hAlign, _vAlign, _leading, _dash } = st);
      _matrix = st.m; syncFont();
    },
    translate: (x: number, y: number) => { _matrix = _matrix.translate(x, y); },
    rotate: (a: number) => { _matrix = _matrix.rotate((a * 180) / Math.PI); },

    getSVGElement: () => svgEl,
    records: { texts, rects },
  };
  void _leading;
  return p;
};

export const svgString = (p: any) => {
  let s = new XMLSerializer().serializeToString(p.getSVGElement());
  if (!s.includes('xmlns="http://www.w3.org/2000/svg"')) s = s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n${s}`;
};
