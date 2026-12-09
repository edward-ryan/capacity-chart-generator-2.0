import { ChartType } from '../../types';
import { ThemeName } from '../themes';

/** Identifies the format. Bump only for changes that old readers can't handle. */
export const SPEC_ID = 'capacity-chart/v1';

/**
 * A chart spec: everything needed to draw one Capacity chart, and nothing
 * about how ChartGen's interface was set up. Written by ChartGen, AI tools or
 * people; drawn only by the renderer. JSON Schema: /spec/capacity-chart-v1.schema.json
 *
 * x is always the bottom axis and y the left one, whatever the chart type.
 */
export interface ChartSpecV1 {
  spec: typeof SPEC_ID;
  type: ChartType;
  /** Shown in capitals. Leave out for no title. */
  title?: string;
  caption?: string;
  source?: string;
  /** A sentence describing the chart for screen readers. Built from the title and data when left out. */
  alt?: string;
  data: {
    /** Names of the value columns, in order (lines, bars in a group, bubble columns, main/comparison). */
    series?: string[];
    rows: { label: string; values: number[] }[];
  };
  /**
   * What to emphasize. Rows and columns can be named by label or by
   * position (0 = first). Donut: true or false.
   */
  highlight?: boolean | { row?: string | number; series?: string | number; column?: string | number };
  format?: {
    unit?: 'none' | 'dollar' | 'percent';
    /** 1.2M instead of 1,200,000. */
    abbreviate?: boolean;
  };
  /** Value labels on bars or bubbles. */
  values?: boolean;
  axes?: {
    x?: AxisSpec & { labels?: 'angled' | 'horizontal' };
    y?: AxisSpec;
  };
  donut?: { outer?: number; inner?: number };
  style?: {
    /** One of the approved color pairs. Line, bullet and grouped charts are always on white. */
    theme?: ThemeName;
    /** Line, bullet and grouped charts: color of the highlighted line, row or series. */
    highlightColor?: 'blue' | 'red' | 'purple';
  };
  canvas?: { size?: 'square' | 'vertical' | 'wide'; width?: number; height?: number };
}

export interface AxisSpec {
  title?: string;
  /** Show the axis numbers. */
  numbers?: boolean;
  /** Which numbers to label: just the ends, or every other tick. */
  labelEvery?: 'start-end' | 'every-other';
  density?: 'less' | 'medium' | 'more';
}

/** A problem found in a spec, in words a person can act on. */
export interface SpecProblem {
  /** Where it is, such as "data.rows[2].values[0]". Empty for the whole spec. */
  path: string;
  message: string;
}
