// New York Focus brand behavior that the shared classes in brand.css need (from the 2026 election results, 2026-11-04).
// Load it on pages that use them, deferred: <script src="https://nysfocus.com/brand/v1/brand.js" defer></script> (the
// version a project pins in brand.json; npm run build writes it).
// - Tooltips (.nyf-tip): when one is about to show (hover or focus, which a tap gives it), it's moved so it stays 8px
//   inside the screen, still over what was pointed at where there's room. Without this script they're simply centered,
//   and one near a phone's edge runs off the screen.
// - Section shelves (.nyf-shelf): their menus (.nyf-shelf-btn and .nyf-shelf-panel, brand.css) open on a click or a tap,
//   never on hover, and close on another click, a click elsewhere, Escape or scrolling the row; on a phone, the row
//   scrolls to the page's own section (from the 2026 election results, 2026-11-05).
(() => {
  const place = (el) => {
    const t = getComputedStyle(el, "::after");
    const w = parseFloat(t.width) + parseFloat(t.paddingLeft) + parseFloat(t.paddingRight);
    if (!w) return;
    const r = el.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - 8 - w));
    el.style.setProperty("--tip-x", `${Math.round(left - r.left)}px`);
    el.style.setProperty("--tip-t", "none");
  };
  for (const type of ["pointerover", "focusin"]) document.addEventListener(type, (e) => {
    const el = e.target.closest && e.target.closest(".nyf-tip");
    if (el) place(el);
  });
})();

(() => {
  for (const nav of document.querySelectorAll(".nyf-shelf")) {
    const row = nav.querySelector(".nyf-shelf-row"), btns = [...nav.querySelectorAll(".nyf-shelf-btn")];
    const panel = (b) => document.getElementById(b.getAttribute("aria-controls"));
    const close = (b) => { b.setAttribute("aria-expanded", "false"); if (panel(b)) panel(b).hidden = true; };
    const open = (b) => {
      const p = panel(b);
      if (!p) return;
      btns.forEach((o) => o !== b && close(o));
      p.hidden = false;
      b.setAttribute("aria-expanded", "true");
      if (innerWidth >= 600) {   // under its button, kept inside the bar
        const n = nav.getBoundingClientRect(), r = b.getBoundingClientRect();
        p.style.left = Math.max(0, Math.min(r.left - n.left - 16, n.width - p.offsetWidth - 8)) + "px";
      } else p.style.left = "";
    };
    btns.forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      b.getAttribute("aria-expanded") === "true" ? close(b) : open(b);
    }));
    document.addEventListener("click", (e) => { if (!nav.contains(e.target)) btns.forEach(close); });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const b = btns.find((x) => x.getAttribute("aria-expanded") === "true");
      if (b) { close(b); b.focus(); }
    });
    if (!row) continue;
    row.addEventListener("scroll", () => btns.forEach(close), { passive: true });
    const here = row.querySelector('[aria-current="page"], .nyf-here');
    if (here && here.offsetLeft + here.offsetWidth > row.clientWidth) row.scrollLeft = here.offsetLeft - 24;
  }
})();
