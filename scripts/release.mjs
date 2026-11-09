// Releases: every change to what nyf-brand serves is a new numbered folder, never an edit to one already out.
//   node scripts/release.mjs brand        src/brand/ → public/brand/v<N+1>/ (brand.css, brand.js, head.html)
//   node scripts/release.mjs site         src/site/  → public/brand/site/v<N+1>/ (header.html, footer.html, site.css)
//   node scripts/release.mjs current brand <N>   point public/brand/current.json at v<N>
//   node scripts/release.mjs current site <N>    point public/brand/site/current.json at v<N> (the router follows it)
// Two kinds of release (README):
// - brand: a project pins its version in brand.json and takes a new one by changing that number, in a PR whose
//   preview shows it first. current.json only says which is newest (npm test in a project warns when it's behind).
// - site: the nysfocus.com header and footer. Every page carries a copy of the version its project pins (built in, the
//   fallback); the nyf-interactives router swaps in the version current.json names as it serves the page, so moving
//   current.json changes every interactive within minutes, and moving it back undoes it.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PARTS } from "./sync.mjs";

export const ROOT = "public/brand";
export const TRACKS = { brand: ROOT, site: `${ROOT}/site` };
const read = (p) => readFileSync(p, "utf8");

// The files of brand version n: src/brand/ as it is.
export function brandFiles() {
  return Object.fromEntries(["brand.css", "brand.js", "head.html"].map((f) => [f, read(`src/brand/${f}`)]));
}

// The files of site version n. header.html and footer.html are each one element, marked with the version: the router
// replaces a page's <div class="nyf-header" data-nyf-site="…"> with this file's, whole, when the numbers differ. Their
// styles are in site.css (the page links it, marked the same way), so the HTML in every page is smaller.
export function siteFiles(n) {
  const h = PARTS.header, f = PARTS.footer;
  return {
    "header.html": `<div class="nyf-header" data-nyf-site="${n}">\n${read(h.html).trim()}\n<script>${read(h.js).trim()}</script>\n</div>\n`,
    "footer.html": `<div class="nyf-footer" data-nyf-site="${n}">\n${read(f.html).trim()}\n</div>\n`,
    "site.css": `/* The nysfocus.com header and footer, site version ${n} (nyf-brand). Don't edit: npm run sync, then a release. */\n`
      + read(h.css).trim() + h.extra + "\n" + read(f.css).trim() + "\n",
  };
}
export const filesOf = (track, n) => (track === "site" ? siteFiles(n) : brandFiles());

// Released versions of a track, in order: [1, 2, …].
export function versions(track) {
  const dir = TRACKS[track];
  if (!existsSync(dir)) return [];
  return readdirSync(dir).map((d) => (/^v([1-9]\d*)$/.exec(d) || [])[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
}
export const current = (track) => JSON.parse(read(`${TRACKS[track]}/current.json`)).version;
export const onDisk = (track, n) => Object.fromEntries(Object.keys(filesOf(track, n)).map((f) => [f, read(`${TRACKS[track]}/v${n}/${f}`)]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {   // run as a command, not imported
  const [cmd, track, num] = process.argv.slice(2);
  if ((cmd === "brand" || cmd === "site") && !track) {
    const have = versions(cmd), last = have.at(-1) || 0, next = last + 1;
    if (last && same(onDisk(cmd, last), filesOf(cmd, last))) {
      console.log(`${cmd}: src/ is the same as v${last}; nothing to release`);
      process.exit(0);
    }
    const dir = `${TRACKS[cmd]}/v${next}`;
    mkdirSync(dir, { recursive: true });
    for (const [f, text] of Object.entries(filesOf(cmd, next))) writeFileSync(`${dir}/${f}`, text);
    if (!existsSync(`${TRACKS[cmd]}/current.json`)) writeFileSync(`${TRACKS[cmd]}/current.json`, JSON.stringify({ version: next }) + "\n");
    console.log(`${cmd}: released v${next} in ${dir}/ (current.json still names v${current(cmd)}; move it in its own PR)`);
  } else if (cmd === "current" && TRACKS[track] && /^[1-9]\d*$/.test(num || "")) {
    if (!versions(track).includes(Number(num))) { console.error(`${track}: there's no v${num}`); process.exit(1); }
    writeFileSync(`${TRACKS[track]}/current.json`, JSON.stringify({ version: Number(num) }) + "\n");
    console.log(`${track}: current.json names v${num}`);
  } else {
    console.error("usage: node scripts/release.mjs brand | site | current brand <N> | current site <N>");
    process.exit(2);
  }
}
