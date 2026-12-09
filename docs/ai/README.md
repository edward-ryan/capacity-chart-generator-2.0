# AI instructions for Capacity charts

These teach an AI tool to write **chart specs** (`capacity-chart/v1`) that follow the Capacity Data Visualization Guidelines. The AI writes the spec, and Capacity's renderer draws it, so charts stay on brand.

Both versions share the same rules. If you change one, change the other.

| Tool | File | Setup |
|---|---|---|
| Claude | `claude-skill/capacity-charts/SKILL.md` | Zip the `capacity-charts` folder and upload it as a skill in Claude (Settings → Capabilities → Skills), or add it to a shared Claude Project. |
| ChatGPT | `chatgpt/instructions.md` | Create a custom GPT. Paste the file into Instructions, and upload `public/spec/capacity-chart-v1.schema.json` and `public/spec/examples/*.json` as Knowledge. |

## Using it

1. Give the AI your data (a table, a spreadsheet or text) and say what the chart is for.
2. It replies with a spec in a ```json block, plus the chart type and why.
3. In ChartGen, choose **Paste spec** on the start screen, or paste it into the Data step's **Paste** box. ChartGen checks it and opens the chart. Anything adjusted is listed at the top of the editor.
4. Review, adjust and download as usual.

Going the other way, ChartGen's Export step has **Copy for AI**: a summary and data table plus the spec, ready to paste into a chat to revise the chart or write about it.

## Data

Before staff paste data into an AI tool, Capacity should confirm which data is allowed, especially anything confidential or unpublished. The instructions tell the AI to ask before using data that hasn't been cleared, and never to invent numbers.

## Testing

`npm run test:specs` in the repo runs the example specs and the AI-written test specs in `docs/ai/tests/` through ChartGen's validator, and checks them against the JSON Schema.
