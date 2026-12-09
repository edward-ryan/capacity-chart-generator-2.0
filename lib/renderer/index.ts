/**
 * The Capacity chart renderer: the one place charts are drawn.
 *
 * ChartGen calls it for its preview, downloads and layout checks, and the
 * <capacity-chart> web component calls it to draw charts on other sites. It
 * needs a browser (text is measured with the page's fonts), but not p5: SVG
 * output uses its own lightweight drawing surface (draw/mockP5.ts).
 *
 *   renderSVG(spec)      → SVG text, from a chart spec or ChartGen settings
 *   drawChart(p, s)      → draws onto a p5 canvas (ChartGen's PNG preview)
 *   checkChart(s)        → layout and data checks, in plain language
 *   validateSpec(json)   → reads and checks a chart spec
 */
import { ChartSettings } from '../../types';
import { getCanvasDimensions } from '../chartTypes';
import { drawChart } from '../draw';
import { createMockP5, svgString } from '../draw/mockP5';
import { runChecks } from '../checks';
import { ChartSpecV1, SpecProblem, describeChart, settingsToSpec, specToSettings, validateSpec } from '../spec';

export { drawChart, runChecks as checkChart, describeChart, settingsToSpec, specToSettings, validateSpec };
export { chartForAI } from '../spec';
export { SPEC_ID, formatSpec } from '../spec';
export type { ChartSpecV1, SpecProblem, SpecResult } from '../spec';
export { THEMES } from '../themes';

/** The pixel size a chart is drawn at. */
export const chartSize = (s: ChartSettings) => getCanvasDimensions(s);

/** Draws ChartGen settings as SVG text. */
export const svgFromSettings = (s: ChartSettings): string => {
  const { width, height } = getCanvasDimensions(s);
  const p = createMockP5(width, height);
  drawChart(p, s);
  return svgString(p);
};

export interface RenderResult {
  svg?: string;
  settings?: ChartSettings;
  width?: number;
  height?: number;
  /** A sentence describing the chart, for screen readers. */
  alt?: string;
  errors: SpecProblem[];
  warnings: SpecProblem[];
}

/** Checks a chart spec and draws it as SVG. Nothing is drawn when the spec has errors. */
export const renderSVG = (spec: ChartSpecV1 | string | unknown): RenderResult => {
  const r = validateSpec(spec);
  if (!r.settings) return { errors: r.errors, warnings: r.warnings };
  const { width, height } = getCanvasDimensions(r.settings);
  return {
    svg: svgFromSettings(r.settings),
    settings: r.settings,
    width, height,
    alt: r.settings.alt?.trim() || describeChart(r.settings),
    errors: [], warnings: r.warnings,
  };
};
