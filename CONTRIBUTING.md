# Contributing

Issues and pull requests are welcome. The repo is [MIT](LICENSE) licensed. Be decent to people: see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

Christian Wagar owns the repo. Pull requests are the normal path. Do not push to `main` unless he asked you to.

## Set up

You need Node 22 or newer. [`.nvmrc`](.nvmrc) pins 22.

```bash
npm install
npm test
npm run build
npm run dev
```

`npm run dev` prints a local URL, usually http://localhost:5173. `npm run build` writes the site to `dist/`.

Format before you open a pull request:

```bash
npm run format
npm run format:check
```

GitHub Actions runs the format check, the tests, and the build on every pull request.

## Where things live

| Path                      | What to edit                                                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core`                | Parsers, metrics, the example story. This folder has no DOM. Do not import `document`, `window`, a DOM type, or anything from `src/ui`.       |
| `src/core/assumptions.ts` | Every modeled threshold: session gap, floors, caps, category words, model tiers, re-ask similarity. Change a number here, then update a test. |
| `src/core/index.ts`       | The public surface a future `npx @26w/tab` command should import.                                                                             |
| `src/ui`                  | The page, the story cards, and the share image. This is the only code that touches the page.                                                  |
| `src/core/*.test.ts`      | Tests. They sit next to the code they cover.                                                                                                  |
| `src/core/fixtures`       | Tiny synthetic exports. Tests must use these.                                                                                                 |

One bad file must not throw away the others. Parsers return issues and keep going.

## Rules that are easy to break

- Do not invent a dollar amount. Cost comes from a number in the file, or from a plan price the person typed. A Cursor cost of `-` is included usage and stays unpriced.
- Hours are modeled from timestamps. Do not describe them as measured time, or as time saved. Savings copy uses the words "Modeled, not metered."
- Tokens stay off the share card. They can appear in Dig deeper when a file actually reported them.
- Do not commit real chat logs, tokens, prompts, or account data. If you need a new case, add a synthetic fixture.
- The wordmark is `’26 — The Tab`, with a lime ’26. The apostrophe is a typographic one (`’`).

## Pull requests

Use the pull request template. Say what changed, and which assumption you touched if you changed a number.

A privacy bug, or any report that an export left the browser, does not belong in a public issue. See [SECURITY.md](SECURITY.md).

## Agents

If you are Claude Code or another coding agent, read [AGENTS.md](AGENTS.md) and [CLAUDE.md](CLAUDE.md) before you edit.
