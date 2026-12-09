export interface ChartDataRow {
  label: string;
  /** First (or only) series. */
  value: number;
  /** Series 2–5 for charts with more than one series (line chart). */
  more?: number[];
}

export type CanvasType = 'square' | 'vertical' | 'wide' | 'custom';

/** Chart types that can be drawn today. New types are added here as they are built. */
export type ChartType = 'bar' | 'donut' | 'stacked' | 'line';

/** Every chart type shown in the picker, including ones still being built. */
export type ChartTypeId = ChartType | 'bullet' | 'grouped' | 'bubble';

export type StepId = 'chart' | 'data' | 'text' | 'style' | 'export';

export interface ChartSettings {
  chartType: ChartType;
  title: string;
  showTitle: boolean;
  caption: string;
  showCaption: boolean;
  source: string;
  showSource: boolean;
  data: ChartDataRow[];
  highlightedIndex?: number;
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
  // Line specific
  /** Series names, shown in the legend. One per series, up to 5. */
  seriesNames?: string[];
  /** Color of the highlighted (starred) line. Limited to colors with good contrast on white. */
  lineHighlightColor?: string;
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
