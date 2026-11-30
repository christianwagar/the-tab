# ’26 — The Tab

A year-end recap of your whole AI stack. Time and value over tokens.

The Tab answers four questions: how much you used AI, what you got for what you spent, whether you used the right model for the job, and whether you are producing more without getting more value. AI is a tool, not the solution.

The example story is labeled example data. Your own tab is built from export files you drop on the page.

The live app is [the-tab.christianwagar.workers.dev](https://the-tab.christianwagar.workers.dev).

## Privacy

Parsing stays in the browser. Files are read with the File API on this page. Nothing is uploaded, stored on a server, or sent to an analytics tool. The parsers and the metric math live in `src/core` and do not touch the network.

## Export your data

### ChatGPT

1. Open ChatGPT settings, then Data controls, then Export data.
2. Confirm, and download the ZIP from the email.
3. Drop the ZIP on the page, or the `conversations.json` inside it.

The export is a message tree. The Tab starts at `current_node` and walks parent links, so a branch you left behind is not counted. It reads `create_time`, and `metadata.model_slug` when that field is present. The file does not include token totals or what you paid.

### Claude

1. Open Claude settings, then Privacy, then Export data.
2. Download the ZIP from the email.
3. Drop the ZIP, or `conversations.json`.

Each chat has a uuid, a name, `created_at`, and `chat_messages` with a sender and timestamps. There is no model field. The Tab does not guess one.

### Cursor

1. Open the Cursor dashboard usage page and export CSV.
2. Drop the CSV on the page.

Columns look like Date, User, Kind, Model, Max Mode, token columns, and Cost. A cost of `-` means that request was included in the plan. The Tab will not reprice it at a list rate. The CSV has no prompt, so those rows count toward hours, model, and printed cost. They are not scored as finished or simple.

### Claude Code (optional)

Session logs live in `~/.claude/projects` as `.jsonl` files. Drop a file, or a ZIP of that folder. The Tab reads timestamps, the session, the model, and token counts when a line includes usage. Cache reads are not added. Project paths are ignored. Cost is usually absent, and it is not invented.

## Modeled, not metered

Hours are not a stopwatch, and they are not time saved. Messages within 30 minutes count as one session, with a floor and a cap. A savings range, when one is shown, is labeled **Modeled, not metered.** Dollar amounts appear only when a file prints a cost, or when you type a monthly plan price. Included usage is never given a made-up price.

Every threshold lives in one file: [`src/core/assumptions.ts`](src/core/assumptions.ts).

## Run it locally

You need Node 22 or newer.

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

```bash
npm test
npm run build
npm run preview
```

`npm run build` writes a static site to `dist/`.

## Deploy

The site is a Cloudflare Worker named `the-tab`, with the static files served from `dist/`. It is live at [the-tab.christianwagar.workers.dev](https://the-tab.christianwagar.workers.dev).

`wrangler.jsonc` is what Cloudflare Workers Builds reads so a push can deploy. To deploy from your own machine after `npm run build`:

```bash
npm run deploy
```

That runs `wrangler deploy`. You need to be logged in to the Cloudflare account that owns the worker.

## Project shape

| Path | Role |
| --- | --- |
| `src/core` | Parsers, metrics, assumptions, and the example story. No DOM. Safe for a future `npx @26w/tab` CLI. |
| `src/ui` | The story player, the share card, and file drop. This is the only code that touches the page. |
| `src/core/fixtures` | Tiny synthetic exports used by the tests. No real chats. |

`src/core/index.ts` is the public entry. Do not import `document`, `window`, or a DOM type from anything under `src/core`.

## Contributing

Issues and pull requests are welcome. The repo is MIT licensed.

If you change a number the page shows, change the assumption in `src/core/assumptions.ts` and add or update a test under `src/core`. Tests must use synthetic fixtures. Do not commit real exports, tokens, or account data.

Keep cost honest. If a file does not state a dollar amount, the code must not invent one. A Cursor cost of `-` stays included.

Claude Code and Cursor agents: read `AGENTS.md` and `CLAUDE.md` before editing. Run `npm test` and `npm run build` before you open a pull request. GitHub Actions runs both on every pull request.

## License

[MIT](LICENSE) © Christian Wagar
