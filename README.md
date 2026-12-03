# d2-knowledge

This repo contains the website for the **Owl Sector** project. It uses next.js and custom parsers to generate a static site from the [compendium sheet](https://docs.google.com/spreadsheets/d/1WaxvbLx7UoSZaBqdFr1u32F2uWVLo-CJunJB4nlGUE4/edit) and [clarity](https://www.d2clarity.com/).

## Weekly data refresh

The `Refresh data` GitHub Action runs every Tuesday at 18:00 UTC (and on demand from the Actions tab). It runs `bun run data:compile`, builds the site to make sure the new data is valid, and pushes the updated `data/` snapshots to `main`, which makes Cloudflare rebuild and deploy. It needs these repository secrets:

- `GOOGLE_SHEETS_API_KEY`: Google Sheets API key for the Compendium and Aegis sheets.
- `BUNGIE_API_KEY`: Bungie API key for the manifest.
- `CLOUDFLARE_DEPLOY_HOOK_URL` (optional): a Cloudflare build hook, used to still rebuild the site in weeks where the data did not change.

## Build Inspector

`/build` reads a DIM build link in the browser: DIM's API serves a shared loadout to any origin, so the static site needs no server for it. `bun run assets:dim-index` (part of `assets:prepare`) derives the hash lookup it uses from `data/bungie-manifest.json`. Weapon names, exotic armor and armor set membership come from the manifest snapshot's `Gear` table, so they only appear after `bun run data:bungie:snapshot` has run.

`/build.md?b=<link>` returns the same build as Markdown. It is a Cloudflare Pages Function in `functions/build.md.ts`, the one piece of server code on the site, so it does not exist under `next dev`. To try it locally, run `bun run build` and then `bunx wrangler pages dev out`.

## Glossary as Markdown

`/glossary.md` returns glossary entries as Markdown, from `functions/glossary.md.ts`, and shares the `build.md` caveats above: it only exists under `bun run build` and `bunx wrangler pages dev out`. It takes the page's own `q` and `g` parameters. The whole glossary renders to about 1.4 MB, so an answer is always one page of the matches: 25 entries by default, 50 at most (`limit`, `offset`), with a link to the next page at the end. With no `q` and no `g` it lists the groups to ask about instead. `q` is a case-insensitive match on every word rather than the page's Fuse search, which costs about 100 ms of CPU per search, too much for a Pages Function.
