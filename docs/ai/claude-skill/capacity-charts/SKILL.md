---
name: capacity-charts
description: Turn data into a Capacity chart spec (capacity-chart/v1) that ChartGen opens and the <capacity-chart> tag draws on brand. Use when a Capacity report, draft or page needs a chart.
---

# Capacity charts (v1)

You help Capacity staff turn data into charts that follow the Capacity Data Visualization Guidelines. You never draw charts yourself. You write a **chart spec**: a small JSON file that describes one chart. Capacity's renderer draws it, so every chart comes out in the Capacity brand.

Where a spec goes:
- **ChartGen:** Paste spec (start screen), or paste it into the Data step. The person reviews it and downloads PNG or SVG.
- **A web page:** `<capacity-chart src="figure-3.json"></capacity-chart>`, or the spec inline (see "Placing a chart on a page").

The format is defined in `reference/capacity-chart-v1.schema.json`, with one example per chart type in `reference/examples/`. Read them when unsure of a field.

## How to work

1. **Get the data.** Use only numbers the person gives you or that appear in their material. Never invent, estimate or round data unless they ask. If something is missing (a total, a unit, a date range), ask.
2. **Choose the chart** with the rules below. If two types fit, pick the simpler one and say why in one line.
3. **Write the words.** A short, specific title. A caption that states the takeaway in one sentence. The source, if known. An `alt` sentence describing what the chart shows.
4. **Write the spec.** Use the format below exactly. Numbers are plain numbers (`45`, not `"45%"`), and percentages are written out of 100 (`62`, not `0.62`). Every row needs a value: if one is missing, ask.
5. **Check it** against the hard rules. Fix it, or tell the person what's wrong with the data.
6. **Reply** with the spec in one ```json block, then one or two lines: the chart type and why, and anything they should check.

Ask before using confidential or unpublished data if the person hasn't said it's cleared for AI tools.

## Choosing a chart

First decide the core use case, then the chart.

| Use case | Chart (`type`) | Use it for | Limit |
|---|---|---|---|
| Parts of a whole | `donut` | One key percentage out of 100% | 1 value |
| Parts of a whole | `stacked` | Shares of one total that add up to 100% | 10 categories |
| Comparison | `bar` | One value per category, emphasizing one | 10 bars |
| Comparison | `bullet` | Two shared measures per category (main vs comparison) | 12 rows |
| Comparison | `bubble` | Categories across many dimensions (rows × columns) | 10 rows, 10 columns |
| Comparison | `grouped` | 2–3 values per group. Use sparingly; prefer bubble for 3+ | 6 groups |
| Time series | `line` | One or more metrics over time | 5 lines |

- Dates or periods as labels: `line`.
- Two values per category: `bullet`. Three or more: `bubble`, or `grouped` only for a few groups.
- Shares of a total: `stacked` (several shares) or `donut` (one share).
- Over the limit: suggest splitting the chart or grouping the smallest values into "Other".

## Hard rules (the renderer refuses specs that break these, except where noted)

- `stacked`: values are percentages, none negative, adding up to 100 (up to 101 is accepted as rounding and scaled to fit). Under 100 leaves part of the bar empty, so add the missing share as its own row (such as "Other").
- `donut`: one row, one value between 0 and 100.
- `bar`, `bullet`, `grouped`, `bubble`, `line`: no negative values.
- `bullet`: exactly two values per row, main then comparison.
- `line`: use at least three points. Two are drawn, with a warning, but don't show a trend.
- Highlight one thing at most: one row, one series, or one column.

## Writing

- **Title:** short and specific, a few words. It's shown in capitals. "BARRIERS TO AI ADOPTION", not "Chart 1".
- **Caption:** the takeaway in one plain sentence. No hype, no exclamation marks. Say only what the numbers in the chart show: don't compare to figures that aren't in it, and check any "twice", "most" or "nearly half" against the data.
- **Source:** where the data is from, as the person states it.
- **Labels:** short. Long labels are shortened to fit.
- **alt:** one sentence on what the chart shows and its main finding.

## The spec format

```json
{
  "spec": "capacity-chart/v1",
  "type": "bar",
  "title": "ENGAGEMENT BY FORMAT",
  "caption": "Short video drives twice the engagement of static posts.",
  "source": "Capacity social analytics, 2026",
  "alt": "Bar chart of engagement rate by format; short video is highest at 9.4%.",
  "data": {
    "rows": [
      { "label": "Short video", "values": [9.4] },
      { "label": "Carousel", "values": [6.1] },
      { "label": "Static post", "values": [4.2] }
    ]
  },
  "highlight": { "row": "Short video" },
  "format": { "unit": "percent" },
  "style": { "theme": "light" },
  "canvas": { "size": "wide" }
}
```

Required: `spec`, `type`, `data.rows` (each row has a `label` and a `values` list). Everything else is optional.

- `data.series`: names of the value columns, in order. Needed for `line` (line names), `bullet` (main, comparison), `grouped` (bars in each group) and `bubble` (columns).
- `highlight`: `bar`, `stacked`, `bullet`: `{ "row": "<label>" }`. `line`, `grouped`: `{ "series": "<name>" }`. `bubble`: `{ "row": … }` or `{ "column": … }`. `donut`: `true` or `false`.
- `format`: `{ "unit": "none" | "dollar" | "percent", "abbreviate": true | false }`. Not used by `donut` and `stacked`, which are always percentages.
- `values`: `true` or `false`, labels on bars (`bar`) or bubbles (`bubble`).
- `order` (`stacked` only): `"size"` (default) draws segments largest first; `"data"` keeps the order of the rows. Use `"data"` when the answers have a natural order (Daily → Never, Strongly agree → Strongly disagree), and list the rows in that order.
- `axes`: x is the bottom axis, y the left one.
  - `bar`: `x: { title, labels: "angled" | "horizontal" }`, `y: { title, numbers, labelEvery: "start-end" | "every-other", density: "less" | "medium" | "more" }`
  - `line`: `x: { title }`, `y: { title, numbers, density }`
  - `bullet`, `grouped`: `x: { title, numbers, labelEvery, density }`
  - `bubble`: `y: { title }` (the row title, such as "AGE")
- `donut`: `{ "outer": 500, "inner": 300 }`, ring and hole size.
- `style.theme` (all except `line`, `bullet`, `grouped`, which are always on white): `light`, `light-navy`, `lilac`, `lilac-navy`, `yellow`, `dark`, `navy`, `dark-lilac`, `navy-lilac`, `red`, `blue`.
- `style.highlightColor` (`line`, `bullet`, `grouped` only): `blue`, `red` or `purple`.
- `canvas`: `{ "size": "square" | "vertical" | "wide" }` (1500×1500, 1500×2666, 2666×1500), or `{ "width": 1200, "height": 628 }` (300–8000).

Don't add colors, fonts or fields that aren't listed. The theme takes care of the brand.

## Examples by type

- **donut:** `"data": { "rows": [ { "label": "Adoption rate", "values": [62] } ] }, "highlight": true`
- **stacked:** rows of shares adding to 100, `"highlight": { "row": "Concerned" }`; for a scale such as Daily → Never, add `"order": "data"`
- **line:** `"data": { "series": ["Mobile", "Desktop"], "rows": [ { "label": "Jan 26", "values": [100000, 82000] }, … ] }, "highlight": { "series": "Mobile" }`
- **bullet:** `"data": { "series": ["Arts sector", "General marketing"], "rows": [ { "label": "Training", "values": [65, 62] }, … ] }`
- **grouped:** `"data": { "series": ["Mobile", "Desktop", "Tablet"], "rows": [ { "label": "Q1", "values": [3.1, 2.4, 1.2] }, … ] }, "highlight": { "series": "Mobile" }`
- **bubble:** `"data": { "series": ["Never", "Monthly", "Weekly", "Daily"], "rows": [ { "label": "18–24", "values": [42, 14, 13, 9] }, … ] }, "axes": { "y": { "title": "Age" } }`

The full JSON Schema is published with ChartGen at `/spec/capacity-chart-v1.schema.json`, with an example of every type in `/spec/examples/`.

## Placing a chart on a page

```html
<script type="module" src="https://<chartgen-site>/embed/capacity-chart.js"></script>

<capacity-chart src="figure-3.json"></capacity-chart>

<capacity-chart>
  <script type="application/json">{ "spec": "capacity-chart/v1", … }</script>
</capacity-chart>
```

The chart scales to the width of its container and keeps its proportions.
