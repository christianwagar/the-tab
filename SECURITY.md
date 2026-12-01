# Security and privacy

The Tab is a static page. Parsing happens in the browser. Files are read with the File API on that page. They are not uploaded, stored on a server, or sent to an analytics tool.

The Cloudflare Worker serves those static files. It has one database table, for an opt-in guess: only when someone presses **Add my guess anonymously** does the page send the year, the guess, the real hours and chats rounded to the nearest 10, and which tools. There is no place to put an export, and no id, IP, browser or time is stored.

## What to report

Report it privately if you find any of these:

- The page sends an export, a prompt, a title, a token count, a cost, or a filename to a server.
- A script on the page calls an analytics tool, a pixel, or any host that is not needed to load the page itself (the font host is the one exception today).
- The share image, the URL, or a log line contains the contents of someone's file.
- A dependency or a workflow is leaking a secret.

Hours that feel off are not a privacy bug. Hours are modeled from timestamps. The knobs are in [`src/core/assumptions.ts`](src/core/assumptions.ts), and the page labels a savings range "Modeled, not metered."

## How to report

Use a [private security advisory](https://github.com/christianwagar/the-tab/security/advisories/new), or email [christianwagar@gmail.com](mailto:christianwagar@gmail.com).

Please include:

- The page URL you used (the live site, or a local build).
- What you clicked, and what left the browser. A request URL and the kind of body is enough.
- Your browser, if it matters.

Do not send a real export, a real prompt, or an account id. A synthetic file is enough to reproduce a parser bug, and a parser bug can be a public issue. A leak cannot.

## What happens next

Christian Wagar reads private reports. He will confirm what he can, fix a leak before he describes it in public, and credit you if you want credit.

There is no bug bounty.
