# Capacity Chart Generator 2.0

Guided chart tool for Capacity (Option C, “Guided steps”). The original 1.0 tool lives in `edward-ryan/capacity-chart-generator` and is untouched.

## Run locally

```
npm install
npm run dev
```

`npm run build` writes the site to `dist/` (Netlify runs this).

## How it’s organized

| Where | What |
| --- | --- |
| `App.tsx` | Step bar (Data, Chart, Text, Style, Export), undo / redo, autosave, canvas sizes, live layout status |
| `components/StartScreen.tsx` | First screen: pick a chart, start with data, or open a saved chart |
| `components/ChartPicker.tsx` | Chart types grouped by purpose. Types still being built show as “Coming soon” |
| `components/steps.tsx` | The five step panels |
| `components/ChartPreview.tsx` | p5 canvas preview and PNG / SVG / ZIP / chart file downloads |
| `lib/chartTypes.ts` | Chart type list, defaults, canvas presets, chart suggestion |
| `lib/draw/` | Drawing code. `meta.ts` places title, caption and source the same way for every chart; `bar.ts`, `stacked.ts`, `donut.ts`, `line.ts`, `hbar.ts` (bullet and grouped bar) and `bubble.ts` (bubble matrix) draw each chart |
| `lib/draw/mockP5.ts` | Renders the same drawing code to SVG and records where text lands |
| `lib/chartFit.ts` | Which chart types suit the data. Each type has a rule that returns suggested, works, caution (allowed, with a note) or blocked (would mislead) |
| `lib/checks.ts` | Layout and data checks (text off the canvas, overlapping text, text on bars, totals) |
| `lib/csv.ts`, `lib/settingsFile.ts` | CSV / paste import and chart file loading, with nothing dropped silently |
| `lib/series.ts` | Multi-series data (line, bullet, grouped, bubble): series per type, names, highlight colors |
| `lib/format.ts` | Number formatting (1.05K, 1M, no float noise) |

## Adding a chart type

1. Add the id to `ChartType` in `types.ts`.
2. Write `lib/draw/<type>.ts`. Start with `const meta = drawMeta(ctx)` and draw between `meta.top` and `meta.bottom`. Size everything with `ctx.k`, wrap text with `wrapText`, and call `ctx.note()` when you shorten or resize something.
3. Add it to `drawChart` in `lib/draw/index.ts`.
4. Set `available: true` for it in `CHART_TYPES` and add sample data in `lib/chartTypes.ts`.
5. Check its fit rule in `RULES` in `lib/chartFit.ts`. Block only what would mislead; use caution for judgement calls.

The layout check and SVG export pick up new chart types automatically, because they run the same drawing code.

## Testing

Opening the site with `?test` in the URL exposes `window.__chartgen.load(settings)` and `window.__chartgen.check(settings)` for the stress-test suite.

## Line chart rules

- Always on white. Only the starred line's color can change, and only to colors with at least 3:1 contrast on white (blue by default, red, purple).
- Up to 5 lines, same weight: starred line in the highlight color, then black, grey, dashed highlight, dashed black.
- Same title, caption, source, margins and Y-axis treatment as the other charts, with light rule lines.
- X labels thin out so they never overlap, always keeping the first and last.
- Data: `value` is the first series, `more` holds series 2–5, `seriesNames` names them. CSV and paste import read every value column and use a header row as line names.

## Bullet and grouped bar chart rules

- Horizontal bars: categories on the left, value axis along the bottom with ticks (longer where numbered). Same title, caption, source, margins and axis type as the other charts.
- Always on white with black bars. The starred row (bullet) or series (grouped) uses the highlight color: blue by default, red or purple.
- Bullet: each row has a main value (solid bar) and a comparison (hatched ticks behind it). Up to 12 rows.
- Grouped: 2 or 3 bars per group, up to 6 groups. Starred series in the highlight color, then hatched black, then solid black.
- Percent axes run 0–100% once the top value passes 50%.
- Category labels shrink before breaking a word, wrap to 2 lines, and are shortened (with a note) only as a last resort. If rows are too close for even one line, the layout check reports an error.

## Bubble matrix rules

- From the R1 example and guidelines p. 146: rows down the left, columns along the top on 45° leader lines, a bubble at each crossing sized by area.
- Uses the full color palette (any light or dark preset). Star one row or one column to highlight it in the highlight color; only one at a time.
- Up to 10 rows and 10 columns (`value` + `more`, `seriesNames` name the columns).
- Values sit inside bubbles that can hold them, and beside smaller ones. "Values on bubbles" turns them off.
- Long column names are shortened so the leaders never take more than about a third of the chart height; tight rows are reported as a layout error.
- 3+ values per row now suggests the bubble matrix, as the guidelines prefer it to grouped bars.

## Fonts in exported SVGs

Text in SVG exports names each face by PostScript name first (`BaselGroteskMono-Regular`, `BaselGrotesk-Regular`, `BaselClassic-Medium`), then the family name for browsers, then a generic family. Illustrator matches fonts by PostScript name; with a family name alone it guessed and silently swapped in another Basel face. If the installed fonts use different PostScript names, change `SVG_FONT_FAMILY` in `lib/draw/common.ts`. Verified in Illustrator: with only the Trial fonts installed, it flags the missing face and substitutes the Trial version.
