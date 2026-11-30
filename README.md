# ’26 — The Tab

<img src="docs/banner.png" alt="’26 — The Tab. Time and value over tokens." width="100%">

A private, in-browser year-end recap of your whole AI stack. Time and value over tokens.

[![CI](https://github.com/christianwagar/the-tab/actions/workflows/ci.yml/badge.svg)](https://github.com/christianwagar/the-tab/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/github/license/christianwagar/the-tab?style=flat&label=license&labelColor=0d1117&color=c2e66b)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-live-d9f0a3?style=flat&labelColor=0d1117)](https://the-tab.christianwagar.workers.dev)
[![privacy: in-browser](https://img.shields.io/badge/privacy-in--browser-22a884?style=flat&labelColor=0d1117)](#privacy)

**[Try it](https://the-tab.christianwagar.workers.dev).** Drop an export, or play the example. The example is labeled example data. Your own tab is built from files you drop on the page.

## See the story

<img src="docs/preview.jpg" alt="The landing page. The headline sits beside three example cards fanned out like a hand." width="100%">

<sub>The landing page. Tap the fanned cards, or See an example, to play the story.</sub>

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

## About

The Tab is a side project by [Christian Wagar](https://github.com/christianwagar). Volume isn't value: a big token count tells you how much you used AI, not what it did for you. The Tab should be simple enough for a teenager to read and deep enough for a CEO to use. It's free, MIT licensed, and runs entirely in your browser.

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

### Export your data

<details>
<summary><strong>ChatGPT</strong></summary>

1. Open ChatGPT settings, then Data controls, then Export data.
2. Confirm, and download the ZIP from the email.
3. Drop the ZIP on the page, or the `conversations.json` inside it.

</details>

<details>
<summary><strong>Claude</strong></summary>

1. Open Claude settings, then Privacy, then Export data.
2. Download the ZIP from the email.
3. Drop the ZIP, or `conversations.json`.

</details>

<details>
<summary><strong>Cursor</strong></summary>

1. Open the Cursor dashboard usage page and export CSV.
2. Drop the CSV on the page.

</details>

<details>
<summary><strong>Claude Code</strong> (optional)</summary>

1. On your computer, session logs live in `~/.claude/projects` as `.jsonl` files.
2. Drop a file, or a ZIP of that folder.

</details>

## Privacy

Parsing stays in the browser. Files are read with the File API on this page. Nothing is uploaded, stored on a server, or sent to an analytics tool. The parsers and the metric math live in `src/core` and do not touch the network.

The live site is a static Cloudflare Worker. It serves the page. It does not have an account or a database.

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

| Script                 | What it does                                       |
| ---------------------- | -------------------------------------------------- |
| `npm run dev`          | Start the Vite dev server.                         |
| `npm test`             | Run the core tests with Vitest.                    |
| `npm run typecheck`    | Type-check with `tsc`.                             |
| `npm run build`        | Type-check, then write the static site to `dist/`. |
| `npm run preview`      | Serve `dist/` locally.                             |
| `npm run format`       | Format the tree with Prettier.                     |
| `npm run format:check` | Check formatting, as CI does.                      |
| `npm run deploy`       | Run `wrangler deploy`.                             |

## Deploy

The site is a Cloudflare Worker named `the-tab`. Static files are served from `dist/`. It is live at [the-tab.christianwagar.workers.dev](https://the-tab.christianwagar.workers.dev).

[`wrangler.jsonc`](wrangler.jsonc) is what Cloudflare Workers Builds reads, so a push to `main` can deploy. From your own machine, build first, then:

```bash
npm run deploy
```

That runs `wrangler deploy`. You need to be logged in to the Cloudflare account that owns the worker.

## Roadmap

- An `npx @26w/tab` command, so the same core can read local agent logs from the terminal. `src/core` stays free of the page so that command can import it.
- A team view for a lead or a CEO: the same four questions across a group, still without a server that stores the chats.

## Project shape

| Path                 | Role                                                                          |
| -------------------- | ----------------------------------------------------------------------------- |
| `src/core`           | Parsers, metrics, assumptions, and the example story. No DOM.                 |
| `src/core/*.test.ts` | Tests, next to the code they cover. Synthetic fixtures only.                  |
| `src/ui`             | The page, the story cards, the hero preview, file drop, and the share image.  |
| `src/styles`         | `tokens.css` (shared colors and base), `landing.css`, and `story.css`.        |
| `public`             | Favicons and the Open Graph image, copied as-is.                              |
| `src/core/fixtures`  | Tiny fake exports used by the tests. No real chats.                           |
| `docs`               | The banner, the landing preview, and the screenshots in this readme.          |
| `.github`            | CI, issue templates, the pull request template, and the social preview image. |

[`src/core/index.ts`](src/core/index.ts) is the public entry.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before you start. The short version: do not invent a price, do not commit a real export, and keep `src/core` free of the DOM.

Be decent to people. [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © Christian Wagar
