// The nysfocus.com header and footer, kept the same as the website's (moved here from nyf-interactive-template's
// scripts/footer.mjs, 2026-11-09):
//   node scripts/sync.mjs sync    fetch nysfocus.com and update src/site/header.* and src/site/footer.* (npm run sync)
//   node scripts/sync.mjs check   exit 1 if the website's header or footer differs from src/site/ (the daily Action)
// A change here reaches readers only as a new release (npm run release site) and a move of current.json (README).
// The markup is the website's <header> and <footer> as-is, with links made absolute. Their styles are the website's own
// CSS rules that apply to them, scoped to .nyf-header and .nyf-footer, after a reset, so they and the interactive can't
// restyle each other. Interactives use the header's short version (the bar the site shows once you scroll): the logo,
// the menu, Donate and Sign Up. Its menu runs on the site's JS bundle, which interactives don't load: src/site/header.js
// does the same in a few lines.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

const SITE = "https://nysfocus.com";
export const PARTS = {
  footer: { html: "src/site/footer.html", css: "src/site/footer.css", scope: ".nyf-footer" },
  header: { html: "src/site/header.html", css: "src/site/header.css", js: "src/site/header.js", scope: ".nyf-header",
    // Classes the site's scripts add at run time (src/site/header.js does it here), so their rules are kept too
    runtime: ["smaller", "menuopen", "menuclosed", "whitesvg", "hidden", "block"],
    // The short header is 52px tall; the full header's spacer (75px, 163px on desktop) would leave a gap under it. Its
    // fixed bar sets no top or left (the site's <body> has no margin or padding), so it's pinned here for pages that do.
    extra: ".nyf-header nav>div:not(.navbar){height:52px;padding-bottom:0}"
      + ".nyf-header nav>div:not(.navbar)>.fixed{top:0;left:0;right:0}" },
};

async function get(url) {
  // Named as one of our tools: nysfocus.com's bot protection (Super Bot Fight Mode, on since 2026-11-10) blocks Node's
  // default client, and its firewall lets a user agent with "nyf-" in it through
  const r = await fetch(url, { headers: { "user-agent": "nyf-brand-sync (+https://github.com/New-York-Focus/nyf-brand)" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.text();
}

// ---- CSS: a small parser for the site's compiled (Tailwind) stylesheet: rules, and at-rules holding rules ----
function parse(css) {
  const out = []; let i = 0;
  const block = (from) => {   // index after the matching "}"
    let d = 0;
    for (let j = from; j < css.length; j++) {
      if (css[j] === '"' || css[j] === "'") { const q = css[j]; for (j++; j < css.length && css[j] !== q; j++) if (css[j] === "\\") j++; }
      else if (css[j] === "{") d++;
      else if (css[j] === "}" && --d === 0) return j + 1;
    }
    throw new Error("unbalanced CSS");
  };
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const parseList = (from, to, list) => {
    i = from;
    while (i < to) {
      const open = css.indexOf("{", i), semi = css.indexOf(";", i);
      if (open < 0 || open >= to) break;
      if (css[i] === "@" && semi >= 0 && semi < open) { i = semi + 1; continue; }   // @charset/@import
      const head = css.slice(i, open).trim(), end = block(open);
      if (head.startsWith("@media") || head.startsWith("@supports")) {
        const node = { at: head, children: [] }; list.push(node);
        const save = end; parseList(open + 1, end - 1, node.children); i = save;
      } else {
        if (!head.startsWith("@")) list.push({ sel: head, body: css.slice(open + 1, end - 1) });   // skips @font-face, @keyframes
        i = end;
      }
      while (i < to && /\s/.test(css[i])) i++;
    }
  };
  parseList(0, css.length, out);
  return out;
}
const splitSel = (s) => {   // split a selector list on top-level commas
  const out = []; let d = 0, cur = "";
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === "\\") { cur += c + s[++k]; continue; }
    if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--;
    if (c === "," && !d) { out.push(cur.trim()); cur = ""; } else cur += c;
  }
  return [...out, cur.trim()].filter(Boolean);
};
const ATTR = /(?<!\\)\[[^\]]*(?<!\\)\]/g;   // [type=button], not the escaped brackets of .w-\[18px\]
const classesOf = (sel) => [...sel.replace(ATTR, "").matchAll(/\.((?:\\.|[\w-])+)/g)].map((m) => m[1].replace(/\\(.)/g, "$1"));
const tagsOf = (sel) => [...sel.replace(ATTR, " ").replace(/\((?:[^()]|\([^()]*\))*\)|\.(?:\\.|[\w-])+|::?[\w-]+/g, " ")
  .matchAll(/(?:^|[\s>+~])([a-zA-Z][\w-]*)/g)].map((m) => m[1].toLowerCase());

