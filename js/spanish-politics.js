/* ──────────────────────────────────────────────────────────────────
   Reading Spanish Politics — the hub.

   One screen: the name, one line under it, and the way into each
   reading. No scope essay, no method sidebar, nothing between the
   visitor and the work. What a reading IS, it says on its own page.

   The page still says only what the manifest says
   (data/topics/02-spanish-politics.json), so the admin keeps owning
   the content. Two things are read live rather than retyped:

     · a reading's figures come from its own data file, so the card
       cannot claim 82 polls on a week the snapshot says 94;
     · a reading is a link only once its page exists.

   English and Spanish: the manifest carries its Spanish in `es`
   blocks beside the English (js/sp-i18n.js picks the language), and
   the page redraws in place when the switch changes.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const mount = document.getElementById("sp");
  if (!mount) return;
  // The same hub draws every country on the Reading Politics shelf. A
  // page names its own manifest on the mount (data-manifest); without
  // one it is the Spanish hub, as it always was.
  const MANIFEST = mount.dataset.manifest || "../data/topics/02-spanish-politics.json";

  // The language engine is loaded first; without it the hub is English.
  const SPL = window.SPL || {
    es: false, locale: "en-GB", t: (en) => en, on() {},
    num: (x, d) => Number(x).toLocaleString("en-GB", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }),
    pct: (x, d) => Number(x).toFixed(d == null ? 1 : d) + "%",
    date: (iso, o) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", o),
    month: (ym, o) => new Date(ym + "-15T12:00:00").toLocaleDateString("en-GB", o),
  };
  const T = (en, es) => SPL.t(en, es);

  let manifest = null;

  fetch(MANIFEST)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} on ${MANIFEST}`);
      return r.json();
    })
    .then((t) => { manifest = t; paint(); })
    .catch((err) => {
      console.error("spanish-politics:", err);
      mount.innerHTML = `
        <h1 class="sp-title">${esc(T(mount.dataset.title || "Reading Spanish Politics",
          mount.dataset.titleEs || "Leyendo la Política Española"))}</h1>
        <p class="sp-fail">${T("This page could not load its manifest", "Esta página no ha podido cargar su manifiesto")}
          (<code>${esc(MANIFEST.replace(/^\.\.\//, ""))}</code>).</p>`;
    });

  // Same page, other language: redraw in place, with the panel left
  // as it was (open stays open) and the reader where they were.
  SPL.on(() => {
    if (!manifest) return;
    const wasOpen = !!(panelEl && !panelEl.hidden);
    paint();
    if (wasOpen) openPanel(true, true);
  });

  // In Spanish, every object's `es` block is merged over it: objects
  // key by key, arrays item by item, so a block holds only the words.
  function merge(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => (i < b.length ? merge(x, b[i]) : x));
    if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a)) {
      const o = Object.assign({}, a);
      Object.keys(b).forEach((k) => { o[k] = k in a ? merge(a[k], b[k]) : b[k]; });
      return o;
    }
    return b === undefined ? a : b;
  }
  function localize(v) {
    if (Array.isArray(v)) return v.map(localize);
    if (!v || typeof v !== "object") return v;
    const o = {};
    Object.keys(v).forEach((k) => { if (k !== "es") o[k] = localize(v[k]); });
    return SPL.es && v.es ? merge(o, localize(v.es)) : o;
  }

  function paint() {
    const t = localize(manifest);
    const readings = t.sections || [];
    const n = readings.length;

    mount.innerHTML = `
      <header class="sp-head">
        <h1 class="sp-title">${title(t.title)}</h1>
        <div class="sp-meta">
          <p class="sp-sub">${esc(t.subtitle || "")}</p>
          <p class="sp-count">${n} ${n === 1 ? T("reading", "lectura") : T("readings", "lecturas")} · ${esc(t.country || T("Spain", "España"))}</p>
        </div>
      </header>

      ${correctionBox(t.correction)}

      <section class="sp-readings" aria-label="${T("The readings", "Las lecturas")}">
        ${readings.map(card).join("")}
      </section>

      ${credits(t.credits)}`;

    readings.forEach((s) => {
      link(s);
      if (s.preview) figures(s);
    });

    if (t.correction && t.correction.panel) correctionPanel(t.correction);

    fitTitle();
  }

  /* ── The correction: a callout, and a panel that walks the method ─ */

  // Above the readings, because it governs all of them: every CIS figure
  // on these pages comes from the CIS's microdata reweighted, never from
  // the CIS's own estimate. The copy is the manifest's, so the admin owns
  // it; the panel opens from its button or from a link to #correction.
  const ICON_ARROW = '<path d="M5 12h13M13 6l6 6-6 6"/>';
  const ICON_CLOSE = '<path d="M6 6l12 12M18 6L6 18"/>';
  const ICON_OUT = '<path d="M7 17 17 7M17 7H9M17 7v8"/>';
  const svgIcon = (d, size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

  function correctionBox(c) {
    if (!c) return "";
    const a = c.article;
    return `
      <aside class="sp-fix" aria-labelledby="sp-fix-h">
        <div class="sp-fix-text">
          <h2 class="sp-fix-title" id="sp-fix-h">${esc(c.title)}</h2>
          ${(c.body || []).map((p) => `<p>${esc(p)}</p>`).join("")}
          ${c.evidence ? `<p class="sp-fix-evidence">${esc(c.evidence)}</p>` : ""}
        </div>
        <div class="sp-fix-actions">
          ${c.panel ? `<button type="button" class="sp-fix-open" id="sp-fix-open" aria-haspopup="dialog" aria-controls="sp-panel">
            <span>${esc(c.button || T("Understand my correction", "Entender mi corrección"))}</span>${svgIcon(ICON_ARROW, 16)}</button>` : ""}
          ${a ? `<a class="sp-fix-link" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">
            <span class="sp-fix-link-label">${esc(a.label)}${svgIcon(ICON_OUT, 12)}</span>
            <span class="sp-fix-link-title">${esc(a.title)}</span>
            <span class="sp-fix-link-where">${esc(a.where || "")}</span></a>` : ""}
        </div>
      </aside>`;
  }

  function stepBars(b) {
    const d = b.decimals || 1;
    return `<figure class="sp-bars">${(b.rows || []).map((r) => `
      <div class="sp-bar${r.strong ? " is-strong" : ""}">
        <span class="sp-bar-label">${esc(r.label)}</span>
        <span class="sp-bar-track"><span class="sp-bar-fill" style="width:${Math.min(100, (100 * r.value) / (b.max || 1)).toFixed(1)}%"></span></span>
        <span class="sp-bar-value">${b.unit === "%" ? SPL.pct(r.value, d) : SPL.num(r.value, d) + esc(b.unit || "")}</span>
      </div>`).join("")}${b.note ? `<figcaption>${esc(b.note)}</figcaption>` : ""}</figure>`;
  }

  let panelEl = null, scrimEl = null, lastFocus = null, closing = 0, hashWired = false;

  function correctionPanel(c) {
    const P = c.panel, a = c.article;
    // A redraw (the language switch) replaces the panel, not adds one.
    if (panelEl) { panelEl.remove(); panelEl = null; }
    if (scrimEl) { scrimEl.remove(); scrimEl = null; }
    clearTimeout(closing);
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="sp-veil" id="sp-veil" hidden></div>
      <aside class="sp-panel" id="sp-panel" role="dialog" aria-modal="true" aria-labelledby="sp-panel-h" hidden>
        <header class="sp-panel-head">
          <h2 id="sp-panel-h">${esc(P.title)}</h2>
          <button type="button" class="sp-panel-close" id="sp-panel-close" aria-label="${T("Close", "Cerrar")}">${svgIcon(ICON_CLOSE, 16)}</button>
        </header>
        <div class="sp-panel-body">
          ${P.lede ? `<p class="sp-panel-lede">${esc(P.lede)}</p>` : ""}
          <ol class="sp-steps">${(P.steps || []).map((s, i) => `
            <li class="sp-step">
              <span class="sp-step-n" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3>${esc(s.title)}</h3>
                <p>${esc(s.text)}</p>
                ${s.bars ? stepBars(s.bars) : ""}
              </div>
            </li>`).join("")}</ol>
          ${P.foot ? `<p class="sp-panel-foot">${esc(P.foot)}</p>` : ""}
          ${a ? `<a class="sp-panel-article" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.label)}: <i>${esc(a.title)}</i>${svgIcon(ICON_OUT, 12)}</a>` : ""}
        </div>
      </aside>`;
    document.body.append(...wrap.children);
    panelEl = document.getElementById("sp-panel");
    scrimEl = document.getElementById("sp-veil");
    const opener = document.getElementById("sp-fix-open");
    if (opener) opener.addEventListener("click", () => openPanel());
    document.getElementById("sp-panel-close").addEventListener("click", closePanel);
    scrimEl.addEventListener("click", closePanel);
    panelEl.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); closePanel(); return; }
      if (e.key !== "Tab") return;
      // Focus stays inside the panel while it is open.
      const f = [...panelEl.querySelectorAll("a[href], button:not([disabled]), [tabindex]:not([tabindex='-1'])")];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    if (hashWired) return;
    hashWired = true;
    addEventListener("hashchange", () => {
      if (location.hash === "#correction") openPanel(true);
      else if (panelEl && !panelEl.hidden) closePanel(true);
    });
    if (location.hash === "#correction") openPanel(true);
  }

  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function openPanel(fromHash, instant) {
    if (!panelEl || !panelEl.hidden) return;
    clearTimeout(closing);
    lastFocus = fromHash ? document.getElementById("sp-fix-open") : document.activeElement;
    scrimEl.hidden = false;
    panelEl.hidden = false;
    // One beat so the closed state is painted before the slide starts.
    // A panel redrawn in another language was already open: no slide.
    const show = () => { scrimEl.classList.add("is-on"); panelEl.classList.add("is-on"); };
    if (instant) show(); else setTimeout(show, 20);
    document.documentElement.classList.add("sp-locked");
    document.getElementById("sp-panel-close").focus({ preventScroll: true });
    if (!fromHash && location.hash !== "#correction") history.replaceState(null, "", "#correction");
  }

  function closePanel(fromHash) {
    if (!panelEl || panelEl.hidden) return;
    scrimEl.classList.remove("is-on");
    panelEl.classList.remove("is-on");
    document.documentElement.classList.remove("sp-locked");
    closing = setTimeout(() => { panelEl.hidden = true; scrimEl.hidden = true; }, reduced() ? 0 : 460);
    if (fromHash !== true && location.hash === "#correction") history.replaceState(null, "", location.pathname + location.search);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // The title is set as two lines because the break is a composition,
  // not an accident of the viewport.
  function title(s) {
    const words = String(s || "").split(" ");
    if (words.length < 3) return `<span>${esc(s)}</span>`;
    const last = words.pop();
    return `<span>${esc(words.join(" "))}</span><span>${esc(last)}</span>`;
  }

  /* ── Type set to the measure ────────────────────────────────────── */

  // The name is not set at a size from a scale; it is set to the width
  // of the page, the way a masthead is. Measure the longest line at a
  // known size, then scale until it meets both margins exactly. The
  // CSS clamp stays as the no-JS answer, so the page is never unset.
  const PROBE = 100;

  function fitTitle() {
    const h1 = mount.querySelector(".sp-title");
    if (!h1) return;
    const lines = [...h1.querySelectorAll("span")];
    if (!lines.length) return;

    watchTitle(h1);

    h1.style.fontSize = PROBE + "px";
    const measure = h1.getBoundingClientRect().width;

    // Measure the TEXT, not its box. Each line is a block, so its own
    // rect is the full column width, and scrollWidth clamps to that
    // box whenever the text is narrower than it, which is always at
    // the probe size. A range over the text has neither problem.
    const range = document.createRange();
    const widest = Math.max(...lines.map((l) => {
      range.selectNodeContents(l);
      return range.getBoundingClientRect().width;
    }));
    if (!widest || !measure) { h1.style.fontSize = ""; return; }

    // A hair under the full width: a line that lands exactly on the
    // margin reads as clipped on a sub-pixel rounding.
    const size = (measure / widest) * PROBE * 0.995;
    h1.style.fontSize = Math.max(34, size).toFixed(2) + "px";
    h1.classList.add("is-fitted");
  }

  let fitPending = null;
  function refit() {
    clearTimeout(fitPending);
    fitPending = setTimeout(fitTitle, 100);
  }

  addEventListener("resize", refit, { passive: true });
  addEventListener("load", fitTitle);

  // The title is measured, so every input to that measurement has to
  // re-trigger it: the box changing width, and the real face arriving
  // after a fallback was measured. Both are watched from inside
  // fitTitle's own call, because the element does not exist until the
  // manifest has been painted.
  // A redraw replaces the title's box, so the observer moves with it.
  let watching = null, fontsWired = false;
  function watchTitle(h1) {
    const box = h1.parentElement || h1;
    if (watching && watching.box === box) return;
    if (watching) watching.ro.disconnect();
    if (!fontsWired && document.fonts && document.fonts.ready) {
      fontsWired = true;
      document.fonts.ready.then(fitTitle);
    }
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(refit);
      ro.observe(box);
      watching = { box, ro };
    }
  }

  function card(s, i) {
    const cover = (s.cover || "").trim();
    return `
      <article class="sp-card" data-key="${esc(s.key)}">
        <a class="sp-card-link" data-go="${esc(s.key)}" href="#">
          <span class="sp-plate">
            ${cover
              ? `<img src="../${esc(cover)}" alt="${esc(s.coverAlt || "")}"
                      loading="${i ? "lazy" : "eager"}" decoding="async">`
              : `<span class="sp-plate-blank" role="img" aria-label="${T("Plate forthcoming", "Lámina en preparación")}"${
                  s.color ? ` style="--c1:${esc(s.color)};--c2:${esc(s.color2 || s.color)}"` : ""}></span>`}
            <span class="sp-scrim"></span>
          </span>

          <span class="sp-card-body">
            <span class="sp-card-title">${esc(s.label)}</span>
            <span class="sp-card-line">${esc(s.full || "")}</span>
            <span class="sp-facts" data-facts="${esc(s.key)}">${
              (s.facts || []).map(fact).join("")}</span>
          </span>

          <span class="sp-open" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M7 17 17 7M17 7H9M17 7v8"/>
            </svg>
          </span>
          <span class="sp-state" data-state="${esc(s.key)}">${T("Open", "Abrir")}</span>
        </a>
        ${cover ? coverCredit(s) : ""}
      </article>`;
  }

  function fact(f) {
    return `<span class="sp-fact"><b>${esc(f.v)}</b><i>${esc(f.k)}</i></span>`;
  }

  // The picture is not hers, so its source is printed under it. A
  // cover with nothing recorded says so, loudly: silence is the one
  // thing a borrowed picture may not do.
  function coverCredit(s) {
    const who = (s.coverCredit || "").trim();
    if (!who) {
      return `<p class="sp-credit is-missing">${T("Credit pending", "Falta el crédito")}</p>`;
    }
    return s.coverCreditUrl
      ? `<p class="sp-credit"><a href="${esc(s.coverCreditUrl)}" target="_blank"
           rel="noopener noreferrer">${esc(who)}</a></p>`
      : `<p class="sp-credit">${esc(who)}</p>`;
  }

  function credits(rows) {
    if (!rows || !rows.length) return "";
    return `
      <footer class="sp-foot">
        <h2 class="sp-foot-head">${T("Pictures", "Imágenes")}</h2>
        <ul class="sp-foot-list">
          ${rows.map((c) => `
            <li>
              <span class="sp-foot-who">${c.url
                ? `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.who)}</a>`
                : esc(c.who)}</span>
              <span class="sp-foot-where">${esc(c.where || c.what || "")}</span>
            </li>`).join("")}
        </ul>
      </footer>`;
  }

  /* ── The card's figures, read from the reading's own data ───────── */

  // The hub does not retype what the reading knows. If the snapshot
  // moves, the card moves with it; if it cannot be read, the manifest's
  // hand-written facts stay, which is why they are rendered first.
  // Each kind of reading says which of its own numbers belong on its card.
  const K = {
    window: () => T("Window", "Periodo"),
    polls: () => T("Polls", "Encuestas"),
    houses: () => T("Houses", "Encuestadoras"),
    countries: () => T("Countries", "Países"),
    studies: () => T("Studies", "Estudios"),
    interviews: () => T("Interviews", "Entrevistas"),
    pollsters: () => T("Pollsters", "Consultoras"),
  };
  const READ_FACTS = {
    // Reading Argentine Politics: the 2027 race.
    r2027: (d) => {
      const c = d.meta.counts;
      const first = [c.runoff.first, c.first.firstDate].sort()[0];
      const last = [c.runoff.last, c.first.lastDate].sort().pop();
      return [
        { k: K.window(), v: `${shortMonth(first.slice(0, 7))} – ${shortMonth(last.slice(0, 7))}` },
        { k: K.polls(), v: SPL.num(c.polls, 0) },
        { k: K.pollsters(), v: SPL.num(c.houses, 0) },
      ];
    },
    // Reading Argentine Politics: the national vote by political space.
    voto: (d) => {
      const c = d.meta.counts;
      return [
        { k: K.window(), v: `${shortMonth(c.first.slice(0, 7))} – ${shortMonth(c.last.slice(0, 7))}` },
        { k: K.polls(), v: SPL.num(c.polls, 0) },
        { k: K.pollsters(), v: SPL.num(c.houses, 0) },
      ];
    },
    // Reading Argentine Politics: Milei, image and approval.
    milei: (d) => {
      const c = d.meta.counts;
      const first = [c.imagen.first, c.aprobacion.first].sort()[0];
      const last = [c.imagen.last, c.aprobacion.last].sort().pop();
      return [
        { k: K.window(), v: `${shortMonth(first.slice(0, 7))} – ${shortMonth(last.slice(0, 7))}` },
        { k: K.polls(), v: SPL.num(c.polls, 0) },
        { k: K.pollsters(), v: SPL.num(c.houses, 0) },
      ];
    },
    surveys: (d) => [
      { k: K.window(), v: `${shortDate(d.meta.convocation.date)} – ${
          shortDate(d.meta.blackout.lastPublishable)}` },
      { k: K.polls(), v: SPL.num(d.meta.counts.polls, 0) },
      { k: K.houses(), v: SPL.num(d.meta.counts.houses, 0) },
    ],
    abroad: (d) => [
      { k: K.window(), v: `${shortMonth(d.meta.window.desde)} – ${shortMonth(d.meta.window.hasta)}` },
      { k: K.countries(), v: SPL.num(d.countries.length, 0) },
      { k: K.interviews(), v: SPL.num(d.groups.abroad.n, 0) },
    ],
    who: (d) => {
      const p = d.meta.periods;
      return [
        { k: K.window(), v: `${shortMonth(p[0].from)} – ${shortMonth(p[p.length - 1].to)}` },
        { k: K.studies(), v: SPL.num(d.meta.studies, 0) },
        { k: K.interviews(), v: SPL.num(d.meta.interviews, 0) },
      ];
    },
    worries: (d) => {
      const p = d.meta.periods;
      return [
        { k: K.window(), v: `${shortMonth(p[0].from)} – ${shortMonth(p[p.length - 1].to)}` },
        { k: K.studies(), v: SPL.num(d.meta.studies, 0) },
        { k: K.interviews(), v: SPL.num(p.reduce((n, x) => n + x.interviews, 0), 0) },
      ];
    },
  };

  // Each snapshot is fetched once; a redraw in the other language
  // reads the same data again without asking the network.
  const SNAP = {};
  function figures(s) {
    const pick = READ_FACTS[s.preview.kind];
    if (!pick || !s.preview.data) return;
    SNAP[s.preview.data] = SNAP[s.preview.data] || fetch(s.preview.data)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    SNAP[s.preview.data].then((d) => {
      if (!d) return;
      const host = mount.querySelector(`[data-facts="${cssEsc(s.key)}"]`);
      if (!host) return;
      try { host.innerHTML = pick(d).map(fact).join(""); } catch (_) { /* keep the manifest's */ }
    });
  }

  function shortDate(iso) {
    return SPL.date(iso, { day: "numeric", month: "short" });
  }

  function shortMonth(ym) {
    return SPL.month(ym, { month: "short", year: "numeric" });
  }

  /* ── Where a card goes ──────────────────────────────────────────── */

  // A reading becomes a link only once its page exists, so nothing
  // here can lead to a 404. Until then the card says it is being
  // built and cannot be clicked.
  function link(s) {
    const a = mount.querySelector(`[data-go="${cssEsc(s.key)}"]`);
    const state = mount.querySelector(`[data-state="${cssEsc(s.key)}"]`);
    if (!a) return;
    if (!s.page) return soon(a, state);

    const url = `${encodeURIComponent(s.page)}.html`;
    const probe = location.protocol === "file:"
      ? Promise.resolve(true)
      : fetch(url, { method: "HEAD" }).then((r) => r.ok).catch(() => false);

    probe.then((ok) => {
      if (!ok) return soon(a, state);
      a.href = url;
      a.closest(".sp-card").classList.add("is-live");
    });
  }

  function soon(a, state) {
    a.removeAttribute("href");
    a.setAttribute("aria-disabled", "true");
    if (state) state.textContent = T("In build", "En construcción");
  }

  function cssEsc(s) {
    return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, "\\$&");
  }

  function esc(s) {
    const d = document.createElement("div");
    d.textContent = s == null ? "" : s;
    return d.innerHTML;
  }
})();
