/* ──────────────────────────────────────────────────────────────────
   Spaniards Born Abroad / Españoles nacidos fuera.

   Two files, both written by build/born_abroad_29n.py:
     data/spain/born-abroad.json        the countries, regions, continents
     data/spain/born-abroad-globe.json  land as dots, country centres

   The globe is drawn here on a canvas, orthographic, with no library:
   about eleven thousand land dots from the portfolio's own world map,
   the countries of the page in stronger ink, each tied to Madrid by a
   great-circle arc and marked in the colour of the party its Spaniards
   lead with now. It turns on its own until it is touched, drags with
   inertia, and turns to frame a country and Madrid when one is chosen.

   The right half reads whatever the globe was asked: the overview, or
   one country. Bars are HTML so their widths tween; the slope chart is
   SVG redrawn on a short tween between the old values and the new.

   English and Spanish: every word drawn here goes through T(en, es)
   and every name through N(), which reads the snapshot's `es` blocks
   (js/sp-i18n.js). A switch redraws the right half and the legend in
   place, keeping the country, the globe's turn and the scroll.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const DATA = "../data/spain/born-abroad.json";
  const GLOBE = "../data/spain/born-abroad-globe.json";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const LG = window.SPL;
  const T = (en, es) => LG.t(en, es);
  const N = (o) => LG.loc(o || {});        // a snapshot object, in the page's language

  /* Party colours as data/spain/surveys-29n.json carries them, so a
     party looks the same on every reading. */
  const PARTY = {
    podemos: { name: "Podemos", color: "#7B2D8E" },
    sumar: { name: "Sumar", color: "#D63384" },
    psoe: { name: "PSOE", color: "#D62B2B" },
    pp: { name: "PP", color: "#1C7CD6" },
    vox: { name: "VOX", color: "#63B22F" },
    salf: { name: "SALF", color: "#333333" },
    otros: { get name() { return T("Others", "Otros"); }, color: "#8A929E" },
  };
  const P7 = ["podemos", "sumar", "psoe", "pp", "vox", "salf", "otros"];

  /* At 23-J Podemos ran inside Sumar and SALF did not stand, so the
     change since then is read in five blocs. */
  const BLOC = {
    psoe: { name: "PSOE", color: PARTY.psoe.color },
    pp: { name: "PP", color: PARTY.pp.color },
    vox: { name: "VOX", color: PARTY.vox.color },
    sumar: { name: "Sumar + Podemos", color: PARTY.sumar.color },
    otros: { get name() { return T("Others", "Otros"); }, color: PARTY.otros.color },
  };
  const BLOCS = ["psoe", "pp", "vox", "sumar", "otros"];
  const toBloc = (v) => ({
    psoe: v.psoe, pp: v.pp, vox: v.vox, sumar: (v.sumar || 0) + (v.podemos || 0), otros: (v.otros || 0) + (v.salf || 0),
  });

  const MONTHS = {
    en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"],
  };
  const mname = (ym) => MONTHS[LG.lang][+ym.slice(5, 7) - 1];
  const mon = (ym) => `${mname(ym)} ${ym.slice(0, 4)}`;
  const monShort = (ym) => `${mname(ym)} ${ym.slice(2, 4)}`;
  const nf = { format: (v) => LG.num(v, 0) };
  const f0 = (v) => (v == null || isNaN(v) ? "·" : LG.num(Math.round(v), 0));
  const f1 = (v) => (v == null || isNaN(v) ? "·" : LG.num(Math.round(v * 10) / 10, 1));
  // A share: "31%" in English, "31 %" in Spanish.
  const p0 = (v) => (v == null || isNaN(v) ? "·" : LG.pct(Math.round(v), 0));
  const p1 = (v) => (v == null || isNaN(v) ? "·" : LG.pct(Math.round(v * 10) / 10, 1));
  // A label folded into a sentence keeps its proper nouns.
  const lc = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const sg = (v) => {
    if (v == null || isNaN(v)) return "·";
    const r = Math.round(v);
    return (r > 0 ? "+" : r < 0 ? "−" : "±") + Math.abs(r);
  };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  let D, G, C = [], BY = {}, DEFF = 2;
  let selected = null;
  // During a language switch the panel is rebuilt at its final state:
  // bars are set at once, not grown again from zero.
  let instant = false;
  const later = (fn) => (instant ? fn() : requestAnimationFrame(fn));

  // Names, in the page's language.
  const cname = (c) => N(c).name;
  const regName = (r, k) => (r ? N(r).name : k);
  const regRef = (r, k) => (r ? N(r).ref || N(r).name : k);
  const contName = (k) => (D.continents[k] ? N(D.continents[k]).name : k);
  // «frente a» contracts before a masculine article: «frente al Magreb».
  const against = (ref) => T(`against ${ref}`, /^el /.test(ref) ? `frente al ${ref.slice(3)}` : `frente a ${ref}`);
  const placeName = (code) => N((D.meta.ccaa || {})[code] || { name: code }).name;

  Promise.all([fetch(DATA), fetch(GLOBE)])
    .then((rs) => Promise.all(rs.map((r) => {
      if (!r.ok) throw new Error(`${r.status} on ${r.url}`);
      return r.json();
    })))
    .then(([d, g]) => { D = d; G = g; start(); })
    .catch((err) => {
      console.error("born-abroad:", err);
      $("#ba-panel").innerHTML = `<p class="ba-fail">${T("This reading could not load its data", "Esta lectura no ha podido cargar sus datos")} (<code>data/spain/born-abroad.json</code>).</p>`;
    });

  /* ── Colour: the Darkened Ink Rule ──────────────────────────────── */

  const hexRgb = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const lum = (c) => {
    const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const GROUND = [238, 240, 243];         // --ground: names are printed on it, not on a card
  const inkCache = {};
  function ink(hex) {
    if (inkCache[hex]) return inkCache[hex];
    const rgb = hexRgb(hex);
    let out = hex;
    for (let k = 0; k <= 18; k++) {
      const c = rgb.map((v) => Math.round(v * (1 - k * 0.05)));
      if (contrast(c, GROUND) >= 4.5) { out = "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); break; }
    }
    return (inkCache[hex] = out);
  }
  const partyInk = (k) => (k === "otros" ? "#434b58" : ink((PARTY[k] || BLOC[k]).color));

  /* ── Start ──────────────────────────────────────────────────────── */

  function start() {
    DEFF = D.meta.rules.designEffect || 2;
    C = D.countries.slice();
    C.forEach((c) => {
      BY[c.iso] = c;
      c.now = c.halves.H2.vote;
      c.lead = P7.reduce((a, b) => ((c.now[b] || 0) > (c.now[a] || 0) ? b : a), "psoe");
      const r = c.r23 && c.r23.vote;
      const nowB = toBloc(c.now);
      c.moves = BLOCS.map((b) => ({ b, d: r && r[b] != null ? nowB[b] - r[b] : null })).filter((m) => m.d != null)
        .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    });
    paintIcons();
    note();
    legend();
    overview();
    countryShell();
    globe.init();
    // A country can be linked to: #VE opens Venezuela.
    const fromHash = () => {
      const iso = decodeURIComponent(location.hash.slice(1)).toUpperCase();
      return BY[iso] ? iso : null;
    };
    const first = fromHash();
    if (first) select(first, true); else show(null);
    const follow = () => { const iso = fromHash(); if (iso !== selected) select(iso, true); };
    addEventListener("hashchange", follow);
    addEventListener("popstate", follow);
    addEventListener("keydown", (e) => {
      if (e.key === "Escape" && selected) select(null);
    });
    LG.on(relang);
  }

  // The language changed: everything this script wrote is written again,
  // in place. The country, the globe's turn and the scroll stay.
  function relang() {
    if (!D) return;
    const y = scrollY;
    const panel = $("#ba-panel");
    panel.classList.add("is-instant");
    instant = true;
    try {
      note();
      legend();
      // The disclaimer and legend may have changed their number of lines:
      // the globe takes whatever height is left, measured again.
      globe.refit();
      if (CX.ro) CX.ro.disconnect();
      viewAll.remove();
      viewCountry.remove();
      overview();
      countryShell();
      show(selected);
      if (selected) fill(BY[selected]);
      globe.relabel();
    } finally {
      instant = false;
    }
    window.scrollTo({ top: y, behavior: "instant" });
    setTimeout(() => panel.classList.remove("is-instant"), 80);
  }

  function note() {
    const m = D.meta;
    const w = m.window;
    $("#ba-note").innerHTML = T(
      `The CIS interviews Spanish nationals only: these are Spaniards born abroad, by descent or naturalised, not foreign residents. <b>Only the ${C.length} countries with enough data are shown</b>: at least ${m.rules.listed} interviews, and ${m.rules.decidedPerHalf} decided voters in each half of ${mon(w.desde)} – ${mon(w.hasta)}. At these sizes, gaps of a few points are noise.`,
      `El CIS solo entrevista a personas de nacionalidad española: son españoles nacidos fuera, de origen o nacionalizados, no residentes extranjeros. <b>Solo se muestran los ${C.length} países con datos suficientes</b>: al menos ${m.rules.listed} entrevistas y ${m.rules.decidedPerHalf} votantes decididos en cada mitad del periodo ${mon(w.desde)} – ${mon(w.hasta)}. Con estos tamaños, una diferencia de pocos puntos es ruido.`);
  }

  const icon = (d, s = 14) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I_BACK = '<path d="M19 12H6M11 6l-6 6 6 6"/>';
  const I_PREV = '<path d="M15 6l-6 6 6 6"/>';
  const I_NEXT = '<path d="M9 6l6 6-6 6"/>';
  function paintIcons() {
    const a = $(".ba-up");
    if (a && !a.querySelector("svg")) a.insertAdjacentHTML("afterbegin", icon(I_BACK));
  }

  function legend() {
    const leads = [...new Set(C.map((c) => c.lead))].sort((a, b) => P7.indexOf(a) - P7.indexOf(b));
    const dot = (col, r = 5) => `<svg width="${r * 2 + 4}" height="${r * 2 + 4}" aria-hidden="true"><circle cx="${r + 2}" cy="${r + 2}" r="${r}" fill="${col}" stroke="#fff" stroke-width="2"/></svg>`;
    $("#ba-legend").innerHTML =
      `<div class="lg-key"><span>${T("Colour: the party they lead with now", "Color: el partido que hoy encabeza su voto")}</span>${leads.map((k) => `<span>${dot(PARTY[k].color, 4)}${PARTY[k].name}</span>`).join("")}` +
      `<span>${T("Size: interviews", "Tamaño: entrevistas")}</span>` +
      `<span><svg width="22" height="10" aria-hidden="true"><path d="M1 9 Q11 -3 21 9" fill="none" stroke="#15181d" stroke-width="1.4"/></svg>${T("Tied to Madrid", "Unido a Madrid")}</span></div>` +
      `<div class="lg-how">${T("Drag the globe to turn it; click a marker or a row to read a country.", "Arrastra el globo para girarlo; pulsa un marcador o una fila para leer un país.")}</div>`;
  }

  /* ── Tooltip ────────────────────────────────────────────────────── */

  const tipEl = $("#ba-tip");
  function tip(html, x, y) {
    if (!html) { tipEl.hidden = true; return; }
    tipEl.innerHTML = html;
    tipEl.hidden = false;
    const r = tipEl.getBoundingClientRect();
    let l = x + 14, t = y + 14;
    if (l + r.width > innerWidth - 8) l = x - r.width - 14;
    if (t + r.height > innerHeight - 8) t = y - r.height - 14;
    tipEl.style.transform = `translate(${Math.round(l)}px, ${Math.round(t)}px)`;
  }
  document.addEventListener("pointermove", (e) => {
    const el = e.target.closest && e.target.closest("[data-tip]");
    if (el) tip(el.__tip ? el.__tip() : el.dataset.tip, e.clientX, e.clientY);
    else if (!e.target.closest || !e.target.closest("#ba-canvas, .ba-plot")) tip(null);
  });

  /* ── Stacked vote bars ──────────────────────────────────────────── */

  function vbar(cls = "") {
    const bar = document.createElement("div");
    bar.className = `vbar ${cls}`;
    P7.forEach((k) => {
      const s = document.createElement("span");
      s.className = "vseg";
      s.dataset.k = k;
      s.style.background = PARTY[k].color;
      s.style.width = "0%";
      s.setAttribute("data-tip", "");
      bar.appendChild(s);
    });
    return bar;
  }

  function setBar(bar, vote, label) {
    const tot = P7.reduce((s, k) => s + (vote[k] || 0), 0) || 1;
    $$(".vseg", bar).forEach((s) => {
      const k = s.dataset.k, v = vote[k] || 0;
      s.style.width = `${(100 * v / tot).toFixed(2)}%`;
      s.__tip = () => `<h4 style="color:${partyInk(k)}">${esc(PARTY[k].name)}</h4><table><tr><td>${esc(label)}</td><td>${p1(v)}</td></tr></table><p>${T("Share of decided vote.", "Sobre el voto decidido.")}</p>`;
    });
  }

  /* ── The overview ───────────────────────────────────────────────── */

  let viewAll, viewCountry;
  const H = () => D.meta.halves;
  const nowLabel = () => `${mon(H().H2[0])} – ${mon(H().H2[1])}`;

  function overview() {
    const g = D.groups;
    const abroadNow = g.abroad.halves.H2.vote, spainNow = g.spain.halves.H2.vote;
    const gap = P7.map((k) => ({ k, d: (abroadNow[k] || 0) - (spainNow[k] || 0) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
    const el = document.createElement("div");
    el.className = "ba-view ba-all";
    const cont = {};
    C.forEach((c) => { (cont[c.continent] = cont[c.continent] || []).push(c); });
    const order = Object.keys(cont).sort((a, b) => cont[b].reduce((s, c) => s + c.n, 0) - cont[a].reduce((s, c) => s + c.n, 0));
    el.innerHTML = `
      <header class="ba-ahead">
        <div class="ba-ahead-top">
          <div>
            <h2><span style="color:${partyInk(gap.k)}">${esc(PARTY[gap.k].name)}</span> ${sg(gap.d)} ${T("points against the Spain-born, now", "puntos frente a los nacidos en España, hoy")}</h2>
            <p class="ba-scope">${T("All Spaniards born abroad · decided vote", "Todos los españoles nacidos fuera · voto decidido")}, ${esc(nowLabel())}; ${T("the figures cover", "las cifras abarcan")} ${esc(mon(D.meta.window.desde))} – ${esc(mon(D.meta.window.hasta))}</p>
          </div>
          <dl class="facts">
            <div><dt class="lbl">${T("Interviews", "Entrevistas")}</dt><dd class="fig">${nf.format(g.abroad.n)}</dd></div>
            <div><dt class="lbl">${T("Naturalised", "Nacionalizados")}</dt><dd class="fig">${p0(g.abroad.adq)}</dd></div>
            <div><dt class="lbl">${T("Mean age", "Edad media")}</dt><dd class="fig">${f0(g.abroad.age)}<small>${T("vs", "vs.")} ${f0(g.spain.age)}</small></dd></div>
            <div><dt class="lbl">${T("Undecided", "Indecisos")}</dt><dd class="fig">${p0(g.abroad.ind)}<small>${T("vs", "vs.")} ${p0(g.spain.ind)}</small></dd></div>
          </dl>
        </div>
        <div class="pair" id="ov-pair"></div>
      </header>
      <section class="ba-list" aria-label="${T("The countries", "Los países")}">
        <div class="ba-cap">
          <span class="lbl">${T(`The ${C.length} countries · decided vote`, `Los ${C.length} países · voto decidido`)}, ${esc(nowLabel())}</span>
          <span class="ba-key">${P7.map((k) => `<span><i class="sq" style="background:${PARTY[k].color}"></i>${PARTY[k].name}</span>`).join("")}</span>
        </div>
        <div class="ba-rows" id="ov-rows" role="list"></div>
        <p class="ba-listfoot">${T(
          `Right: each country's largest move since 23-J, recalled vote against ${esc(nowLabel())}. Sumar + Podemos are one bloc there, as Podemos ran inside Sumar at 23-J.`,
          `A la derecha: el mayor movimiento de cada país desde el 23-J, recuerdo de voto frente a ${esc(nowLabel())}. Sumar y Podemos van ahí en un solo bloque, porque Podemos concurrió dentro de Sumar el 23-J.`)}</p>
      </section>`;
    $("#ba-panel").appendChild(el);
    viewAll = el;

    const pair = $("#ov-pair", el);
    [[T("Born abroad", "Nacidos fuera"), abroadNow, g.abroad.halves.H2.decn], [T("Born in Spain", "Nacidos en España"), spainNow, g.spain.halves.H2.decn]].forEach(([name, v, n], i) => {
      const row = document.createElement("div");
      row.className = "vrow";
      row.innerHTML = `<span class="vname">${name}<small>n ${nf.format(n)}</small></span>`;
      const bar = vbar(i === 0 ? "is-thick" : "");
      row.appendChild(bar);
      pair.appendChild(row);
      later(() => setBar(bar, v, `${name}, ${nowLabel()}`));
    });

    const rows = $("#ov-rows", el);
    order.forEach((k) => {
      const h = document.createElement("div");
      h.className = "ba-cont";
      h.innerHTML = `${esc(contName(k))}<small>${cont[k].length} ${cont[k].length === 1 ? T("country", "país") : T("countries", "países")}</small>`;
      rows.appendChild(h);
      cont[k].sort((a, b) => b.n - a.n).forEach((c) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ba-row";
        b.dataset.iso = c.iso;
        b.setAttribute("role", "listitem");
        const m = c.moves[0];
        b.innerHTML = `<span class="rn"><i class="mk" style="background:${PARTY[c.lead].color}"></i><span class="nm">${esc(N(c).short || cname(c))}</span></span><span class="rc">${nf.format(c.n)}</span>`;
        const bar = vbar();
        b.appendChild(bar);
        b.insertAdjacentHTML("beforeend", `<span class="rm">${m ? `<b style="color:${partyInk(m.b)}">${esc(BLOC[m.b].name)}</b> ${sg(m.d)}` : ""}</span>`);
        b.setAttribute("aria-label", T(`${cname(c)}: ${nf.format(c.n)} interviews. Open`, `${cname(c)}: ${nf.format(c.n)} entrevistas. Abrir`));
        b.addEventListener("click", () => select(c.iso));
        b.addEventListener("pointerenter", () => globe.hover(c.iso, true));
        b.addEventListener("pointerleave", () => globe.hover(null, true));
        b.addEventListener("focus", () => globe.hover(c.iso, true));
        b.addEventListener("blur", () => globe.hover(null, true));
        rows.appendChild(b);
        later(() => setBar(bar, c.now, `${cname(c)}, ${nowLabel()}`));
      });
    });
  }

  /* ── A country ──────────────────────────────────────────────────── */

  const CX = {};
  function countryShell() {
    const el = document.createElement("div");
    el.className = "ba-view ba-country";
    el.innerHTML = `
      <header class="ba-chead">
        <div class="ba-crow">
          <button type="button" class="btn" id="c-back">${icon(I_BACK)}${T("All countries", "Todos los países")}</button>
          <span class="ba-steps">
            <button type="button" class="btn btn-ico" id="c-prev" aria-label="${T("Previous country", "País anterior")}">${icon(I_PREV)}</button>
            <span id="c-pos">·</span>
            <button type="button" class="btn btn-ico" id="c-next" aria-label="${T("Next country", "País siguiente")}">${icon(I_NEXT)}</button>
          </span>
        </div>
        <div class="ba-cname"><h2 id="c-name">·</h2><span id="c-where">·</span></div>
        <dl class="facts" id="c-facts"></dl>
      </header>

      <figure class="ba-card ba-slope" style="margin:0" aria-labelledby="c-slope-find">
        <h3 class="ba-find" id="c-slope-find">·</h3>
        <p class="ba-scope"><span>${T("From 23-J to now · vote by bloc", "Del 23-J a hoy · voto por bloques")}</span></p>
        <div class="ba-plot" id="c-slope"></div>
        <p class="ba-plotfoot" id="c-slope-foot"></p>
      </figure>

      <figure class="ba-card ba-inside" style="margin:0">
        <figcaption class="ba-cap"><span class="lbl" id="c-inside-lbl">·</span><span class="ba-key">${esc(mon(D.meta.window.desde))} – ${esc(mon(D.meta.window.hasta))}</span></figcaption>
        <div class="ins" id="c-inside"></div>
      </figure>

      <figure class="ba-card ba-compare" style="margin:0" aria-labelledby="c-cmp-find">
        <h3 class="ba-find" id="c-cmp-find">·</h3>
        <p class="ba-scope"><span>${T("Against its region and continent · decided vote", "Frente a su región y su continente · voto decidido")}, ${esc(nowLabel())}</span>
          <span class="ba-key">${P7.map((k) => `<span><i class="sq" style="background:${PARTY[k].color}"></i>${PARTY[k].name}</span>`).join("")}</span></p>
        <div class="cmp" id="c-cmp"></div>
      </figure>`;
    $("#ba-panel").appendChild(el);
    viewCountry = el;
    $("#c-back").addEventListener("click", () => select(null));
    if ("ResizeObserver" in window) {
      let w = 0, h = 0;
      CX.ro = new ResizeObserver(([e]) => {
        const r = e.contentRect;
        if (Math.abs(r.width - w) < 2 && Math.abs(r.height - h) < 2) return;
        w = r.width; h = r.height;
        slope.draw();
        if (selected) { placeVals(BY[selected]); fitInside(); }
      });
      CX.ro.observe($("#c-slope", el));
    }
    $("#c-prev").addEventListener("click", () => step(-1));
    $("#c-next").addEventListener("click", () => step(1));

    // The comparison rows are made once and keep their segments, so
    // moving between countries tweens every bar to its new width.
    const cmp = $("#c-cmp", el);
    CX.cmp = ["country", "region", "continent", "abroad", "spain"].map((key, i) => {
      const row = document.createElement("div");
      row.className = "vrow";
      row.innerHTML = '<span class="vname">·</span>';
      const bar = vbar(i === 0 ? "is-thick" : "");
      row.appendChild(bar);
      cmp.appendChild(row);
      return { key, row, bar };
    });
    // The Year-3 values set over the country's own bar, in Ink.
    CX.vals = document.createElement("div");
    CX.vals.style.cssText = "position:relative;height:14px;margin:-2px 0 0;";
    cmp.insertBefore(CX.vals, cmp.firstChild);
  }

  // Values over the country's bar: Ink, set above the swatches so no
  // party colour has to carry text.
  function placeVals(c) {
    const tot = P7.reduce((s, k) => s + (c.now[k] || 0), 0) || 1;
    let acc = 0;
    const bb = CX.cmp[0].bar.getBoundingClientRect(), lb = CX.vals.parentNode.getBoundingClientRect();
    CX.vals.style.marginLeft = `${Math.max(0, bb.left - lb.left).toFixed(1)}px`;
    CX.vals.style.width = `${bb.width.toFixed(1)}px`;
    CX.vals.innerHTML = P7.map((k) => {
      const w = 100 * (c.now[k] || 0) / tot;
      const mid = acc + w / 2;
      acc += w;
      return w >= 6 ? `<span style="position:absolute;left:${mid.toFixed(2)}%;transform:translateX(-50%);font-size:11px;font-weight:700;color:var(--ink)">${f0(c.now[k])}</span>` : "";
    }).join("");
  }

  // On one screen the card has a fixed height: the Madrid comparison is
  // shown where it fits and left out where it would spill.
  function fitInside() {
    const ins = $("#c-inside");
    if (!ins) return;
    // What gives way, in order: the Madrid comparison, then the smallest
    // places they live, never fewer than two.
    const opt = [$(".mad", ins), ...$$(".live .lrow", ins).slice(2).reverse()].filter(Boolean);
    opt.forEach((n) => { n.hidden = false; });
    if (stacked.matches) return;
    for (const n of opt) {
      if (ins.scrollHeight <= ins.clientHeight + 1) break;
      n.hidden = true;
    }
  }

  function step(d) {
    const order = $$("#ov-rows .ba-row").map((b) => b.dataset.iso);
    const i = order.indexOf(selected);
    select(order[(i + d + order.length) % order.length]);
  }

  function show(iso) {
    const on = !!iso;
    viewAll.setAttribute("aria-hidden", String(on));
    viewCountry.setAttribute("aria-hidden", String(!on));
    viewAll.inert = on;
    viewCountry.inert = !on;
  }

  const stacked = matchMedia("(max-width: 1099px), (max-height: 699px)");
  function select(iso, fromLink) {
    selected = iso && BY[iso] ? iso : null;
    globe.select(selected);
    show(selected);
    if (selected) fill(BY[selected]);
    const want = selected ? `#${selected}` : "";
    if (location.hash !== want) history.replaceState(null, "", want || location.pathname + location.search);
    if (stacked.matches && !fromLink) $("#ba-panel").scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }

  let settle = 0;
  function fill(c) {
    const order = $$("#ov-rows .ba-row").map((b) => b.dataset.iso);
    $("#c-pos").textContent = `${order.indexOf(c.iso) + 1} / ${order.length}`;
    $("#c-name").textContent = cname(c);
    const reg = D.regions[c.region], con = D.continents[c.continent];
    $("#c-where").textContent = `${regName(reg, c.region)} · ${contName(c.continent)}`;
    const F = [
      [T("Interviews", "Entrevistas"), nf.format(c.n)],
      [T("Decided voters", "Decididos"), nf.format(c.decn)],
      [T("Naturalised", "Nacionalizados"), p0(c.adq)],
      [T("Mean age", "Edad media"), f0(c.age)],
      [T("Ideology", "Ideología"), c.ideo != null ? `${LG.num(c.ideo, 1)}<small>${T("of 10", "de 10")}</small>` : "·"],
      [T("Undecided", "Indecisos"), p0(c.ind)],
    ];
    $("#c-facts").innerHTML = F.map(([k, v]) => `<div><dt class="lbl">${k}</dt><dd class="fig">${v}</dd></div>`).join("");

    // From 23-J to now.
    const r = c.r23.vote, a = toBloc(c.halves.H1.vote), b = toBloc(c.halves.H2.vote);
    const sig = (k) => {
      const p1 = r[k] / 100, p2 = b[k] / 100, n1 = c.r23.n, n2 = c.halves.H2.decn;
      return Math.abs(p2 - p1) > 1.96 * Math.sqrt(DEFF * (p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2));
    };
    const mv = c.moves.slice(0, 2).filter((m) => Math.abs(m.d) >= 1);
    $("#c-slope-find").innerHTML = mv.length
      ? mv.map((m) => `<span style="color:${partyInk(m.b)}">${esc(BLOC[m.b].name)}</span> <b>${sg(m.d)}</b>`).join(", ") + T(" since 23-J", " desde el 23-J")
      : T("Almost where it stood at 23-J", "Casi donde estaba el 23-J");
    $("#c-slope-foot").innerHTML = T(
      `23-J: the vote recalled by the ${nf.format(c.r23.n)} who say they voted for a party (${p0(c.r23.couldNot)} could not vote then). Then and now: decided vote, n ${nf.format(c.halves.H1.decn)} and ${nf.format(c.halves.H2.decn)}. <b>Bold</b>: beyond sampling noise.`,
      `23-J: el voto que recuerdan los ${nf.format(c.r23.n)} que dicen haber votado a un partido (el ${p0(c.r23.couldNot)} no podía votar entonces). Antes y ahora: voto decidido, n ${nf.format(c.halves.H1.decn)} y ${nf.format(c.halves.H2.decn)}. En <b>negrita</b>: más allá del ruido muestral.`);
    slope.to({ r, a, b, sig: Object.fromEntries(BLOCS.map((k) => [k, sig(k)])), c });

    // Against its region and continent.
    const g = D.groups;
    const rows = {
      country: [cname(c), c.now, c.halves.H2.decn],
      region: [regName(reg, c.region), reg.halves.H2.vote, reg.halves.H2.decn],
      continent: [contName(c.continent), con.halves.H2.vote, con.halves.H2.decn],
      abroad: [T("All born abroad", "Todos los nacidos fuera"), g.abroad.halves.H2.vote, g.abroad.halves.H2.decn],
      spain: [T("Born in Spain", "Nacidos en España"), g.spain.halves.H2.vote, g.spain.halves.H2.decn],
    };
    CX.cmp.forEach(({ key, row, bar }) => {
      const [name, v, n] = rows[key];
      $(".vname", row).innerHTML = `${esc(name)}<small>n ${nf.format(n)}</small>`;
      setBar(bar, v, `${name}, ${nowLabel()}`);
    });
    placeVals(c);
    const gapR = P7.map((k) => ({ k, d: (c.now[k] || 0) - (reg.halves.H2.vote[k] || 0) })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0];
    const gapS = P7.map((k) => ({ k, d: (c.now[k] || 0) - (g.spain.halves.H2.vote[k] || 0) })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0];
    $("#c-cmp-find").innerHTML = `<span style="color:${partyInk(gapR.k)}">${esc(PARTY[gapR.k].name)}</span> <b>${sg(gapR.d)}</b> ${esc(against(regRef(reg, c.region)))}; <span style="color:${partyInk(gapS.k)}">${esc(PARTY[gapS.k].name)}</span> <b>${sg(gapS.d)}</b> ${T("against the Spain-born", "frente a los nacidos en España")}`;

    // Inside: who they are, and where they live.
    $("#c-inside-lbl").textContent = T(`Inside ${cname(c)}`, `${cname(c)}, por dentro`);
    const ins = $("#c-inside");
    ins.innerHTML = "";
    const prof = [];
    if (c.split.adq) prof.push([T("By status", "Por nacionalidad"), [[T("By descent", "De origen"), c.split.adq.origen], [T("Naturalised", "Nacionalizados"), c.split.adq.adquirida]]]);
    if (c.split.edad) prof.push([T("By age", "Por edad"), [[T("Under 45", "Menores de 45"), c.split.edad["<45"]], [T("45 and over", "45 o más"), c.split.edad["45+"]]]]);
    prof.forEach(([title, pairs]) => {
      const box = document.createElement("div");
      box.className = "pair";
      box.innerHTML = `<span class="lbl">${title}</span>`;
      pairs.forEach(([name, f]) => {
        if (!f) return;
        const row = document.createElement("div");
        row.className = "vrow";
        const ind = f.decn < D.meta.rules.indicative ? `<span class="tag">${T("indicative", "orientativo")}</span>` : "";
        row.innerHTML = `<span class="vname">${esc(name)}<small>n ${nf.format(f.decn)}</small>${ind}</span>`;
        const bar = vbar();
        row.appendChild(bar);
        box.appendChild(row);
        later(() => setBar(bar, f.vote, `${cname(c)}, ${lc(name)}`));
      });
      ins.appendChild(box);
    });
    const live = document.createElement("div");
    live.className = "live";
    const maxL = Math.max(...(c.live || []).map((x) => x[1]), 1);
    live.innerHTML = `<span class="lbl">${T("Where they live", "Dónde viven")}</span>` + (c.live || []).map(([code, v]) =>
      `<div class="lrow"><span>${esc(placeName(code))}</span><span class="lbar" style="width:0%" data-w="${(100 * v / maxL).toFixed(1)}"></span><span class="lv">${p0(v)}</span></div>`).join("");
    ins.appendChild(live);
    later(() => $$(".lbar", live).forEach((b) => { b.style.width = `${b.dataset.w}%`; }));
    if (c.mad && c.mad.decn >= 20) {
      const box = document.createElement("div");
      box.className = "pair mad";
      box.innerHTML = `<span class="lbl">${T("Those who live in Madrid", "Los que viven en Madrid")}</span>`;
      [[T(`All of ${cname(c)}`, "En toda España"), c.vote, c.decn], [T("Living in Madrid", "Viven en Madrid"), c.mad.vote, c.mad.decn]].forEach(([name, v, n]) => {
        const row = document.createElement("div");
        row.className = "vrow";
        const ind = n < D.meta.rules.indicative ? `<span class="tag">${T("indicative", "orientativo")}</span>` : "";
        row.innerHTML = `<span class="vname">${esc(name)}<small>n ${nf.format(n)}</small>${ind}</span>`;
        const bar = vbar();
        row.appendChild(bar);
        box.appendChild(row);
        later(() => setBar(bar, v, `${cname(c)}, ${lc(name)}`));
      });
      ins.appendChild(box);
    }
    fitInside();
    // Last, once every text on the screen is in: the comparison's heading
    // may have taken a second line from the slope's row. Checked again a
    // beat later, after the browser has laid the new texts out.
    slope.draw();
    fitInside();
    clearTimeout(settle);
    settle = setTimeout(() => { fitInside(); slope.draw(); }, 120);
  }

  /* ── The slope: 23-J, then each half of the window ─────────────── */

  const slope = (function () {
    let cur = null, target = null, t0 = 0, raf = 0, last = null;
    const mctx = document.createElement("canvas").getContext("2d");
    const host = () => $("#c-slope");

    function to(next) {
      target = next;
      if (!cur || still) { cur = clone(next); draw(); return; }
      // Redraw at once at the card's new size (the heading above may have
      // changed its number of lines), then tween the values.
      draw();
      last = clone(cur);
      t0 = performance.now();
      cancelAnimationFrame(raf);
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / 650);
        const e = 1 - Math.pow(1 - k, 3);
        ["r", "a", "b"].forEach((s) => BLOCS.forEach((b) => { cur[s][b] = last[s][b] + (target[s][b] - last[s][b]) * e; }));
        cur.sig = target.sig;
        cur.c = target.c;
        draw();
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    function clone(x) {
      return { r: { ...x.r }, a: { ...x.a }, b: { ...x.b }, sig: { ...x.sig }, c: x.c };
    }

    function draw() {
      const el = host();
      if (!el || !cur) return;
      // The chart takes the height the card has left, never more: a floor
      // here would push the last labels onto the note below.
      const W = Math.max(260, el.clientWidth), Hh = Math.max(96, el.clientHeight);
      // The right-hand column is measured, not guessed: the widest end
      // label, a gap, then the change, so a label never runs into its sign.
      const meas = (t, w = 700, px = 12) => { mctx.font = `${w} ${px}px Archivo, sans-serif`; return mctx.measureText(t).width; };
      const deltaW = Math.max(...BLOCS.map((k) => meas(sg(cur.b[k] - cur.r[k]), 700, 11.5))) + 2;
      let short = false;
      const labelOf = (k) => `${short && k === "sumar" ? "Sumar+Pod." : BLOC[k].name} ${f0(cur.b[k])}`;
      let right = 10 + Math.max(...BLOCS.map((k) => meas(labelOf(k)))) + 12 + deltaW;
      if (W - right - 34 < 150) { short = true; right = 10 + Math.max(...BLOCS.map((k) => meas(labelOf(k)))) + 12 + deltaW; }
      const L = 34, R = W - Math.ceil(right), TOP = 34, B = Hh - 8;
      const xs = [L, (L + R) / 2, R];
      const max = Math.max(...BLOCS.flatMap((k) => [cur.r[k], cur.a[k], cur.b[k]]));
      const yMax = Math.max(40, Math.ceil(max / 10) * 10);
      const y = (v) => B - (v / yMax) * (B - TOP);
      // The spans under each column are measured too: the fullest form
      // that leaves a gap on both sides of the middle one, then shorter.
      const half = (R - L) / 2, subW = (t) => meas(t, 500, 10);
      const rec = T("recalled", "recuerdo");
      const forms = [
        (h) => `${monShort(h[0])}–${monShort(h[1])}`,
        (h) => T(`to ${monShort(h[1])}`, `hasta ${monShort(h[1])}`),
        (h) => monShort(h[1]),
      ];
      const span = forms.find((f) => {
        const a = subW(f(H().H1)), b = subW(f(H().H2));
        return subW(rec) + a / 2 + 8 <= half && a / 2 + b + 8 <= half;
      }) || forms[2];
      const hd = [["23-J", rec], [T("Then", "Antes"), span(H().H1)], [T("Now", "Ahora"), span(H().H2)]];
      let s = "";
      xs.forEach((x, i) => {
        s += `<line class="tick" x1="${x}" x2="${x}" y1="${TOP - 6}" y2="${B}"/>`;
        s += `<text class="ax" x="${x}" y="11" text-anchor="${i === 0 ? "start" : i === 2 ? "end" : "middle"}">${hd[i][0]}</text>`;
        s += `<text class="ax-sub" x="${x}" y="24" text-anchor="${i === 0 ? "start" : i === 2 ? "end" : "middle"}">${hd[i][1]}</text>`;
      });
      // Right-hand labels, pushed apart so none overlaps.
      const labs = BLOCS.map((k) => ({ k, want: y(cur.b[k]) })).sort((p, q) => p.want - q.want);
      labs.forEach((l, i) => { l.y = l.want; if (i && l.y - labs[i - 1].y < 17) l.y = labs[i - 1].y + 17; });
      const over = labs.length ? labs[labs.length - 1].y - B : 0;
      if (over > 0) labs.forEach((l) => { l.y -= over; });
      const lefts = BLOCS.map((k) => ({ k, want: y(cur.r[k]) })).sort((p, q) => p.want - q.want);
      lefts.forEach((l, i) => { l.y = l.want; if (i && l.y - lefts[i - 1].y < 13) l.y = lefts[i - 1].y + 13; });
      // Both columns of labels stay inside the plot: what spreads past the
      // floor is lifted back as a block.
      const overL = lefts.length ? lefts[lefts.length - 1].y - B : 0;
      if (overL > 0) lefts.forEach((l) => { l.y -= overL; });
      BLOCS.forEach((k) => {
        const col = BLOC[k].color;
        const p = [[xs[0], y(cur.r[k])], [xs[1], y(cur.a[k])], [xs[2], y(cur.b[k])]];
        const lab = labs.find((l) => l.k === k), lf = lefts.find((l) => l.k === k);
        const d = cur.b[k] - cur.r[k];
        s += `<g class="bloc" data-b="${k}">` +
          `<path class="ln" d="M${p.map((q) => q.map((v) => v.toFixed(1)).join(",")).join("L")}" stroke="${col}"/>` +
          p.map((q, i) => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${i === 2 ? 4.5 : 3.2}" fill="${i === 2 ? col : "#fff"}" stroke="${col}" stroke-width="2"/>`).join("") +
          `<text class="lv" x="${xs[0] - 8}" y="${(lf.y + 4).toFixed(1)}" text-anchor="end">${f0(cur.r[k])}</text>` +
          `<text class="rv" x="${xs[2] + 10}" y="${(lab.y + 4).toFixed(1)}" fill="${partyInk(k)}">${esc(labelOf(k))}</text>` +
          `<text class="rd${cur.sig[k] ? " sig" : ""}" x="${W}" y="${(lab.y + 4).toFixed(1)}" text-anchor="end">${sg(d)}</text>` +
          `<path d="M${p.map((q) => q.join(",")).join("L")}" stroke="transparent" stroke-width="20" fill="none" style="pointer-events:stroke"/>` +
          `</g>`;
      });
      el.innerHTML = `<svg class="ba-svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${T("Vote by bloc: recalled at 23-J, then each half of the window", "Voto por bloques: recuerdo del 23-J y después cada mitad del periodo")}">${s}</svg>`;
      $$(".bloc", el).forEach((g) => {
        const k = g.dataset.b;
        g.addEventListener("pointerenter", () => $$(".bloc", el).forEach((o) => o.classList.toggle("is-dim", o !== g)));
        g.addEventListener("pointerleave", () => { $$(".bloc", el).forEach((o) => o.classList.remove("is-dim")); tip(null); });
        g.addEventListener("pointermove", (e) => {
          const sp = D.groups.spain, sr = sp.r23.vote[k], sn = toBloc(sp.halves.H2.vote)[k];
          tip(`<h4 style="color:${partyInk(k)}">${esc(BLOC[k].name)} · ${esc(cname(cur.c))}</h4><table>
            <tr><td>${T("23-J, recalled", "23-J, recuerdo")}</td><td>${p1(target.r[k])}</td></tr>
            <tr><td>${monShort(H().H1[0])} – ${monShort(H().H1[1])}</td><td>${p1(target.a[k])}</td></tr>
            <tr><td>${monShort(H().H2[0])} – ${monShort(H().H2[1])}</td><td>${p1(target.b[k])}</td></tr></table>
            <p>${T("Spain-born, same span", "Nacidos en España, mismo tramo")}: ${f0(sr)} → ${f0(sn)} (${sg(sn - sr)}).${target.sig[k]
              ? T(" This change is beyond sampling noise.", " Este cambio va más allá del ruido muestral.")
              : T(" This change is within sampling noise.", " Este cambio está dentro del ruido muestral.")}</p>`, e.clientX, e.clientY);
        });
      });
    }

    return { to, draw };
  })();

  /* ── The globe ──────────────────────────────────────────────────── */

  const globe = (function () {
    const cv = $("#ba-canvas");
    const box = $("#ba-globe");
    const pin = $("#ba-pin");
    const ctx = cv.getContext("2d");
    const RAD = Math.PI / 180;
    let dpr = 1, S = 0, R = 0, cx = 0, cy = 0;
    let lon0 = -35, lat0 = 18;              // degrees: the view's centre
    let vLon = 0, vLat = 0;                  // inertia, degrees per frame
    let drag = null, hovered = null, hoverFromList = false, sel = null;
    let tween = null, lastTouch = -1e9, lastT = performance.now(), dwell = 0;
    let N = 0, sinLat, cosLat, sinLon, cosLon, owner, dataIdx;
    const isoIndex = {};
    const arcs = {};
    const markers = [];
    const madrid = { lat: 0, lon: 0 };

    function init() {
      G.countries.forEach((c, i) => { isoIndex[c.iso] = i; });
      const d = G.dots;
      N = d.length / 3;
      sinLat = new Float32Array(N); cosLat = new Float32Array(N);
      sinLon = new Float32Array(N); cosLon = new Float32Array(N);
      owner = new Int16Array(N); dataIdx = new Int8Array(N);
      const dataSet = new Set(C.map((c) => isoIndex[c.iso]));
      const spain = isoIndex.ES;
      for (let i = 0; i < N; i++) {
        const la = d[3 * i] / 10 * RAD, lo = d[3 * i + 1] / 10 * RAD;
        sinLat[i] = Math.sin(la); cosLat[i] = Math.cos(la);
        sinLon[i] = Math.sin(lo); cosLon[i] = Math.cos(lo);
        owner[i] = d[3 * i + 2];
        dataIdx[i] = owner[i] === spain ? 2 : dataSet.has(owner[i]) ? 1 : 0;
      }
      [madrid.lat, madrid.lon] = G.madrid;
      C.forEach((c, i) => {
        const [la, lo] = G.centres[c.iso];
        markers.push({ iso: c.iso, lat: la, lon: lo, r: 3 + Math.sqrt(c.n) / 6.5, color: PARTY[c.lead].color, phase: (i * 0.137) % 1 });
        arcs[c.iso] = arc(la, lo, madrid.lat, madrid.lon);
      });
      size();
      new ResizeObserver(size).observe(box);
      wire();
      requestAnimationFrame(frame);
    }

    // Great-circle points from a country to Madrid, lifted in proportion
    // to their distance, as the build draws the hub plate.
    function arc(la1, lo1, la2, lo2, steps = 64) {
      const v = (la, lo) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)];
      const a = v(la1, lo1), b = v(la2, lo2);
      const om = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
      const lift = 0.05 + 0.24 * om / Math.PI;
      const out = [];
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const k1 = Math.sin((1 - f) * om) / Math.sin(om), k2 = Math.sin(f * om) / Math.sin(om);
        const p = [0, 1, 2].map((j) => k1 * a[j] + k2 * b[j]);
        out.push({ lat: Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD, lon: Math.atan2(p[1], p[0]) / RAD, h: 1 + lift * Math.sin(Math.PI * f) });
      }
      return out;
    }

    function size() {
      const w = box.clientWidth, h = box.clientHeight;
      S = Math.max(220, Math.floor(Math.min(w, h)));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = S * dpr; cv.height = S * dpr;
      cv.style.width = cv.style.height = `${S}px`;
      R = S * 0.43; cx = S / 2; cy = S * 0.47;
      draw();
    }

    function project(lat, lon, h = 1) {
      const sl = Math.sin(lat * RAD), cl = Math.cos(lat * RAD), dl = (lon - lon0) * RAD;
      const s0 = Math.sin(lat0 * RAD), c0 = Math.cos(lat0 * RAD);
      const x = cl * Math.sin(dl), y = c0 * sl - s0 * cl * Math.cos(dl), z = s0 * sl + c0 * cl * Math.cos(dl);
      return { x: cx + R * h * x, y: cy - R * h * y, z, out: h > 1 && (x * x + y * y) * h * h > 1 };
    }

    /* Frame: move, then draw. */
    function frame(now) {
      const dt = Math.min(64, now - lastT);
      lastT = now;
      if (tween) {
        const k = Math.min(1, (now - tween.t0) / tween.ms);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        lon0 = tween.lon0 + tween.dLon * e;
        lat0 = tween.lat0 + tween.dLat * e;
        if (k >= 1) tween = null;
      } else if (!drag) {
        if (Math.abs(vLon) > 0.002 || Math.abs(vLat) > 0.002) {
          lon0 += vLon; lat0 = clampLat(lat0 + vLat);
          vLon *= 0.94; vLat *= 0.94;
        } else if (!still && !sel && now - lastTouch > 2600) {
          lon0 += dt * 0.0045;  // the slow turn of an unasked globe
        }
      }
      draw(now);
      requestAnimationFrame(frame);
    }

    const clampLat = (v) => Math.max(-65, Math.min(65, v));

    /* Dots are batched by kind and depth so the canvas changes fill a
       handful of times a frame, not eleven thousand. */
    const BUCKETS = 4;
    let buf = null;
    function draw(now = performance.now()) {
      if (!S) return;
      if (!buf) buf = Array.from({ length: 3 * BUCKETS + 2 }, () => ({ xs: new Float32Array(N), ys: new Float32Array(N), n: 0 }));
      buf.forEach((b) => { b.n = 0; });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, S, S);

      // The floor under the globe: it rests on the page.
      ctx.save();
      ctx.translate(cx, cy + R * 1.07);
      ctx.scale(1, 0.1);
      const fl = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.85);
      fl.addColorStop(0, "rgba(16,24,40,0.13)");
      fl.addColorStop(0.45, "rgba(16,24,40,0.05)");
      fl.addColorStop(1, "rgba(16,24,40,0)");
      ctx.fillStyle = fl;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // The sphere: white, lit from above left.
      const sp = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      sp.addColorStop(0, "#ffffff");
      sp.addColorStop(0.75, "#fbfbfc");
      sp.addColorStop(1, "#eceef2");
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = sp; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(21,24,29,0.10)"; ctx.stroke();

      const s0 = Math.sin(lat0 * RAD), c0 = Math.cos(lat0 * RAD), sL = Math.sin(lon0 * RAD), cL = Math.cos(lon0 * RAD);
      const hi = hovered != null ? isoIndex[hovered] : -1, se = sel != null ? isoIndex[sel] : -1;
      for (let i = 0; i < N; i++) {
        const sd = sinLon[i] * cL - cosLon[i] * sL, cd = cosLon[i] * cL + sinLon[i] * sL;
        const z = s0 * sinLat[i] + c0 * cosLat[i] * cd;
        if (z <= 0.02) continue;
        const x = cx + R * cosLat[i] * sd, y = cy - R * (c0 * sinLat[i] - s0 * cosLat[i] * cd);
        let b;
        if (owner[i] === se) b = 3 * BUCKETS;
        else if (owner[i] === hi) b = 3 * BUCKETS + 1;
        else b = dataIdx[i] * BUCKETS + Math.min(BUCKETS - 1, Math.floor(z * BUCKETS));
        const q = buf[b];
        q.xs[q.n] = x; q.ys[q.n] = y; q.n++;
      }
      const k = R / 250;
      const paint = (q, size, style) => {
        if (!q.n) return;
        ctx.fillStyle = style;
        const h = size / 2;
        for (let j = 0; j < q.n; j++) ctx.fillRect(q.xs[j] - h, q.ys[j] - h, size, size);
      };
      for (let z = 0; z < BUCKETS; z++) {
        const f = (z + 0.5) / BUCKETS;
        paint(buf[z], 1.55 * k, `rgba(21,24,29,${(0.07 + 0.17 * f).toFixed(3)})`);
        paint(buf[BUCKETS + z], 2.0 * k, `rgba(21,24,29,${(0.28 + 0.42 * f).toFixed(3)})`);
        paint(buf[2 * BUCKETS + z], 2.0 * k, `rgba(21,24,29,${(0.45 + 0.5 * f).toFixed(3)})`);
      }
      paint(buf[3 * BUCKETS + 1], 2.3 * k, "rgba(21,24,29,0.85)");
      paint(buf[3 * BUCKETS], 2.5 * k, "#15181d");

      // Arcs to Madrid: the chosen one last, in Ink.
      const order = markers.slice().sort((a, b) => (a.iso === sel) - (b.iso === sel) || (a.iso === hovered) - (b.iso === hovered));
      order.forEach((m) => {
        const on = m.iso === sel, hot = m.iso === hovered;
        const pts = arcs[m.iso].map((p) => project(p.lat, p.lon, p.h));
        ctx.beginPath();
        let pen = false;
        for (const p of pts) {
          const vis = p.z > 0 || p.out;
          if (vis && !pen) { ctx.moveTo(p.x, p.y); pen = true; } else if (vis) ctx.lineTo(p.x, p.y); else pen = false;
        }
        ctx.lineWidth = on ? 2.2 : hot ? 1.6 : 1;
        ctx.strokeStyle = on ? "#15181d" : hot ? "rgba(21,24,29,0.55)" : sel ? "rgba(21,24,29,0.10)" : "rgba(21,24,29,0.2)";
        ctx.stroke();
        if (!still) {
          const period = on ? 2200 : 4200;
          const t = ((now / period) + m.phase) % 1;
          const p = pts[Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)))];
          if (p.z > 0 || p.out) {
            ctx.beginPath(); ctx.arc(p.x, p.y, on ? 3.4 : 1.7, 0, Math.PI * 2);
            ctx.fillStyle = on ? "#15181d" : sel ? "rgba(21,24,29,0.18)" : "rgba(21,24,29,0.4)";
            ctx.fill();
            if (on) { ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke(); }
          }
        }
      });

      // Madrid: where every arc lands.
      const md = project(madrid.lat, madrid.lon);
      if (md.z > 0) {
        ctx.beginPath(); ctx.arc(md.x, md.y, 5.5 * Math.max(0.8, k), 0, Math.PI * 2);
        ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = "#15181d"; ctx.stroke();
        ctx.font = `700 ${Math.round(11 * Math.max(0.9, k))}px Archivo, sans-serif`;
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineJoin = "round";
        ctx.textAlign = "right";
        ctx.strokeText("Madrid", md.x - 10, md.y + 4); ctx.fillStyle = "#15181d"; ctx.fillText("Madrid", md.x - 10, md.y + 4);
        ctx.textAlign = "left";
      }

      // Markers: the party each country's Spaniards lead with now.
      markers.forEach((m) => { m.p = project(m.lat, m.lon); });
      markers.slice().sort((a, b) => (a.iso === sel) - (b.iso === sel)).forEach((m) => {
        const p = m.p;
        if (p.z <= 0.05) return;
        const a = Math.min(1, (p.z - 0.05) / 0.25);
        ctx.globalAlpha = a;
        const r = m.r * Math.max(0.75, k);
        if (m.iso === sel || m.iso === hovered) {
          ctx.beginPath(); ctx.arc(p.x, p.y, r + 4.5, 0, Math.PI * 2);
          ctx.lineWidth = m.iso === sel ? 2.2 : 1.4; ctx.strokeStyle = "#15181d"; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = m.color; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
        ctx.globalAlpha = 1;
      });

      placePin();
    }

    // The name over the globe, in HTML so it is set, not painted.
    function placePin() {
      const iso = hovered || sel;
      const m = markers.find((x) => x.iso === iso);
      if (!m || !m.p || m.p.z <= 0.05) { pin.classList.remove("is-on"); return; }
      const c = BY[iso];
      const ox = cv.offsetLeft, oy = cv.offsetTop;
      const r = m.r * Math.max(0.75, R / 250);
      const md = project(madrid.lat, madrid.lon);
      const below = md.z > 0 && Math.abs(md.x - m.p.x) < 90 && md.y < m.p.y && m.p.y - md.y < 70;
      pin.style.left = `${ox + m.p.x}px`;
      pin.style.top = `${oy + m.p.y + (below ? r : -r)}px`;
      pin.classList.toggle("is-below", below);
      if (pin.dataset.iso !== iso) {
        pin.innerHTML = `${esc(cname(c))}<small>${nf.format(c.n)} ${T("interviews", "entrevistas")}</small>`;
        pin.dataset.iso = iso;
      }
      pin.classList.add("is-on");
    }

    /* Which country is under the pointer: a marker first, then any dot
       of a country on the page. */
    function hit(px, py) {
      let best = null, bd = Infinity;
      markers.forEach((m) => {
        if (!m.p || m.p.z <= 0.05) return;
        const d = Math.hypot(m.p.x - px, m.p.y - py);
        const r = m.r * Math.max(0.75, R / 250) + 7;
        if (d < r && d < bd) { bd = d; best = m.iso; }
      });
      if (best) return best;
      const s0 = Math.sin(lat0 * RAD), c0 = Math.cos(lat0 * RAD), sL = Math.sin(lon0 * RAD), cL = Math.cos(lon0 * RAD);
      let bi = -1;
      bd = 7;
      for (let i = 0; i < N; i++) {
        if (dataIdx[i] !== 1) continue;
        const sd = sinLon[i] * cL - cosLon[i] * sL, cd = cosLon[i] * cL + sinLon[i] * sL;
        const z = s0 * sinLat[i] + c0 * cosLat[i] * cd;
        if (z <= 0.05) continue;
        const d = Math.hypot(cx + R * cosLat[i] * sd - px, cy - R * (c0 * sinLat[i] - s0 * cosLat[i] * cd) - py);
        if (d < bd) { bd = d; bi = i; }
      }
      return bi >= 0 ? G.countries[owner[bi]].iso : null;
    }

    function local(e) {
      const r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    }

    function wire() {
      cv.addEventListener("pointerdown", (e) => {
        cv.setPointerCapture(e.pointerId);
        drag = { x: e.clientX, y: e.clientY, moved: 0, lx: e.clientX, ly: e.clientY };
        tween = null; vLon = vLat = 0; lastTouch = performance.now();
      });
      cv.addEventListener("pointermove", (e) => {
        if (drag) {
          const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
          drag.lx = e.clientX; drag.ly = e.clientY;
          drag.moved += Math.abs(dx) + Math.abs(dy);
          const f = 57.3 / R * 0.9;
          lon0 += -dx * f; lat0 = clampLat(lat0 + dy * f);
          // Inertia keeps the hand's speed, capped: a flick turns the
          // world a little further, never all the way round.
          vLon = Math.max(-3, Math.min(3, -dx * f)); vLat = Math.max(-2, Math.min(2, dy * f));
          lastTouch = performance.now();
          return;
        }
        const [px, py] = local(e);
        const iso = hit(px, py);
        hoverFromList = false;
        setHover(iso);
        cv.classList.toggle("is-hot", !!iso);
        const c = iso && BY[iso];
        if (c) tip(`<h4>${esc(cname(c))}</h4><table><tr><td>${T("Leads now", "Lidera hoy")}</td><td style="color:${partyInk(c.lead)}">${esc(PARTY[c.lead].name)} ${p0(c.now[c.lead])}</td></tr><tr><td>${T("Interviews", "Entrevistas")}</td><td>${nf.format(c.n)}</td></tr></table><p>${c.iso === sel ? T("Selected.", "Seleccionado.") : T("Click to read.", "Pulsa para leer.")}</p>`, e.clientX, e.clientY);
        else tip(null);
      });
      cv.addEventListener("pointerup", (e) => {
        if (!drag) return;
        const clicked = drag.moved < 6;
        drag = null;
        lastTouch = performance.now();
        if (clicked) {
          vLon = vLat = 0;
          const [px, py] = local(e);
          const iso = hit(px, py);
          if (iso) select(iso);
        }
      });
      cv.addEventListener("pointercancel", () => { drag = null; });
      cv.addEventListener("pointerleave", () => { if (!hoverFromList) setHover(null); cv.classList.remove("is-hot"); tip(null); });
      cv.addEventListener("keydown", (e) => {
        const step = e.shiftKey ? 30 : 12;
        const map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step / 2], ArrowDown: [0, -step / 2] };
        if (!map[e.key]) return;
        e.preventDefault();
        lastTouch = performance.now();
        turnTo(lon0 + map[e.key][0], clampLat(lat0 + map[e.key][1]), 380);
      });
    }

    function setHover(iso) {
      if (hovered === iso) return;
      hovered = iso;
      $$(".ba-row").forEach((b) => b.classList.toggle("is-hot", b.dataset.iso === iso));
    }

    function turnTo(lon, lat, ms = 1100) {
      let dLon = ((lon - lon0 + 540) % 360) - 180;
      if (still) { lon0 += dLon; lat0 = lat; return; }
      tween = { t0: performance.now(), ms, lon0, lat0, dLon, dLat: lat - lat0 };
    }

    // Frame the country and Madrid together: the view turns to the
    // great-circle midpoint, so the whole arc is in sight.
    function frameOn(iso) {
      const [la, lo] = G.centres[iso];
      const v = (a, o) => [Math.cos(a * RAD) * Math.cos(o * RAD), Math.cos(a * RAD) * Math.sin(o * RAD), Math.sin(a * RAD)];
      const p = v(la, lo), q = v(madrid.lat, madrid.lon);
      const m = [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
      const n = Math.hypot(...m) || 1;
      turnTo(Math.atan2(m[1] / n, m[0] / n) / RAD, clampLat(Math.asin(m[2] / n) / RAD));
    }

    return {
      init,
      // The pin is set once per country; a new language sets it again.
      relabel() { pin.dataset.iso = ""; placePin(); },
      // The canvas holds its box open at its old size; let go of it, so
      // the box can be measured at the size the column now leaves it.
      refit() { cv.style.width = cv.style.height = "0px"; size(); },
      select(iso) {
        sel = iso;
        vLon = vLat = 0;
        if (iso) frameOn(iso);
        else lastTouch = performance.now() - 1500;
      },
      hover(iso, fromList) {
        hoverFromList = !!fromList && !!iso;
        setHover(iso);
        clearTimeout(dwell);
        // Resting on a row turns the world to that country, so a marker
        // at the edge of the sphere (Europe's cluster) comes to the front.
        if (iso && fromList && !sel) dwell = setTimeout(() => { lastTouch = performance.now(); frameOn(iso); }, 260);
      },
    };
  })();
})();
