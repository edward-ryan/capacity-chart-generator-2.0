# Placing charts on a web page: `<capacity-chart>`

For whoever builds Capacity's sites. One script, hosted on the ChartGen site, lets any page draw a Capacity chart from a chart spec. It draws with the same renderer as ChartGen and brings the Capacity fonts with it, so the chart on the page matches the SVG that ChartGen downloads for the same spec.

Test page: `https://<chartgen-site>/embed/` (every chart type, inline specs, a spec set from code, and two specs with problems).

## 1. Add the script once per page

```html
<script src="https://<chartgen-site>/embed/capacity-chart.js"></script>
```

It works as a plain script or with `type="module"`, in the `<head>` or at the end of the `<body>`. It is about 56 KB (21 KB compressed). The fonts load from the `fonts/` folder next to the script, only when a chart is on the page.

## 2. Place a chart

Get the spec from ChartGen (Export step → **Download spec**, or **Copy spec**), or from an AI tool set up with `docs/ai`. Then use one of these:

**From a spec file** (the usual way). Put the `.spec.json` file on your site and point to it:

```html
<capacity-chart spec="/charts/figure-3.spec.json"></capacity-chart>
```

`src` works as well as `spec`. Relative addresses are read from the page's address.

**With the spec written inside the tag** (useful in a CMS that only takes HTML):

```html
<capacity-chart>
  <script type="application/json">
    { "spec": "capacity-chart/v1", "type": "bar", "title": "…", "data": { "rows": [ … ] } }
  </script>
</capacity-chart>
```

**From code:**

```js
const chart = document.querySelector('capacity-chart');
chart.spec = { spec: 'capacity-chart/v1', type: 'line', /* … */ };   // or JSON text
```

Setting `spec` again redraws the chart.

## Fallback image (recommended)

Put the chart's PNG from ChartGen inside the tag:

```html
<capacity-chart spec="/charts/figure-3.spec.json">
  <img src="/charts/figure-3.png" width="1500" height="1500"
       style="display:block;width:100%;height:auto" alt="Short description of the chart">
</capacity-chart>
```

Use the chart's canvas size for `width` and `height`, and keep the `style`: it keeps the picture fitted to the column even if the script never loads. **Copy embed code** in ChartGen's Export step writes all of this for you.

The picture shows until the live chart is drawn, then the chart replaces it. If the script, the spec or the chart fails, the picture stays and no error box is shown to visitors (the reason still goes to the browser console).

## Size

The chart fills the width of the element and keeps the proportions of its canvas (square, vertical or wide, or a custom size from the spec). Control the size from your own CSS:

```css
capacity-chart { max-width: 640px; margin: 0 auto; }
```

Text is drawn at the size it has in ChartGen's export and scales with the chart, so very narrow placements make small text smaller. For a narrow column, make the chart in ChartGen at a smaller canvas size, or use the vertical canvas.

## Accessibility

The chart is labelled for screen readers with the spec's `alt` text. If the spec has none, a description is written from the title, chart type and data ("NEW BRAND REPORT. Donut Chart. Segment A: 75%."). For charts that carry an argument, write `alt` in ChartGen or in the spec to say what the chart shows. If the page also gives the numbers in a table or in the text, that is better still.

## When a spec has a problem

The chart is not drawn. A short message takes its place saying what's wrong, in the same plain language as ChartGen ("Values add up to 115, so they can't be shares of 100%"), and the same message goes to the browser console. This happens when the file can't be loaded, isn't valid JSON, or the data would make a misleading chart. Smaller things that are fixed automatically are only noted in the console as warnings.

## Events and properties

| | |
|---|---|
| `render` event | After drawing. `event.detail`: `{ width, height, alt, warnings }` |
| `error` event | When the chart can't be drawn. `event.detail`: `{ errors: [{ path, message }] }` |
| `.spec` | The spec, read or set |
| `.svg` | The drawn chart as SVG text, for example to offer a download |
| `window.CapacityChart.renderSVG(spec)` | Checks a spec and returns `{ svg, width, height, alt, errors, warnings }` without placing it |

## Hosting notes

- The ChartGen site sends `Access-Control-Allow-Origin: *` for `/embed/*` and `/spec/*` (`public/_headers`, read by Netlify). The fonts need this to load on other sites. If ChartGen moves to another host, carry that header over.
- Spec files are loaded by the browser, so a spec on a *different* site from the page needs the same header there. Specs on the same site as the page need nothing.
- The script defines the font families `Basel Grotesk`, `Basel Grotesk Mono` and `Basel Classic`. If the page already defines faces with those names from a different version of the fonts, text could measure slightly differently. Use the same font files on both if that happens.
- The chart is drawn inside its own shadow root, so the page's CSS doesn't change the chart and the chart's CSS doesn't leak into the page.
- Charts aren't interactive yet (no hover or tooltips). That and resizing text for small screens are planned as later steps.

## Building it

`npm run build` builds ChartGen and then the component (`vite.embed.config.ts`) into `dist/embed/`: `capacity-chart.js`, `fonts/` and the test page. `npm run build:embed` builds only the component. The source is `embed/capacity-chart.ts`; the drawing lives in `lib/renderer`, shared with ChartGen.
