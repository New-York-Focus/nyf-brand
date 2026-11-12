# nyf-brand

This repo is the Cloudflare Worker `nyf-brand`, which serves New York Focus's shared brand files at
`https://nysfocus.com/brand/`: `brand.css`, `brand.js` and the shared head tags (`/brand/v<N>/`), and the nysfocus.com
header and footer (`/brand/site/v<N>/`), which the `nyf-interactives` router swaps into interactives' pages as it serves
them. `README.md` has the details; this file is the short version for AI coding agents (Codex and others read it
directly; Claude Code reads it through `CLAUDE.md`).

## Rules
- Be concise; test claims before asserting them.
- Run `npm test` before every commit. It must pass; never weaken `test/` to make it pass.
- Edit `src/`, never `public/brand/v*/` or `public/brand/site/v*/`: a released version never changes, and is never
  removed (pages and browsers keep it for a year). A change is a new version: `npm run release -- brand` or
  `npm run release -- site`.
- Moving `public/brand/site/current.json` changes the header and footer on every interactive the router rewrites, within
  5 minutes: always its own PR, after the version is deployed and checked at `/brand/site/preview.html?v=<N>`.
- `header.html` and `footer.html` are each one element, `<div class="nyf-header|nyf-footer" data-nyf-site="N">`: the
  router replaces a page's by that marker. Keep it (`npm test` checks).
- Everything here is public and static: no secrets, no vars, no bindings, no code but the uncached 404
  (`worker/index.js`). Don't add a route beyond `nysfocus.com/brand/*`.
- The header and footer are the website's, as-is (`npm run sync`); fix them on nysfocus.com, not here (the accessibility
  patches in `scripts/sync.mjs` are the exception, until the site fixes them).
- Brand decisions for every interactive live in `nyf-interactive-template`'s AGENTS.md › Decisions; follow them here.
- Don't change `nyf-interactives` or any project from here: those are PRs in their own repos.

## Working together
The same as every New York Focus interactive (`nyf-interactive-template` › AGENTS.md › Working together): start up to date
(`git checkout main && git pull`, then `git log --oneline -15` and Decisions below); work on your own branch and open a
PR whose description says what changed, why, and how it was tested; a person merges once checks pass (no AI tool merges
on its own); log lasting decisions below in the same PR, replacing a decision's line rather than undoing it silently.
A merge to `main` deploys: check `https://nysfocus.com/brand/…` afterwards.

## Decisions
- 2026-11-09 · Brand files are served once, from `nysfocus.com/brand/`, by this Worker, versioned in the address with
  plain numbers (`/brand/v1/`), replacing a copy in every repo (phase 2 of the nysfocus.com Edge Blueprint). A released
  version never changes; a project pins its version in `brand.json`, so a change is tested in its preview first. Kyle
- 2026-11-09 · The nysfocus.com header and footer are their own versions (`/brand/site/v1/`), swapped into pages by the
  `nyf-interactives` router as it serves them (the version `site/current.json` names, for projects whose entry turns it
  on), with each page's built-in copy as the fallback, so a header change needs no project rebuilt. Kyle
- 2026-11-09 · Their styles are a file of their own (`site.css`), linked, not copied into every page (about 24 KB less
  HTML a page). Claude, with Kyle's plan
- 2026-11-09 · The section shelf's menus (`.nyf-shelf-btn`, `.nyf-shelf-panel` and their script) are shared, from the
  2026 election results; each project keeps its own list of links. Kyle
- 2026-11-09 · The daily check against nysfocus.com opens an issue, as the template's did; a person syncs, releases,
  checks the preview and moves `current.json`, in two PRs. Claude, with Kyle's plan
- 2026-11-12 · The header and footer check names itself to nysfocus.com (user agent `nyf-brand-sync`): the site's Super Bot
  Fight Mode, on since 2026-11-10, blocks Node's default client, and its firewall lets `nyf-` through for New York Focus's
  own tools (as the template's builds, `nyf-build`). Its daily runs had failed on an HTTP 403, not a changed header. Claude, with Kyle
