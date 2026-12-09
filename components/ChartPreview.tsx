import React, { useEffect, useRef, useState } from 'react';
import { ChartSettings } from '../types';
import { getCanvasDimensions } from '../lib/chartTypes';
import { drawChart, formatSpec, settingsToSpec, svgFromSettings } from '../lib/renderer';
import { serializeSettings } from '../lib/settingsFile';

declare const p5: any;
declare const JSZip: any;

interface ChartPreviewProps {
  settings: ChartSettings;
}

export const exportFilename = (s: ChartSettings) => {
  const slug = (s.title || 'chart').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'chart';
  const d = new Date();
  const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `capacity-${slug}-${date}`;
};

/** SVG download: drawn by the shared renderer. */
export const buildSvg = (s: ChartSettings) => svgFromSettings(s);

const triggerDownload = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

export const ChartPreview: React.FC<ChartPreviewProps> = ({ settings }) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const p5Ref = useRef<any>(null);
  const settingsRef = useRef(settings);
  const [box, setBox] = useState({ w: 800, h: 700 });

  const { width: canvasW, height: canvasH } = getCanvasDimensions(settings);
  const scale = Math.min(box.w / canvasW, box.h / canvasH);
  const displayW = Math.max(1, Math.floor(canvasW * scale));
  const displayH = Math.max(1, Math.floor(canvasH * scale));

  // Fit the preview to whatever space is available.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      const r = entries[0].contentRect;
      setBox({ w: Math.max(120, r.width - 48), h: Math.max(120, r.height - 48) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    settingsRef.current = settings;
    const p = p5Ref.current;
    if (p) {
      const { width, height } = getCanvasDimensions(settings);
      if (p.width !== width || p.height !== height) p.resizeCanvas(width, height);
      p.redraw();
    }
  }, [settings]);

  useEffect(() => {
    if (!containerRef.current) return;
    const init = () => {
      if (typeof p5 === 'undefined' || !containerRef.current) return;
      const sketch = (p: any) => {
        p.setup = () => {
          const { width, height } = getCanvasDimensions(settingsRef.current);
          p.createCanvas(width, height); p.pixelDensity(1); p.noLoop();
        };
        p.draw = () => drawChart(p, settingsRef.current);
      };
      try { p5Ref.current = new p5(sketch, containerRef.current); } catch (e) { console.error('p5 init error:', e); }
    };
    Promise.all([
      document.fonts.load('normal 16px "Basel Grotesk"'),
      document.fonts.load('normal 16px "Basel Grotesk Mono"'),
      document.fonts.load('500 16px "Basel Classic"'),
    ]).then(init).catch(init);
    return () => { if (p5Ref.current) { p5Ref.current.remove(); p5Ref.current = null; } };
  }, []);

  useEffect(() => {
    const onDownload = async (e: any) => {
      const format = e.detail?.format || 'png';
      const s = settingsRef.current;
      const name = exportFilename(s);
      const canvas: HTMLCanvasElement | undefined = p5Ref.current?.canvas;
      const pngBlob = () => new Promise<Blob | null>(res => canvas ? canvas.toBlob(res, 'image/png') : res(null));

      if (format === 'png') {
        const b = await pngBlob(); if (b) triggerDownload(b, `${name}.png`);
      } else if (format === 'svg') {
        triggerDownload(new Blob([buildSvg(s)], { type: 'image/svg+xml;charset=utf-8' }), `${name}.svg`);
      } else if (format === 'json') {
        triggerDownload(new Blob([serializeSettings(s)], { type: 'application/json' }), `${name}.json`);
      } else if (format === 'spec') {
        triggerDownload(new Blob([formatSpec(settingsToSpec(s))], { type: 'application/json' }), `${name}.spec.json`);
      } else if (format === 'zip') {
        const zip = new JSZip();
        zip.file(`${name}.json`, serializeSettings(s));
        const b = await pngBlob(); if (b) zip.file(`${name}.png`, b);
        zip.file(`${name}.svg`, buildSvg(s));
        zip.file(`${name}.spec.json`, formatSpec(settingsToSpec(s)));
        triggerDownload(await zip.generateAsync({ type: 'blob' }), `${name}.zip`);
      }
    };
    window.addEventListener('download-chart', onDownload);
    return () => window.removeEventListener('download-chart', onDownload);
  }, []);

  return (
    <div ref={frameRef} className="absolute inset-0 flex items-center justify-center">
      <div
        className="bg-white shadow-2xl ring-1 ring-black/10"
        style={{ width: displayW, height: displayH, overflow: 'hidden' }}
        role="img"
        aria-label={`${settings.title || 'Chart'} preview`}
      >
        <div ref={containerRef} />
        <style>{`canvas { width: ${displayW}px !important; height: ${displayH}px !important; display: block; outline: none; }`}</style>
      </div>
    </div>
  );
};
