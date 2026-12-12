# Next Play Baseball: agree page

The page a parent opens from a Next Play email to **agree to the privacy notice** before their player's information is collected, or later to **withdraw and delete everything**. It's how Next Play gets verifiable parental consent ("email plus") under the children's privacy rule (COPPA).

Served by GitHub Pages at https://next-play-baseball.github.io/agree/, and later at `agree.nextplaybaseball.com`.

## How it works

1. Next Play's server emails the parent the full notice, with a link like `…/agree/#agree=<token>`. The next-day email links to `…/#cancel=<token>`.
2. This page reads the token from after the `#`. That part of a link is never sent to any server, GitHub's included. The page then removes it from the address bar.
3. For **agree**, the page loads the notice from Next Play's `consent` server function and shows it. The parent taps **"I'm the parent or legal guardian, and I agree,"** and the page posts the token to the function, which records consent.
4. For **cancel**, the parent taps **"Yes, withdraw and delete everything,"** and the function deletes the player's information and the account.

Opening a link does nothing by itself; only the button does. That way, email security scanners that open links can't agree or cancel by accident.

## What's here

- `index.html`, `style.css`, `app.js`: the page. No frameworks, no analytics, no outside requests except to Next Play's server function. A Content-Security-Policy enforces that.
- `privacy/index.html`: the privacy policy, at `…/agree/privacy/`. **Don't edit it here.** It's built from `docs/legal/privacy-policy.md` in the `next-play` repo by `node scripts/privacy/build-privacy-page.mjs <this repo>/privacy/index.html`. Then open a pull request here with the new file. Only a PO box and business phone ever go on it, never a home address or personal phone, because this repo's history is public.
- `fonts/`: Bebas Neue and Inter, under the SIL Open Font License (`fonts/OFL-*.txt`). They're hosted here, not loaded from a font service, so a parent's visit isn't reported to anyone else.
- `logo-mark.png`, `favicon.png`: Next Play's logo.
- `email-header.png`: the top bar of the consent emails (the Next Play wordmark on black, with the gold line), made from `brand/nextplay-logo-wordmark-white.png` in the app repo. It's one image so the Gmail app can't recolor it in dark mode.
- `app.test.mjs`: tests, run with `node --test` (Node 22 or newer).

**This repo is public on purpose:** it holds no secrets and no family data. The server function's address is public, and every route checks its caller. The server code, the notice text, and the rules are in Next Play's private `next-play` repo (`supabase/functions/consent`, `supabase/functions/_shared/notice.ts`).

## Changes

Branch, open a pull request, and merge by hand, the same as the main repo. GitHub Pages publishes `main` automatically.
