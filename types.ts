export interface ChartDataRow {
  label: string;
  /** First (or only) series. */
  value: number;
  /** Series 2 and up for charts with more than one series (line, bullet, grouped, bubble). */
  more?: number[];
}

export type CanvasType = 'square' | 'vertical' | 'wide' | 'custom';

/** Chart types that can be drawn today. New types are added here as they are built. */
export type ChartType = 'bar' | 'donut' | 'stacked' | 'line' | 'bullet' | 'grouped' | 'bubble';

/** Every chart type shown in the picker, including ones still being built. */
export type ChartTypeId = ChartType;

export type StepId = 'chart' | 'data' | 'text' | 'style' | 'export';

export interface ChartSettings {
  chartType: ChartType;
  title: string;
  showTitle: boolean;
  caption: string;
  showCaption: boolean;
  source: string;
  showSource: boolean;
  /** Screen reader description; built from the title and data when empty. */
  alt?: string;
  data: ChartDataRow[];
  highlightedIndex?: number;
  /** Bubble matrix: the starred column (-1 for none). A row or a column can be starred, not both. */
  highlightedColumn?: number;
  useHighlightColor: boolean;
  showVisualizer: boolean;
  yAxisDensity: number; // 0: Less, 1: Medium, 2: More
  yAxisLabelMode: 'startEnd' | 'continuous';
  yAxisTitle: string;
  showYAxisTitle: boolean;
  showYAxisLabels: boolean;
  xAxisLabel: string;
  showXAxisLabel: boolean;
  showAngledLabels: boolean;
  showBarValues: boolean;
  canvasType: CanvasType;
  customWidth?: number;
  customHeight?: number;
  backgroundColor: string;
  contentColor: string;
  // Bar specific
  unitType?: 'none' | 'dollar' | 'percent';
  abbreviateNumbers?: boolean;
  // Line, bullet and grouped
  /** Series names, shown in the legend. One per series, up to 5. */
  seriesNames?: string[];
  /** Color of the starred line, row or series. Limited to colors with good contrast on white. */
  lineHighlightColor?: string;
  // Stacked
  /** Draw segments in the order entered instead of largest first (for ordered answers such as Daily → Never). */
  keepOrder?: boolean;
  // Donut specific
  innerRadius?: number;
  outerRadius?: number;
}

export type CheckSeverity = 'error' | 'warning' | 'adjusted';

export interface CheckIssue {
  id: string;
  severity: CheckSeverity;
  message: string;
  fix?: string;
  step?: StepId;
}
