# Claude Code notes for The Tab

Follow `AGENTS.md`. The short version:

- Edit metrics and parsers in `src/core`. That folder has no DOM and must stay that way so a CLI can import it later.
- Edit the page, the story cards, and the share PNG in `src/ui`. Styles live in `src/styles`.
- Change modeled numbers only in `src/core/assumptions.ts`, then update the tests.
- Do not invent prices. A `-` in a Cursor CSV is included usage.
- Label any savings figure "Modeled, not metered." Hours are modeled from message gaps, not a timer.
- Use the synthetic fixtures. Do not commit real exports.
- Run `npm run format:check`, `npm test`, and `npm run build` before you hand work back. All three must pass. Output of the build is `dist/`.
