<div align="center">

# ’26 — The Tab

**A year-end recap of your whole AI stack. Time and value over tokens.**

[Live site](https://the-tab.christianwagar.workers.dev) · [Export your data](#export-your-data) · [Run it locally](#run-it-locally)

[![CI](https://github.com/christianwagar/the-tab/actions/workflows/ci.yml/badge.svg)](https://github.com/christianwagar/the-tab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-c2e66b.svg)](LICENSE)
![Node 22+](https://img.shields.io/badge/node-%3E%3D22-8b949e.svg)

<img src="docs/preview.jpg" alt="The Tab landing page, with example story cards fanned beside the headline" width="100%" />

</div>

## What it is

Token maxing is the new vanity metric. The Tab is a free, private recap of how you used AI across every tool you pay for. AI is a tool, not the solution, so time is the headline and tokens show up only if you dig deeper.

It answers four questions:

| | Question | |
| --- | --- | --- |
| **01** | **Consumption** | How much did I use AI? |
| **02** | **ROI** | What did I get for what I spent? |
| **03** | **The right model** | Did I use the right model for the job? |
| **04** | **Output vs. outcome** | Am I producing more without getting more value? |

The example story is labeled example data. Your own tab is built from export files you drop on the page.

<img src="docs/cards.png" alt="Four story cards: hours with AI, AI personality, the value check, and the share card" width="100%" />

## Privacy

Parsing stays in the browser. Files are read with the File API on this page. Nothing is uploaded, stored on a server, or sent to an analytics tool. The parsers and the metric math live in `src/core` and do not touch the network.

## Export your data

<details>
<summary><strong>ChatGPT</strong></summary>

1. Open ChatGPT settings, then Data controls, then Export data.
2. Confirm, and download the ZIP from the email.
3. Drop the ZIP on the page, or the `conversations.json` inside it.

The export is a message tree. The Tab starts at `current_node` and walks parent links, so a branch you left behind is not counted. It reads `create_time`, and `metadata.model_slug` when that field is present. The file does not include token totals or what you paid.

</details>

<details>
<summary><strong>Claude</strong></summary>

1. Open Claude settings, then Privacy, then Export data.
2. Download the ZIP from the email.
3. Drop the ZIP, or `conversations.json`.

Each chat has a uuid, a name, `created_at`, and `chat_messages` with a sender and timestamps. There is no model field. The Tab does not guess one.

</details>

<details>
<summary><strong>Cursor</strong></summary>

1. Open the Cursor dashboard usage page and export CSV.
2. Drop the CSV on the page.

Columns look like Date, User, Kind, Model, Max Mode, token columns, and Cost. A cost of `-` means that request was included in the plan. The Tab will not reprice it at a list rate. The CSV has no prompt, so those rows count toward hours, model, and printed cost. They are not scored as finished or simple.

</details>

<details>
<summary><strong>Claude Code</strong> (optional)</summary>

Session logs live in `~/.claude/projects` as `.jsonl` files. Drop a file, or a ZIP of that folder. The Tab reads timestamps, the session, the model, and token counts when a line includes usage. Cache reads are not added. Project paths are ignored. Cost is usually absent, and it is not invented.

</details>

## Modeled, not metered

Hours are not a stopwatch, and they are not time saved. Messages within 30 minutes count as one session, with a floor and a cap. A savings range, when one is shown, is labeled **Modeled, not metered.** Dollar amounts appear only when a file prints a cost, or when you type a monthly plan price. Included usage is never given a made-up price.

Every threshold lives in one file: [`src/core/assumptions.ts`](src/core/assumptions.ts).

## Run it locally

You need Node 22 or newer.

```bash
npm install
npm run dev        # open the URL Vite prints, usually http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server. |
| `npm test` | Run the core tests with Vitest. |
| `npm run typecheck` | Type-check with `tsc`. |
| `npm run build` | Type-check, then write the static site to `dist/`. |
| `npm run preview` | Serve `dist/` locally. |
| `npm run deploy` | Run `wrangler deploy`. |

## Deploy

The site is a Cloudflare Worker named `the-tab`, with the static files served from `dist/`. It is live at [the-tab.christianwagar.workers.dev](https://the-tab.christianwagar.workers.dev).

`wrangler.jsonc` is what Cloudflare Workers Builds reads so a push can deploy. To deploy from your own machine after `npm run build`:

```bash
npm run deploy
```

You need to be logged in to the Cloudflare account that owns the worker.

## Project layout

```text
the-tab/
├── index.html            Landing page markup
├── public/               Static files copied as-is (favicon)
├── docs/                 README images
└── src/
    ├── main.ts           Entry: loads styles and boots the page
    ├── core/             Parsers, metrics, assumptions, example story. No DOM.
    │   ├── parse/        One parser per export format
    │   ├── metrics/      Sessions, activity, conversations, the report
    │   ├── fixtures/     Tiny synthetic exports for tests. No real chats.
    │   └── assumptions.ts Every modeled threshold
    ├── ui/               Story player, cards, hero preview, share PNG, file drop
    └── styles/
        ├── tokens.css    Colors, type, and base styles shared by both views
        ├── landing.css   The landing page
        └── story.css     The story player and its cards
```

`src/core/index.ts` is the public entry, safe for a future `npx @26w/tab` CLI. Do not import `document`, `window`, or a DOM type from anything under `src/core`.

## Contributing

Issues and pull requests are welcome.

- If you change a number the page shows, change the assumption in `src/core/assumptions.ts` and add or update a test under `src/core`.
- Tests use synthetic fixtures. Do not commit real exports, tokens, or account data.
- Keep cost honest. If a file does not state a dollar amount, the code must not invent one. A Cursor cost of `-` stays included.
- Run `npm test` and `npm run build` before you open a pull request. GitHub Actions runs both on every pull request.

Claude Code and Cursor agents: read [`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md) before editing.

## License

[MIT](LICENSE) © Christian Wagar
