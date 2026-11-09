# nyf-brand

New York Focus's shared brand files, served at `https://nysfocus.com/brand/` by the Cloudflare Worker `nyf-brand`
(phase 2 of the nysfocus.com Edge Blueprint). One copy for every interactive, instead of a copy in each repo.

## What it serves

| Address | What it is | Kept |
|---|---|---|
| `/brand/v<N>/brand.css` | Colors, type, spacing and the shared classes (`.nyf-section-bar`, `.nyf-shelf` with its menus, `.nyf-tip`…) | a year |
| `/brand/v<N>/brand.js` | Tooltips kept on the screen; the section shelf's menus | a year |
| `/brand/v<N>/head.html` | The shared `<head>` tags (icons, social), which a project's build copies into each page | a year |
| `/brand/current.json` | `{"version": N}`: the newest brand version | 5 minutes |
| `/brand/site/v<N>/header.html`, `footer.html` | The nysfocus.com header (short version) and footer, each one element marked `data-nyf-site="N"` | a year |
| `/brand/site/v<N>/site.css` | Their styles, scoped to `.nyf-header` and `.nyf-footer` | a year |
| `/brand/site/current.json` | `{"version": N}`: the header and footer every interactive shows | 5 minutes |
| `/brand/site/preview.html` | A page showing a site version (`?v=N`), to check it before it goes out | 5 minutes |

A released version (`v1`, `v2`…) never changes: `npm test` fails if one is edited or removed, since browsers keep it for a
year. An address with nothing there is a 404 that isn't cached (`worker/index.js`, the only code, which runs only then).
Everything is `noindex` and readable from any site (CORS), so `workers.dev` and `pages.dev` previews can use it.

## Two kinds of version
- **Brand (`/brand/v<N>/`)**: a project pins its version in its `brand.json`, and its build links that version's
  `brand.css` and `brand.js`. It takes a new version by changing that number, in a PR whose preview shows it first. A
  project's `npm test` warns when it's behind `current.json`, and `check:launch` fails.
- **Site (`/brand/site/v<N>/`)**: the nysfocus.com header and footer. Each page carries the version its project pins,
  built in, as the fallback. The `nyf-interactives` router, for projects whose entry turns it on, swaps in the version
  `site/current.json` names as it serves the page (HTMLRewriter, through its service binding to this Worker). So
  moving `site/current.json` changes the header and footer on every interactive within minutes, with no rebuild, and
  moving it back undoes it.

## Changing something
Edit `src/`, never `public/brand/v*/`. Then:
- **Brand files** (`src/brand/`): `npm run release -- brand` writes the next version from `src/brand/`; `npm test`; PR.
  Once it's merged and deployed, projects take it by changing `brand.json`. To mark it the newest, a PR running
  `npm run release -- current brand <N>`.
- **A header or footer change** (the daily check opens an issue when nysfocus.com's differ from `src/site/`):
  1. `npm run sync` (updates `src/site/` from nysfocus.com), `npm run release -- site`, `npm test`; PR.
  2. Once deployed, check it at `https://nysfocus.com/brand/site/preview.html?v=<N>`: the menu, Donate and Sign Up,
     the footer, at phone and desktop widths (the fonts load only on nysfocus.com).
  3. A second PR: `npm run release -- current site <N>`. Within 5 minutes, every interactive the router rewrites shows it.
  4. To undo: a PR moving `current` back (`npm run release -- current site <N-1>`).

`npm test` fails if `src/` differs from the newest version (a change not yet released), if a version is missing or
edited, or if anything else is in `public/brand/`.

## Cloudflare Worker settings (Kyle)
Workers & Pages › Create › Worker › Import a repository, choosing `New-York-Focus/nyf-brand`:

| Setting | Value |
|---|---|
| Worker name | `nyf-brand` |
| Production branch | `main` |
| Build command | `npm test` |
| Deploy command | `npx wrangler deploy` |
| Preview builds | on (a branch's files at `<branch>-nyf-brand.new-york-focus.workers.dev/brand/…`) |

The rest is in `wrangler.jsonc`, which every deploy applies. Its route is `nysfocus.com/brand/*`, so the build's API token
needs **Zone › Workers Routes › Edit** on nysfocus.com, as `nyf-interactives`'s does. No secrets, vars or other bindings.
Deploy this Worker before the router's binding to it (a binding to a Worker that doesn't exist fails the router's deploy).

## Tests
`npm test` (Node's own test runner; nothing to install). GitHub runs it on every PR and push to `main`, comparing
released versions with the branch the PR goes into; Workers Builds runs it before each deploy.
