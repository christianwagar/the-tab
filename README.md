# The Tab

<img src="docs/banner.png" alt="’26 — The Tab. Time and value over tokens." width="100%">

A private, in-browser year-end recap of your whole AI stack. Finding value in the volume. Time is the headline.

[![CI](https://github.com/christianwagar/the-tab/actions/workflows/ci.yml/badge.svg)](https://github.com/christianwagar/the-tab/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/github/license/christianwagar/the-tab?style=flat&label=license&labelColor=0d1117&color=c2e66b)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-live-d9f0a3?style=flat&labelColor=0d1117)](https://the-tab.christianwagar.workers.dev)
[![privacy: in-browser](https://img.shields.io/badge/privacy-in--browser-22a884?style=flat&labelColor=0d1117)](#privacy)

**[Try it](https://the-tab.christianwagar.workers.dev).** Drop an export, or play the example. The example is labeled example data. Your own tab is built from files you drop on the page.

## About

The Tab is a side project by [Christian Wagar](https://github.com/christianwagar). Finding value in the volume: a big token count tells you how much you used AI, not what it did for you. The Tab should be simple enough for a teenager to read and deep enough for a CEO to use. It's free, MIT licensed, and runs entirely in your browser.

## See the story

The cards below are the built-in example, not a real year.

<table>
  <tr>
    <td width="74%" valign="top">
      <img src="docs/screenshots/desktop.png" alt="Wide screen. The example hours card sits in a phone frame on a dark page.">
      <br>
      <sub>Wide screen. The story plays in a phone frame.</sub>
    </td>
    <td width="26%" valign="top">
      <img src="docs/screenshots/mobile.png" alt="Phone. The example welcome card fills the screen, with the wordmark and a stack of tools.">
      <br>
      <sub>Phone. The card fills the screen.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/story.gif" alt="Example cards in order: welcome, hours, the year, then the value check. About five seconds each, and the value check stays up longer." width="340">
</p>

<p align="center">
  <sub>Welcome, hours, the year, then the value check. About five seconds on a card. The last one stays up longer.</sub>
</p>

## Why

Anyone paying for AI tools is asking the same four questions.

|     | Question           | In plain words                                  |
| --- | ------------------ | ----------------------------------------------- |
| 01  | Consumption        | How much did I use AI?                          |
| 02  | ROI on tokens      | What did I get for what I spent?                |
| 03  | The right model    | Did I use the right model for the job?          |
| 04  | Output vs. outcome | Am I producing more without getting more value? |

Token maxing is the new vanity metric. A big token number is easy to screenshot and a weak way to judge the work. The Tab leads with time, and with whether a chat finished as something useful. Tokens show up in Dig deeper, and only when a file actually reported them. They stay off the share card.

AI is a tool, not the solution.

## How it works

```mermaid
flowchart TD
  exportFile["Export file"] --> parser["Browser parser"]
  parser --> events["Normalized events"]
  events --> metrics["Metrics"]
  metrics --> cards["Story cards"]
```

You drop a file. The parser in the page reads it and turns it into one kind of event, whichever product it came from. The metrics turn those events into hours, a year of activity, and a read on value. The story plays that as cards.

A file the parser does not recognize is reported and skipped. The other files still count. Nothing in that path sends the file anywhere.

## What each source can tell you

| Source      | What you drop                                            | What it can tell you                                                                                 | What it can't                                                                                              |
| ----------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ChatGPT     | The export ZIP, or `conversations.json`                  | When you talked, the title, the branch you stayed on, and the model when `model_slug` is in the file | Token totals, price, or whether you kept the answer                                                        |
| Claude      | The export ZIP, or `conversations.json`                  | Titles, who sent each message, and timestamps                                                        | Which model, tokens, or cost. Those fields are not in the export. The Tab does not guess a model.          |
| Cursor      | The usage CSV from the dashboard                         | Date, model, token columns, and cost when the cell is a number                                       | The prompt. A cost of `-` is included usage and stays unpriced. Rows are not scored as finished or simple. |
| Claude Code | A `.jsonl` session log, or a ZIP of `~/.claude/projects` | Time, session, model, and tokens when a line includes usage                                          | Cost, usually. It is not invented. Project paths are ignored. Cache reads are not added.                   |

## How to get your data

The page walks through the same steps, one card per source, under Use my own data. Each card has a button that opens the real export or usage page. ChatGPT and Claude do not download on the spot. They email a link, and that can take minutes to hours. ChatGPT sometimes takes a few days. Drop the ZIP they send. You do not have to unzip it.

### ChatGPT

1. Sign in, then open [Settings, then Data controls](https://chatgpt.com/#settings/DataControls).
2. Under Export data, press Export, then Confirm export.
3. Wait for the email or text, download the ZIP, and drop it on the page.

The export is a message tree. The Tab starts at `current_node` and walks parent links, so a branch you left behind is not counted. It reads `create_time`, and `metadata.model_slug` when that field is present. The file does not include token totals or what you paid.

### Claude

1. On a computer, open [Settings, then Privacy](https://claude.ai/settings/data-privacy-controls).
2. Press Export data.
3. Wait for the email, open the link while you are signed in, and drop the ZIP on the page.

Each chat has a uuid, a name, `created_at`, and `chat_messages` with a sender and timestamps. There is no model field. The Tab does not guess one.

### Cursor

1. Open the [Cursor usage page](https://cursor.com/dashboard/usage).
2. Pick the dates you want, then press Export CSV.
3. Drop the CSV on the page, or paste the text into the box under the drop zone.

Columns look like Date, User, Kind, Model, Max Mode, token columns, and Cost. A cost of `-` means that request was included in the plan. The Tab will not reprice it at a list rate. The CSV has no prompt, so those rows count toward hours, model, and printed cost. They are not scored as finished or simple.

### Claude Code

Session logs live in `~/.claude/projects` as `.jsonl` files. If `CLAUDE_CONFIG_DIR` is set, they live under that folder instead. Drop a file, or a ZIP of the projects folder. The same files are what `tab` reads from a terminal. See [where the logs live](https://code.claude.com/docs/en/sessions).

The Tab reads timestamps, the session, the model, and token counts when a line includes usage. Cache reads are not added. Project paths are ignored. Cost is usually absent, and it is not invented.

One drop zone takes all of those files at once. The page names what it found, with a count, before the story plays. A file it does not recognize is skipped. The others still count.

## The `tab` command

`packages/cli` is the `tab` command. The published name is `@26w/tab`. It is not on npm yet. It imports `src/core`, finds Claude Code logs on this machine, prints a short recap, and can open the live page with the year in the address fragment (`#data=`). Browsers do not send that fragment to the server. If the year is too big for a link, it writes a JSON file you can drop on the page.

Cursor usage is not a local log. Pass the CSV you exported. Codex rollout files use a different shape, so this version does not scan `~/.codex`.

```bash
npm run build:cli
node packages/cli/dist/tab.js
node packages/cli/dist/tab.js usage.csv --out tab-import.json
node packages/cli/dist/tab.js --open
```

### Publish it later

Do this when you want `npx @26w/tab` to work for other people. Do not publish it as part of a normal site change.

1. `npm run build:cli` from the repo root. That writes `packages/cli/dist/tab.js`.
2. In `packages/cli/package.json`, remove `"private": true`.
3. Check that `name` is `@26w/tab` and `bin.tab` is `./dist/tab.js`.
4. Log in to the npm account that owns the `@26w` scope.
5. From `packages/cli`, run `npm publish --access public`.

After that, `npx @26w/tab` runs the same command. The site package at the repo root stays private.

## Privacy

Parsing stays in the browser. Files are read with the File API on this page. Nothing is uploaded, stored on a server, or sent to an analytics tool. The parsers and the metric math live in `src/core` and do not touch the network.

The live site is a Cloudflare Worker. It serves the page, plus one opt-in route. If you guess your year before you play, the guess stays on the page. Only if you press **Add my guess anonymously** does the page send `POST /api/guess` with the year, your guess, your real hours and chats rounded to the nearest 10, and which tools. No id, IP, browser or time is stored. The table is in [`migrations/0001_guesses.sql`](migrations/0001_guesses.sql) and the route in [`worker/index.ts`](worker/index.ts).

To read the totals later:

```sh
npx wrangler d1 execute the-tab-guesses --remote --command \
  "SELECT year, COUNT(*) AS n, ROUND(AVG(guess_hours)) AS guess_h, ROUND(AVG(actual_hours)) AS actual_h FROM guesses GROUP BY year"
```

If you find a way a file leaves the browser, report it in private. See [SECURITY.md](SECURITY.md). Do not open a public issue with a real export.

## Modeled, not metered

Hours are not a stopwatch, and they are not time saved. Messages within 30 minutes count as one session, with a floor and a cap, so one message still counts and an all-day thread cannot become a ten-hour day. A savings range, when one is shown, is labeled **Modeled, not metered.**

A dollar amount appears only when a file prints a cost, or when you type a monthly plan price. Included usage is never given a made-up price.

Every threshold lives in [`src/core/assumptions.ts`](src/core/assumptions.ts). Dig deeper, on each card, is where the page spells the same assumptions out.

## Run it locally

Node 22 or newer. [`.nvmrc`](.nvmrc) pins 22.

```bash
npm install
npm run dev
```

Open the URL Vite prints, usually http://localhost:5173.

```bash
npm test
npm run build
npm run preview
```

`npm run build` writes a static site to `dist/`.

## Deploy

The site is a Cloudflare Worker named `the-tab`. Static files are served from `dist/`. It is live at [the-tab.christianwagar.workers.dev](https://the-tab.christianwagar.workers.dev).

[`wrangler.jsonc`](wrangler.jsonc) is what Cloudflare Workers Builds reads, so a push to `main` can deploy. From your own machine, build first, then:

```bash
npm run deploy
```

That runs `wrangler deploy`. You need to be logged in to the Cloudflare account that owns the worker.

## Roadmap

- Publish `packages/cli` as `npx @26w/tab` when the command is ready for other people. The steps are under [Publish it later](#publish-it-later).
- A team view for a lead or a CEO: the same four questions across a group, still without a server that stores the chats.

## Project shape

| Path                 | Role                                                                          |
| -------------------- | ----------------------------------------------------------------------------- |
| `src/core`           | Parsers, metrics, assumptions, and the example story. No DOM.                 |
| `src/core/*.test.ts` | Tests, next to the code they cover. Synthetic fixtures only.                  |
| `src/ui`             | The page, the story cards, file drop, and the share image.                    |
| `src/styles`         | Shared colors, the landing page, and the story.                               |
| `packages/cli`       | The `tab` command. Not published. It imports `src/core`.                      |
| `src/core/fixtures`  | Tiny fake exports used by the tests. No real chats.                           |
| `docs`               | The banner and the screenshots in this readme.                                |
| `.github`            | CI, issue templates, the pull request template, and the social preview image. |

[`src/core/index.ts`](src/core/index.ts) is the public entry.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before you start. The short version: do not invent a price, do not commit a real export, and keep `src/core` free of the DOM.

Be decent to people. [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © Christian Wagar

## Logos

The tool marks on the setup chips, the cards and the share image are the makers' own logos as published in [Simple Icons](https://simpleicons.org) (CC0), drawn unaltered at a small size to name each tool. The logos stay the trademarks of Anysphere (Cursor), Anthropic (Claude, Claude Code), OpenAI (ChatGPT) and Google (Gemini). Their use here does not mean those companies endorse The Tab.
