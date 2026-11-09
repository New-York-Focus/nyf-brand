// What every PR and every Workers Builds build checks (npm test).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { TRACKS, versions, current, filesOf, onDisk } from "../scripts/release.mjs";
import { PARTS } from "../scripts/sync.mjs";

const read = (p) => readFileSync(p, "utf8");

for (const track of Object.keys(TRACKS)) {
  test(`${track}: current.json names a released version`, () => {
    const have = versions(track);
    assert.ok(have.length, `no ${track} version released`);
    assert.deepEqual(have, have.map((_, i) => i + 1), `${track} versions must run 1, 2, 3… with none missing`);
    assert.ok(have.includes(current(track)), `${track}/current.json names v${current(track)}, which isn't released`);
  });

  test(`${track}: the newest version is what src/ builds (release changes: npm run release -- ${track})`, () => {
    const last = versions(track).at(-1);
    assert.deepEqual(onDisk(track, last), filesOf(track, last),
      `src/ differs from v${last}: run npm run release -- ${track} (a released version is never edited)`);
  });

  test(`${track}: each version holds exactly its files`, () => {
    for (const n of versions(track)) {
      assert.deepEqual(readdirSync(`${TRACKS[track]}/v${n}`).sort(), Object.keys(filesOf(track, n)).sort(), `${track} v${n}`);
    }
  });
}

test("nothing else in public/brand/", () => {
  const stray = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) { if (!/^(site|v[1-9]\d*)$/.test(e.name)) stray.push(p); else walk(p); }
      else if (!/\/v[1-9]\d*\/[^/]+$/.test(p) && !/^public\/brand\/((site\/)?current\.json|site\/preview\.html)$/.test(p)) stray.push(p);
    }
  };
  walk("public/brand");
  assert.deepEqual(stray, []);
});

// The router (nyf-interactives) replaces a page's header and footer with these files, whole, by these markers.
test("site: header.html and footer.html are one marked element each", () => {
  for (const n of versions("site")) {
    for (const part of ["header", "footer"]) {
      const html = read(`${TRACKS.site}/v${n}/${part}.html`);
      assert.ok(html.startsWith(`<div class="nyf-${part}" data-nyf-site="${n}">\n`), `v${n} ${part}.html must start with its marked <div>`);
      assert.ok(html.endsWith("</div>\n"), `v${n} ${part}.html must end with </div>`);
      assert.equal(html.match(/data-nyf-site=/g).length, 1, `v${n} ${part}.html: one marker`);
      // (an SVG's own <style>, as in the site's logo, stays with its SVG)
      assert.ok(!/<style\b/i.test(html.replace(/<svg\b[\s\S]*?<\/svg>/gi, "")), `v${n} ${part}.html: styles go in site.css`);
      assert.ok(!/\b(?:href|src|action)="\/(?!\/)/.test(html), `v${n} ${part}.html: links must be absolute (https://nysfocus.com/…)`);
    }
  }
});

// An unclosed block hides every rule after it: an unclosed `@media (max-width:999px){` once left the 2026 election
// results' home page unstyled (2026-11-03). That project checked its own brand.css; since brand.css comes from here,
// the check is here, for the CSS in src/ and every released CSS file.
test("CSS closes every block", () => {
  const files = [
    "src/brand/brand.css",
    "src/site/header.css",
    "src/site/footer.css",
    ...versions("brand").map((n) => `${TRACKS.brand}/v${n}/brand.css`),
    ...versions("site").map((n) => `${TRACKS.site}/v${n}/site.css`),
  ];
  for (const f of files) {
    const css = read(f).replace(/\/\*[\s\S]*?\*\//g, "");
    let depth = 0;
    for (const ch of css) {
      if (ch === "{") depth++;
      else if (ch === "}") assert.ok(--depth >= 0, `${f}: a } with no block open`);
    }
    assert.equal(depth, 0, `${f}: ${depth} block(s) left open`);
  }
});

test("sync writes where releases read", () => {
  for (const p of Object.values(PARTS)) for (const f of [p.html, p.css, p.js].filter(Boolean)) assert.ok(existsSync(f), f);
});

// A released version is never edited or removed: pages and browsers keep it for a year. Checked against the branch a PR
// goes into (or origin/main); skipped where there's no history to compare with (Workers Builds' shallow clone).
test("released versions never change", (t) => {
  const base = process.env.BASE_REF || "origin/main";
  let files;
  try {
    execFileSync("git", ["rev-parse", "--verify", "--quiet", base], { stdio: "ignore" });
    files = execFileSync("git", ["ls-tree", "-r", "--name-only", base, "public/brand"], { encoding: "utf8" })
      .split("\n").filter((f) => /\/v[1-9]\d*\//.test(f));
  } catch {
    t.skip(`no ${base} to compare with`);
    return;
  }
  for (const f of files) {
    assert.ok(existsSync(f), `${f} was released and must stay`);
    assert.equal(read(f), execFileSync("git", ["show", `${base}:${f}`], { encoding: "utf8" }), `${f} was released and can't change`);
  }
});

test("Worker settings: static files at their exact names, on nysfocus.com/brand/*", () => {
  const w = JSON.parse(read("wrangler.jsonc").replace(/^\s*\/\/.*$/gm, ""));
  assert.equal(w.name, "nyf-brand");
  assert.equal(w.main, "worker/index.js", "the uncached 404");
  assert.ok(!w.assets.run_worker_first, "files are served without running code");
  assert.equal(w.assets.directory, "public");
  assert.equal(w.assets.html_handling, "none", "header.html must be served as header.html, not redirected");
  assert.equal(w.assets.not_found_handling, "none");
  assert.deepEqual(w.routes, [{ pattern: "nysfocus.com/brand/*", zone_name: "nysfocus.com" }]);
});

test("_headers: versions cached a year, current.json 5 minutes, noindex, CORS", () => {
  const h = read("public/_headers");
  assert.match(h, /^\/\*\n(?: {2}.+\n)*? {2}Cache-Control: public, max-age=31536000, immutable$/m);
  for (const f of ["/brand/current.json", "/brand/site/current.json", "/brand/site/preview.html"]) {
    assert.ok(h.includes(`${f}\n  ! Cache-Control\n  Cache-Control: public, max-age=300\n`), f);
  }
  assert.match(h, /X-Robots-Tag: noindex/);
  assert.match(h, /Access-Control-Allow-Origin: \*/);
});

test("a miss is a 404 nobody caches", async () => {
  const { default: worker } = await import("../worker/index.js");
  const res = worker.fetch(new Request("https://nysfocus.com/brand/v99/brand.css"));
  assert.equal(res.status, 404);
  assert.equal(res.headers.get("cache-control"), "no-store");
});
