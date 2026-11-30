# Agent notes for The Tab

This is a static Vite site plus a DOM-free core. Christian Wagar owns the repo. Do not merge to `main` unless he asked you to push there. Pull requests are the normal path.

## Layout

- `src/core` parses exports and computes the recap. It must not import `document`, `window`, DOM types, or anything from `src/ui`.
- `src/ui` renders cards, the hero preview, reads dropped files, and draws the share PNG.
- `src/styles` holds the CSS. `tokens.css` has the shared colors and base styles, `landing.css` the landing page, `story.css` the story player. Keep landing class names out of the story cards and the reverse, since the hero renders real cards on the landing page.
- `src/core/assumptions.ts` is the only place for thresholds: session gap, floors, caps, category words, model tiers, re-ask similarity.
- `src/core/index.ts` is the public surface a future `npx @26w/tab` CLI should import.

## Rules that are easy to break

- Never invent a dollar amount. Cost comes from a number in the file or a plan price the person typed. A Cursor cost of `-` is included usage and stays unpriced.
- Hours are modeled from timestamps. Do not describe them as measured time or as time saved. Savings copy uses the words "Modeled, not metered."
- Tokens stay out of the share card. They can appear in Dig deeper when a file actually reported them.
- Tests use the synthetic files in `src/core/fixtures`. Do not add real chat logs.
- One bad file must not throw away the other files. Parsers return issues and keep going.

## Commands

```bash
npm install
npm test
npm run build
npm run format:check
npm run dev
```

Node 22 or newer (see `.nvmrc`). The build output is `dist/`.

## Checks

Before you finish a change, run `npm run format:check`, `npm test`, and `npm run build`. GitHub Actions runs all three on every pull request. `npm run format` writes Prettier's layout.

## Tone of the copy

Plain language. A 15-year-old should be able to follow the page. Dig deeper is where the assumptions are spelled out. The wordmark is `’26 — The Tab`, with a lime ’26.