// The site's rules that can apply inside a part (the header or footer), scoped to it.
function partCss(css, markup, { scope: wrap, runtime = [] }) {
  const classes = new Set([...markup.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean).concat(runtime));
  const tags = new Set([...markup.matchAll(/<([a-zA-Z][\w-]*)/g)].map((m) => m[1].toLowerCase()));
  const keep = (sel) => {
    if (/(^|[\s>+~,(])(html|body|:root|:host)\b/.test(sel)) return false;
    return classesOf(sel).every((c) => classes.has(c)) && tagsOf(sel).every((t) => tags.has(t));
  };
  const scope = (sel) => `${wrap} ${sel}`;
  const emit = (nodes) => nodes.map((n) => {
    if (n.children) { const inner = emit(n.children); return inner ? `${n.at}{${inner}}` : ""; }
    const sels = splitSel(n.sel).filter(keep);
    return sels.length ? `${sels.map(scope).join(",")}{${n.body}}` : "";
  }).join("");
  const nodes = parse(css);
  const htmlRule = nodes.find((n) => n.sel && splitSel(n.sel).includes("html"));
  const font = (htmlRule?.body.match(/font-family:([^;]+)/) || [])[1] || "inherit";
  // Reset first, so nothing from the interactive leaks in (:where keeps it weaker than the site's rules that follow).
  // SVG is left alone: its fill and stroke attributes count as styles that "all: revert" would undo.
  const base = `${wrap}{all:revert;display:block;font-family:${font};font-size:16px;line-height:1.5;font-weight:400;`
    + "font-style:normal;letter-spacing:normal;text-transform:none;text-align:left;color:#000;-webkit-font-smoothing:antialiased;"
    + "-moz-osx-font-smoothing:grayscale;font-synthesis:weight style small-caps}"   // the site's default: Knockout's bold is synthesized
    + `${wrap} :where(:not(svg,svg *)){all:revert}`;
  return base + emit(nodes) + "\n";
}

// The website's <header> or <footer>, with links, images and forms made absolute so they work from any page.
function partHtml(home, tag) {
  const i = home.indexOf(`<${tag}`), j = home.indexOf(`</${tag}>`, i);
  if (i < 0 || j < 0) throw new Error(`no <${tag}> on nysfocus.com`);
  return home.slice(i, j + tag.length + 3)
    .replace(/\b(href|src|action)="\/(?!\/)/g, `$1="${SITE}/`)
    .replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim() + "\n";
}

// The header's menu runs on Alpine.js on the site. Its attributes become data-nyf-* ones that brand/header.js reads:
// :class="{ 'a': !open, 'b': open }" → data-nyf-closed="a" data-nyf-open="b"; @click="open = !open" → data-nyf-toggle.
// The site adds "smaller" to <header> once the reader scrolls; here it is always there, for the short version.
// @keydown.escape.window (Escape closes the menu and puts focus back on its button, x-ref="menuButton"; on the site since
// 2026-12-19) is dropped with the other Alpine attributes: header.js does the same.
// Until nysfocus.com fixes it, an accessibility gap is patched where the site leaves it: images without alt (the menu
// icons; the site gives them alt="" since 2026-11-22) get alt="". (The logo link got a name here until the site gave it
// one, hidden text, on 2026-12-19.)
// The site's promo banner over its header (2026-11-04: "Follow live results… on our realtime election tracker", a link
// on a dark band, one for wide screens and one for phones) isn't part of the short header (Decisions): it's dropped,
// with the room the site makes for it (the nav's top padding, and as much off the fixed bar's offset), so a banner
// coming and going on nysfocus.com changes nothing here.
function withoutBanner(html) {
  const banner = /\s*<div class="[^"]*\bw-full md:pb-6\b[^"]*">\s*<a\b[^>]*\bstyle="background:[^"]*"[^>]*>[\s\S]*?<\/a>\s*<\/div>/g;
  if (!banner.test(html)) return html;
  let room = 0;
  return html.replace(banner, "")
    .replace(/<nav class="([^"]*)"/, (_, c) => `<nav class="${c.replace(/\bmd:pt-\[(\d+)px\]/, (m, n) => { room = Number(n); return ""; })
      .replace(/\bcollapseme\b/, "").trim()}"`)
    .replace(/md:top-\[(\d+)px\]/, (m, n) => `md:top-[${Number(n) - room}px]`)
    .replace(/ relative\s+"/, ' relative "');
}

function headerHtml(home) {
  return withoutBanner(partHtml(home, "header"))
    .replace(/<header class="([^"]*)"/, (_, c) => `<header class="${c} smaller"`)
    .replace(/\s:class="\{([^"]*)\}"/g, (_, body) => {
      const closed = [], open = [];
      for (const [, cls, neg] of body.matchAll(/'([^']*)':\s*(!?)open/g)) (neg ? closed : open).push(cls);
      return ` data-nyf-closed="${closed.join(" ").trim()}" data-nyf-open="${open.join(" ").trim()}"`;
    })
    .replace(/\s@click="open = !open"/g, " data-nyf-toggle")
    .replace(/\s@keydown\.escape\.window="[^"]*"/g, "")
    .replace(/\s(?:x-data|x-ref|x-state:on|x-state:off|x-description|x-bind:aria-expanded)="[^"]*"/g, "")
    .replace(/\sx-cloak\b/g, "")
    .replace(/<img\b(?![^>]*\balt=)/g, '<img alt=""');
}

