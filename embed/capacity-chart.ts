/**
 * <capacity-chart>: draws a Capacity chart from a chart spec on any web page.
 *
 *   <script src="https://<chartgen-site>/embed/capacity-chart.js"></script>
 *   <capacity-chart spec="/charts/figure-3.json"></capacity-chart>
 *
 * The spec can also be written inside the tag:
 *
 *   <capacity-chart>
 *     <script type="application/json">{ "spec": "capacity-chart/v1", … }</script>
 *   </capacity-chart>
 *
 * or set from code: document.querySelector('capacity-chart').spec = { … }.
 *
 * The script brings the Capacity fonts with it (loaded from the fonts folder
 * next to it) and draws with the same renderer as ChartGen, so a chart here
 * matches the SVG that ChartGen downloads. The chart scales to the width of
 * the element and keeps its proportions.
 *
 * Events: `render` (detail: { width, height, alt, warnings }) after drawing,
 * `error` (detail: { errors }) when the spec can't be read or drawn.
 */
import { renderSVG } from '../lib/renderer';
import type { SpecProblem } from '../lib/renderer';

const TAG = 'capacity-chart';
const VERSION = '1';

/** Where this script was loaded from, so the fonts can be found next to it. */
const scriptBase = (() => {
  const cur = document.currentScript as HTMLScriptElement | null;
  const src = cur?.src
    || ([...document.querySelectorAll('script[src]')] as HTMLScriptElement[])
      .map(s => s.src).find(s => /capacity-chart(\.min)?\.js(\?|#|$)/.test(s))
    || location.href;
  return new URL('.', src).href;
})();

/** The faces the charts use, with the names the renderer asks for. Only these weights are drawn. */
const FACES = [
  { family: 'Basel Grotesk', file: 'Basel-Grotesk-Regular.woff2', weight: '400' },
  { family: 'Basel Grotesk Mono', file: 'Basel-Grotesk-Mono-Regular.woff2', weight: '400' },
  { family: 'Basel Classic', file: 'Basel-Classic-Medium.woff2', weight: '500' },
];

let fontsReady: Promise<void> | null = null;

/**
 * Adds the fonts to the page once. Text is measured before it is placed, so
 * nothing is drawn until the fonts have loaded; if they fail, charts are drawn
 * with the fallback fonts and a warning goes to the console.
 */
const loadFonts = () => {
  if (fontsReady) return fontsReady;
  const base = new URL('fonts/', scriptBase).href;
  fontsReady = Promise.all(FACES.map(f => {
    const face = new FontFace(f.family, `url("${base}${f.file}") format("woff2")`, { weight: f.weight, style: 'normal' });
    document.fonts.add(face);
    return face.load();
  })).then(() => undefined, err => {
    console.warn(`<${TAG}>: the Capacity fonts could not be loaded from ${base}, so charts use fallback fonts.`, err);
  });
  return fontsReady;
};

const STYLE = `
:host { display: block; max-width: 100%; }
:host([hidden]) { display: none; }
.chart svg { display: block; width: 100%; height: auto; }
.error {
  font: 14px/1.45 system-ui, sans-serif; color: #7a1010; background: #fff4f4;
  border: 1px solid #e3a4a4; padding: 12px 16px; border-radius: 4px;
}
.error strong { display: block; margin-bottom: 4px; }
.error ul { margin: 0; padding-left: 1.2em; }
.fallback ::slotted(img), .fallback ::slotted(picture) { display: block; width: 100%; height: auto; }
:host([state="drawn"]) .fallback { display: none; }
:host([state="error"][has-fallback]) .error { display: none; }
`;

const problemText = (p: SpecProblem) => (p.path ? `${p.path}: ` : '') + p.message;

class CapacityChart extends HTMLElement {
  static observedAttributes = ['spec', 'src'];

  private root: ShadowRoot;
  private box: HTMLDivElement;
  private _spec: unknown = undefined;
  private _svg = '';
  private run = 0;
  private observer: MutationObserver | null = null;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = STYLE;
    this.box = document.createElement('div');
    this.box.className = 'chart';
    // A picture placed inside the tag shows until the chart is drawn, and
    // stays if it can't be: when the script or a spec fails to load, or the
    // spec has a problem. (Before the script runs, the browser shows it as is.)
    const fallback = document.createElement('div');
    fallback.className = 'fallback';
    fallback.append(document.createElement('slot'));
    this.root.append(style, this.box, fallback);
  }

  private hasFallback() { return !!this.querySelector(':scope > img, :scope > picture'); }

  private setState(state: 'loading' | 'drawn' | 'error') {
    this.setAttribute('state', state);
    this.toggleAttribute('has-fallback', this.hasFallback());
  }

  /** The chart spec, as an object or JSON text. Setting it redraws the chart. */
  get spec() { return this._spec; }
  set spec(value: unknown) { this._spec = value; this.update(); }

  /** The drawn chart as SVG text (empty until it has been drawn). */
  get svg() { return this._svg; }

  connectedCallback() {
    // Specs written inside the tag may arrive after the element itself.
    this.observer = new MutationObserver(() => this.update());
    this.observer.observe(this, { childList: true, subtree: true, characterData: true });
    this.update();
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.observer = null;
  }

  attributeChangedCallback() { if (this.isConnected) this.update(); }

  private inlineSpec() {
    const el = this.querySelector('script[type="application/json"]');
    return el?.textContent?.trim() || undefined;
  }

  private async update() {
    const run = ++this.run;
    if (!this.hasAttribute('state')) this.setState('loading');
    const url = this.getAttribute('spec') || this.getAttribute('src');
    let spec: unknown = this._spec ?? this.inlineSpec();
    if (spec === undefined && url) {
      try {
        const res = await fetch(new URL(url, document.baseURI).href);
        if (!res.ok) throw new Error(`the server answered ${res.status}`);
        spec = await res.text();
        // Some servers answer a missing file with a web page instead of an error.
        if (/^\s*</.test(spec as string)) throw new Error('the address returned a web page, not a spec file');
      } catch (e) {
        if (run === this.run) this.fail([{ path: '', message: `Couldn't load the chart spec from ${url} (${(e as Error).message}).` }]);
        return;
      }
    }
    if (spec === undefined) return; // nothing to draw yet
    await loadFonts();
    if (run !== this.run) return; // a newer spec arrived while waiting

    const r = renderSVG(spec);
    if (!r.svg) { this.fail(r.errors); return; }
    r.warnings.forEach(w => console.warn(`<${TAG}>: ${problemText(w)}`));

    this._svg = r.svg;
    this.setState('drawn');
    this.box.className = 'chart';
    this.box.removeAttribute('role');
    this.box.innerHTML = r.svg.replace(/^<\?xml[^>]*>\s*/, '');
    const svg = this.box.querySelector('svg')!;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', r.alt || '');
    this.dispatchEvent(new CustomEvent('render', { detail: { width: r.width, height: r.height, alt: r.alt, warnings: r.warnings } }));
  }

  private fail(errors: SpecProblem[]) {
    this._svg = '';
    this.setState('error');
    this.box.className = 'error';
    this.box.setAttribute('role', 'alert');
    const head = document.createElement('strong');
    head.textContent = "This chart couldn't be drawn.";
    const list = document.createElement('ul');
    for (const e of errors) {
      const li = document.createElement('li');
      li.textContent = e.message; // the field path stays in the console, for whoever wrote the spec
      list.append(li);
    }
    this.box.replaceChildren(head, list);
    errors.forEach(e => console.error(`<${TAG}>: ${problemText(e)}`));
    this.dispatchEvent(new CustomEvent('error', { detail: { errors } }));
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, CapacityChart);

/** Also available as window.CapacityChart, for checking a spec or drawing SVG from code (set here too, so it works when loaded as a module). */
(window as any).CapacityChart = { renderSVG, VERSION };
export { renderSVG, VERSION };