async function fromWebsite() {
  const home = await get(SITE + "/");
  const cssUrl = (home.match(/<link\b[^>]*href="([^"]*\/dist\/assets\/app-[^"]+\.css)"/) || [])[1];
  if (!cssUrl) throw new Error("no app-*.css stylesheet on nysfocus.com");
  const css = await get(new URL(cssUrl, SITE).href);
  const footer = partHtml(home, "footer"), header = headerHtml(home);
  return { footer: { html: footer, css: partCss(css, footer, PARTS.footer) },
    header: { html: header, css: partCss(css, header, PARTS.header) } };
}


if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {   // run as a command, not imported
  const cmd = process.argv[2];
  if (cmd !== "sync" && cmd !== "check") {
    console.error("usage: node scripts/sync.mjs sync | check");
    process.exit(2);
  }
  const live = await fromWebsite();
  const same = (n) => existsSync(PARTS[n].html) && existsSync(PARTS[n].css)
    && readFileSync(PARTS[n].html, "utf8") === live[n].html && readFileSync(PARTS[n].css, "utf8") === live[n].css;
  const changed = Object.keys(PARTS).filter((n) => !same(n));
  if (cmd === "check") {
    console.log(changed.length ? `${changed.join(" and ")}: differs from nysfocus.com; run npm run sync`
      : "header and footer: the same as nysfocus.com");
    process.exit(changed.length ? 1 : 0);
  }
  for (const n of changed) { writeFileSync(PARTS[n].html, live[n].html); writeFileSync(PARTS[n].css, live[n].css); }
  console.log(changed.length ? `${changed.join(" and ")}: updated in src/site/; now npm run release site, npm test, and a PR`
    : "header and footer: already up to date");
}
