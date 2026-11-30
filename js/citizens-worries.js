/* ──────────────────────────────────────────────────────────────────
   Citizen's Worries · from 23-J to 29-N.

   Draws the whole reading from one snapshot,
   data/spain/worries-23j-29n.json, written by build/worries_29n.py
   from the Observatorio's corrected CIS microdata. Nothing on the page
   is typed by hand: the headlines are rules over the data, so a
   rebuilt snapshot cannot leave a stale sentence behind.

   One idea holds the four figures together: a worry can be followed.
   The followed worry is Ink in every figure at once; hovering a worry
   anywhere previews it everywhere; clicking one, or a chip in the
   row that docks under the top edge, makes it the one followed. Every
   mark that belongs to a worry carries data-k, and following is only
   ever a class toggle (.is-on), never a redraw.

   English and Spanish (js/sp-i18n.js). The snapshot carries each
   worry's Spanish in an `es` block; localise() points the display
   fields (names, years, months, electorates) at the active language,
   and every rule-written sentence has a template per language, with
   Spanish agreeing in gender and number with the worry it names.
   Switching redraws the words and the figures and keeps the worry
   being followed.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const DATA = "../data/spain/worries-23j-29n.json";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* The electorates, by vote intention today, in the order the split
     index stacks them: the left, the right, then those who belong to
     no party. Party colours are the ones data/spain/surveys-29n.json
     carries, so a party looks the same on both readings. */
  const GROUPS = {
    podemos: { color: "#7B2D8E", en: { name: "Podemos", voters: "Podemos voters" }, es: { name: "Podemos", voters: "Votantes de Podemos" } },
    sumar: { color: "#D63384", en: { name: "Sumar", voters: "Sumar voters" }, es: { name: "Sumar", voters: "Votantes de Sumar" } },
    psoe: { color: "#D62B2B", en: { name: "PSOE", voters: "PSOE voters" }, es: { name: "PSOE", voters: "Votantes del PSOE" } },
    pp: { color: "#1C7CD6", en: { name: "PP", voters: "PP voters" }, es: { name: "PP", voters: "Votantes del PP" } },
    vox: { color: "#63B22F", en: { name: "VOX", voters: "VOX voters" }, es: { name: "VOX", voters: "Votantes de VOX" } },
    salf: { color: "#333333", en: { name: "SALF", voters: "SALF voters" }, es: { name: "SALF", voters: "Votantes de SALF" } },
    otros: { color: "#8A929E", en: { name: "Other parties", voters: "Voters of other parties", run: "other parties" }, es: { name: "Otros partidos", voters: "Votantes de otros partidos", run: "otros partidos" } },
    abs: { color: "#AEB5BF", en: { name: "Would not vote", voters: "Those who would not vote", run: "non-voters" }, es: { name: "No votaría", voters: "Quienes no votarían", run: "abstencionistas" } },
    ind: { color: "#CDD2D9", en: { name: "Undecided", voters: "The undecided", run: "the undecided" }, es: { name: "Indecisos", voters: "Los indecisos", run: "indecisos" } },
  };

  /* How each worry reads inside a sentence. */
  const RUN = {
    "7": "housing", "8": "the economy", "18": "immigration", "24": "the Government",
    "9": "job quality", "51": "politics in general", "11": "corruption", "6": "healthcare",
    "1": "unemployment", "13": "politicians' conduct", "20": "young people's prospects",
    "52": "extremism", "22": "education", "3": "crime",
  };
  /* In Spanish the worry carries its article, and its gender and number
     (f, m, fp, mp), because the sentence has to agree with it. */
  const RUN_ES = {
    "7": ["la vivienda", "f"], "8": ["la economía", "f"], "18": ["la inmigración", "f"],
    "24": ["el Gobierno", "m"], "9": ["la calidad del empleo", "f"], "51": ["la política en general", "f"],
    "11": ["la corrupción", "f"], "6": ["la sanidad", "f"], "1": ["el paro", "m"],
    "13": ["la conducta de los políticos", "f"], "20": ["la falta de oportunidades para los jóvenes", "f"],
    "52": ["los extremismos", "mp"], "22": ["la educación", "f"], "3": ["la inseguridad", "f"],
  };

  const YEAR = {};  // filled by localise()
  const YEAR_L = { en: { P1: "Year 1", P2: "Year 2", P3: "Year 3" }, es: { P1: "Año 1", P2: "Año 2", P3: "Año 3" } };
  const PERIODS = ["P1", "P2", "P3"];
  const ORDINAL = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth",
    "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth"];
  // Spanish ordinals before a masculine noun ("del tercer puesto").
  const ORD_ES = ["primer", "segundo", "tercer", "cuarto", "quinto", "sexto", "séptimo", "octavo",
    "noveno", "décimo", "undécimo", "duodécimo", "decimotercer", "decimocuarto"];
  const MONTHS = [];  // filled by localise()
  const MONTHS_L = {
    en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"],
  };
  const AGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
  const AGE_LABEL = ["18–24", "25–34", "35–44", "45–54", "55–64", "65+"];
  const AGE_ES = { "18–24": "de 18 a 24 años", "25–34": "de 25 a 34 años", "35–44": "de 35 a 44 años",
    "45–54": "de 45 a 54 años", "55–64": "de 55 a 64 años", "65+": "de 65 años o más" };
  const FAMILIES = {}, FAMILY = {};  // filled by localise()
  const FAMILIES_L = {
    en: { barometro: "barometers", monografico: "monographic studies", icc: "ICC studies", electoral_nac: "pre-electoral studies" },
    es: { barometro: "barómetros", monografico: "estudios monográficos", icc: "estudios ICC", electoral_nac: "estudios preelectorales" },
  };
  const FAMILY_L = {
    en: { barometro: "Barometer", monografico: "Monographic study", icc: "ICC", electoral_nac: "Pre-electoral" },
    es: { barometro: "Barómetro", monografico: "Estudio monográfico", icc: "ICC", electoral_nac: "Preelectoral" },
  };
  const DEFF = 2; // the Observatorio's design effect for "beyond the noise"

  let D = null;
  let W = [];            // the worries, ranked by Year 3
  let BY = {};           // k -> worry
  let focus = null;
  let preview = null;
  const charts = [];
  const tips = new Map();
  let tipSeq = 0;
  let pressingChart = null;
  let stripChart = null;
  const T = (en, es) => SPL.t(en, es);

  const mount = $("#cw");
  if (!mount) return;

  fetch(DATA)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} on ${DATA}`);
      return r.json();
    })
    .then(start)
    .catch((err) => {
      console.error("citizens-worries:", err);
      const s = document.createElement("p");
      s.className = "cw-fail";
      s.innerHTML = T("This reading could not load its data", "Esta lectura no ha podido cargar sus datos") + " (<code>data/spain/worries-23j-29n.json</code>).";
      mount.appendChild(s);
    });

  /* ── Formatting ─────────────────────────────────────────────────── */

  // Every figure goes through the language's own format: a decimal
  // comma and "31,7 %" in Spanish, "31.7%" in English.
  const nfmt = (n) => SPL.num(n, 0);
  const f0 = (v) => (v == null || isNaN(v) ? "·" : SPL.num(Math.round(v), 0));
  const f1 = (v) => (v == null || isNaN(v) ? "·" : SPL.num(Math.round(v * 10) / 10, 1));
  const sg = (v, d = 1) => (v == null || isNaN(v) ? "·" : SPL.signed(Math.round(v * 10 ** d) / 10 ** d, d));
  const pc = (v, d = 0) => (v == null || isNaN(v) ? "·" : (d ? f1(v) : f0(v)) + (SPL.es ? "\u00a0%" : "%"));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const mon = (ym) => `${MONTHS[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
  const day = (iso) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
  // "a, b and c" / "a, b y c", and Spanish "e" before an i- sound.
  const list = (xs) => {
    if (xs.length < 2) return xs.join("");
    const last = xs[xs.length - 1];
    const bare = String(last).replace(/<[^>]+>/g, "").trim();
    const and = !SPL.es ? " and " : /^(i|hi)(?!e)/i.test(bare) ? " e " : " y ";
    return `${xs.slice(0, -1).join(", ")}${and}${last}`;
  };
  // The CIS's own category, which is Spanish: quoted as such in English.
  const cisTag = (w) => (SPL.es ? esc(w.cis) : `CIS: \u201c${esc(w.cis)}\u201d`);
  const run = (w) => (SPL.es ? (RUN_ES[w.k] || [w.short.toLowerCase()])[0] : RUN[w.k] || w.short.toLowerCase());
  // Spanish agreement: pv(w, "pasó", "pasaron") picks the verb for the worry.
  const plural = (w) => /p$/.test((RUN_ES[w.k] || ["", "f"])[1]);
  const pv = (w, one, many) => (plural(w) ? many : one);

  /* ── Language ───────────────────────────────────────────────────── */

  // Point every display field at the active language. Worries keep
  // their English under .en, so either can be restored.
  function localise() {
    const L = SPL.es ? "es" : "en";
    W.forEach((w) => {
      if (!w.en) w.en = { name: w.name, short: w.short };
      const src = L === "es" && w.es ? w.es : w.en;
      w.name = src.name;
      w.short = src.short;
    });
    Object.values(GROUPS).forEach((g) => Object.assign(g, { run: undefined }, g[L]));
    Object.assign(YEAR, YEAR_L[L]);
    MONTHS.splice(0, 12, ...MONTHS_L[L]);
    Object.assign(FAMILIES, FAMILIES_L[L]);
    Object.assign(FAMILY, FAMILY_L[L]);
  }

  // Everything the script drew, drawn again in the new language. The
  // followed worry, open tables and the scroll position stay put.
  function relocalise() {
    localise();
    hideTip();
    tips.clear();
    chips();
    texts();
    if (stripChart) stripChart.redraw(true);
    charts.forEach((c) => c.redraw(true));
    tables();
    method();
    apply();
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  // SVG as a string. Numbers are rounded so the markup stays small.
  function el(tag, at, inner) {
    let a = "";
    for (const [k, v] of Object.entries(at || {})) {
      if (v == null || v === false) continue;
      a += ` ${k}="${typeof v === "number" ? Math.round(v * 100) / 100 : esc(v)}"`;
    }
    return inner == null ? `<${tag}${a}/>` : `<${tag}${a}>${inner}</${tag}>`;
  }

  function tip(html) {
    const id = "t" + ++tipSeq;
    tips.set(id, html);
    return id;
  }

  /* ── Colour: the Darkened Ink Rule ──────────────────────────────── */

  // A party's colour is not negotiable as a mark, but several land
  // near 2.6:1 as small text. Letters take the same hue stepped down
  // until it clears 4.5:1 on white, the method js/surveys-29n.js uses.
  const inkCache = new Map();
  function ink(hexColor) {
    if (inkCache.has(hexColor)) return inkCache.get(hexColor);
    const rgb = hexRgb(hexColor);
    let out = hexColor;
    if (rgb) {
      for (let k = 0; k <= 18; k++) {
        const c = rgb.map((v) => Math.round(v * (1 - k * 0.05)));
        if (contrast(c, [255, 255, 255]) >= 4.5) {
          out = "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
          break;
        }
      }
    }
    inkCache.set(hexColor, out);
    return out;
  }
  function hexRgb(s) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(s).trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lum(c) {
    const [r, g, b] = c.map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a, b) {
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  const groupInk = (g) => (["otros", "abs", "ind"].includes(g) ? "#434b58" : ink(GROUPS[g].color));
  const gname = (g, inSentence) => (inSentence && GROUPS[g].run ? GROUPS[g].run : GROUPS[g].name);
  const gTag = (g, inSentence) => `<b style="color:${groupInk(g)}">${esc(gname(g, inSentence))}</b>`;

  /* ── Text measuring, for labels that must not collide ──────────── */

  const ctx = document.createElement("canvas").getContext("2d");
  function textW(s, size = 11, weight = 500) {
    ctx.font = `${weight} ${size}px Archivo, -apple-system, "Segoe UI", sans-serif`;
    return ctx.measureText(s).width;
  }

  /* ── Time ───────────────────────────────────────────────────────── */

  const ms = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, iso.length > 7 ? +iso.slice(8, 10) : 1);
  const mIndex = (iso) => {
    const y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1, d = iso.length > 7 ? +iso.slice(8, 10) : 1;
    return y * 12 + m + (d - 1) / 30.5;
  };
  function addMonths(ym, k) {
    const n = +ym.slice(0, 4) * 12 + (+ym.slice(5, 7) - 1) + k;
    return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
  }

  // The three years by rule, not by which months happened to have a
  // study: Year 1 is fixed; Year 3 is the twelve months that end with
  // the latest study; Year 2 is what lies between.
  function years() {
    const r = D.meta.rules;
    const last = D.meta.latest.inicio.slice(0, 7);
    const y3 = addMonths(last, -(r.monthsYear3 - 1));
    return {
      P1: { from: r.year1[0], to: r.year1[1] },
      P2: { from: addMonths(r.year1[1], 1), to: addMonths(y3, -1) },
      P3: { from: y3, to: last },
    };
  }

  /* ── Start ──────────────────────────────────────────────────────── */

  function start(data) {
    D = data;
    W = D.worries.slice().sort((a, b) => b.share.P3 - a.share.P3);
    W.forEach((w) => { BY[w.k] = w; });
    focus = W[0].k;
    D.Y = years();
    localise();

    paintIcons();
    ["agenda", "whose", "pressing", "who"].forEach((id) => {
      const head = $(`#${id} .cw-head`);
      if (head) head.insertAdjacentHTML("beforeend", `<div class="cw-now" data-now="${id}"></div>`);
    });
    chips();
    texts();
    strip();
    pressingChart = pressing();
    charts.push(agenda(), series(), whose(), pressingChart, age(), born());
    tables();
    method();
    charts.forEach(watch);
    wire();
    apply();
    dock();

    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => charts.forEach((c) => c.redraw(true)));
    SPL.on(relocalise);
  }

  /* ── Following a worry ─────────────────────────────────────────── */

  function chips() {
    const host = $("#cw-chips");
    const left = host.scrollLeft;
    host.innerHTML = W.map((w) => `<button type="button" class="cw-chip" data-chip="${esc(w.k)}" aria-pressed="false">${esc(w.short)}</button>`).join("");
    host.scrollLeft = left;
    if (host.__wired) return;
    host.__wired = true;
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-chip]");
      if (b) setFocus(b.dataset.chip);
    });
  }

  function setFocus(k) {
    if (!BY[k]) return;
    focus = k;
    preview = null;
    // The scatter places its labels around the followed worry first.
    if (pressingChart) pressingChart.redraw(true);
    apply();
    const chip = $(`[data-chip="${CSS.escape(k)}"]`);
    const host = $("#cw-chips");
    if (chip && host) {
      const l = chip.offsetLeft - host.offsetLeft;
      if (l < host.scrollLeft || l + chip.offsetWidth > host.scrollLeft + host.clientWidth - 24) {
        host.scrollTo({ left: Math.max(0, l - 24), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
    }
  }

  function setPreview(k) {
    const next = k && BY[k] ? k : null;
    if (next === preview) return;
    preview = next;
    apply();
  }

  function apply() {
    const on = preview || focus;
    $$("[data-k]").forEach((n) => n.classList.toggle("is-on", n.dataset.k === on));
    // A followed line is drawn last, so nothing crosses over it.
    $$(".raise.is-on").forEach((n) => n.parentNode.appendChild(n));
    $$("[data-chip]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.chip === focus));
      b.classList.toggle("is-preview", b.dataset.chip === preview);
    });
    nows(on);
  }

  /* ── The followed worry, beside each finding ───────────────────── */

  // Each section head carries the followed worry's own figure for that
  // section, so following reaches the words as well as the marks.
  function nows(k) {
    const w = BY[k];
    if (!w) return;
    const v = verdict(w);
    const c = w.concentration;
    const rank = (P) => W.slice().sort((a, b) => b.share[P] - a.share[P]).findIndex((q) => q.k === k);
    const ages = AGES.map((a, i) => ({ a: AGE_LABEL[i], v: w.age ? w.age[a] : null })).filter((d) => d.v != null);
    const hi = ages.reduce((m, d) => (d.v > m.v ? d : m), ages[0]);
    const lo = ages.reduce((m, d) => (d.v < m.v ? d : m), ages[0]);
    const at = (d) => (SPL.es ? `${pc(d.v)} ${AGE_ES[d.a]}` : `${pc(d.v)} at ${d.a}`);
    const blocks = {
      agenda: [`${w.short} · ${T("Year 1 to Year 3", "del Año 1 al Año 3")}`, `${pc(w.share.P1)} → ${pc(w.share.P3)}`,
        SPL.es ? `Del puesto ${rank("P1") + 1} al ${rank("P3") + 1}, de ${W.length} preocupaciones`
          : `${cap(ORDINAL[rank("P1")])} to ${ORDINAL[rank("P3")]} of ${W.length} worries`],
      whose: [`${w.short} · ${T("partisanship, D", "partidismo, D")}`, `${f0(c.P1.D)} → ${f0(c.P3.D)}`, whereHTML(v)],
      pressing: [`${w.short} · ${YEAR.P3}`, `${pc(w.share.P3)} · D ${f0(c.P3.D)}`,
        SPL.es ? `${sg(w.share.P3 - w.share.P1, 0)} pt de menciones y ${sg(c.P3.D - c.P1.D, 0)} de D desde el Año 1`
          : `${sg(w.share.P3 - w.share.P1, 0)} pt named, ${sg(c.P3.D - c.P1.D, 0)} D since Year 1`],
      who: [`${w.short} · ${T("by age, Year 3", "por edad, Año 3")}`, hi ? at(hi) : "·",
        `${lo ? at(lo) : ""}${w.born.abroad != null ? ` · ${T("born abroad", "nacidos fuera")} ${sg(w.born.abroad - w.born.spain)} pt` : ""}`],
    };
    $$("[data-now]").forEach((n) => {
      const b = blocks[n.dataset.now];
      if (!b) return;
      n.innerHTML = `<span class="now-k">${esc(b[0])}</span><b class="now-fig">${esc(b[1])}</b><span class="now-sub">${b[2]}</span>`;
    });
  }

  // Where a worry is growing, fading or mostly found, its electorates
  // in their own colours. Spanish names an electorate through its
  // voters ("votantes de VOX y del PP"), English by the party.
  const DEL = { pp: "del ", psoe: "del " };
  function electorates(gs, tagged) {
    const nm = (g) => (tagged ? gTag(g, true) : esc(gname(g, true)));
    if (!SPL.es) return list(gs.map(nm));
    const parties = gs.filter((g) => g !== "abs" && g !== "ind");
    const parts = [];
    if (parties.length) parts.push("votantes " + list(parties.map((g) => (DEL[g] || "de ") + nm(g))));
    gs.filter((g) => g === "abs" || g === "ind").forEach((g) => parts.push(nm(g)));
    return list(parts);
  }
  function whereHTML(v) {
    const lead = v.dir > 0 ? T("Growing in", "Crece entre") : v.dir < 0 ? T("Fading in", "Cede entre") : T("Mostly", "Sobre todo entre");
    return `${lead} ${electorates(v.where, true)}`;
  }

  // The follow row lifts a hairline once it is docked.
  function dock() {
    const bar = $("#cw-follow");
    if (!bar || !("IntersectionObserver" in window)) return;
    const s = document.createElement("div");
    s.style.height = "1px";
    s.setAttribute("aria-hidden", "true");
    bar.parentNode.insertBefore(s, bar);
    new IntersectionObserver(([e]) => bar.classList.toggle("is-stuck", !e.isIntersecting), { threshold: 0 }).observe(s);
  }

  /* ── Pointer: preview, follow, tooltip ─────────────────────────── */

  const tipEl = $("#cw-tip");
  function showTip(id, x, y) {
    const html = tips.get(id);
    if (!html) return hideTip();
    if (tipEl.dataset.id !== id) {
      tipEl.innerHTML = html;
      tipEl.dataset.id = id;
    }
    tipEl.hidden = false;
    const r = tipEl.getBoundingClientRect();
    let left = x + 16, top = y + 16;
    if (left + r.width > innerWidth - 10) left = Math.max(10, x - r.width - 16);
    if (top + r.height > innerHeight - 10) top = Math.max(10, y - r.height - 16);
    tipEl.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }
  function hideTip() {
    tipEl.hidden = true;
    tipEl.dataset.id = "";
  }

  function wire() {
    const hosts = $$(".cw-fig, #cw-strip");
    hosts.forEach((h) => {
      h.addEventListener("pointermove", (e) => {
        const kEl = e.target.closest("[data-k]");
        setPreview(kEl ? kEl.dataset.k : null);
        const tEl = e.target.closest("[data-tip]");
        if (tEl) showTip(tEl.dataset.tip, e.clientX, e.clientY);
        else if (!h.__cross) hideTip();
      });
      h.addEventListener("pointerleave", () => {
        setPreview(null);
        hideTip();
      });
      h.addEventListener("click", (e) => {
        const kEl = e.target.closest("[data-k]");
        if (kEl) setFocus(kEl.dataset.k);
        // A finger has no hover: a tap shows what a pointer would.
        const tEl = e.target.closest("[data-tip]");
        if (tEl && e.pointerType && e.pointerType !== "mouse") showTip(tEl.dataset.tip, e.clientX, e.clientY);
      });
    });
    addEventListener("scroll", hideTip, { passive: true });
  }

  /* ── Responsive drawing ────────────────────────────────────────── */

  function watch(c) {
    if (!("ResizeObserver" in window)) return;
    new ResizeObserver(() => c.redraw()).observe(c.host);
  }

  function chart(host, draw) {
    const c = { host, w: 0 };
    c.redraw = (force) => {
      const w = Math.floor(host.clientWidth);
      if (!w || (!force && Math.abs(w - c.w) < 3)) return;
      c.w = w;
      draw(w);
      apply();
    };
    c.redraw(true);
    return c;
  }

  // The agenda's single authored moment plays once, when it is first
  // seen. Until then the Year 3 marks wait at Year 1; without motion
  // they are simply where they belong.
  let played = false;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function travel(svgEl) {
    if (played || still || navigator.webdriver || !("IntersectionObserver" in window)) return;
    svgEl.classList.add("is-waiting");
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      played = true;
      io.disconnect();
      // A timer rather than animation frames: a background tab pauses
      // frames, and a chart must never stay parked at Year 1.
      setTimeout(() => $$(".is-waiting").forEach((n) => n.classList.remove("is-waiting")), 60);
    }, { threshold: 0.35 });
    io.observe(svgEl);
  }

  /* ── Icons, drawn ──────────────────────────────────────────────── */

  const icon = (d, size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  function paintIcons() {
    const a = $(".cw-up");
    if (a && !a.querySelector("svg")) a.insertAdjacentHTML("afterbegin", icon('<path d="M19 12H6M11 6l-6 6 6 6"/>', 14));
    $$(".cw-numbers summary").forEach((s) => s.insertAdjacentHTML("afterbegin", icon('<path d="M9 6l6 6-6 6"/>', 13)));
  }

  /* ── Keys (small legends drawn with the marks they explain) ───── */

  const kRing = `<svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4.2" fill="#fff" stroke="#15181d" stroke-width="1.6"/></svg>`;
  const kMid = `<svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="2.2" fill="#15181d"/></svg>`;
  const kDot = `<svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="#15181d"/></svg>`;
  const kLine = `<svg width="22" height="12" aria-hidden="true"><path d="M1 6h20" stroke="#15181d" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  const kGrey = `<svg width="22" height="12" aria-hidden="true"><path d="M1 6h20" stroke="rgba(21,24,29,0.22)" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  const kHollow = `<svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3.2" fill="#fff" stroke="#15181d" stroke-width="1.3"/></svg>`;
  const sq = (g) => `<i class="cw-sq" style="background:${GROUPS[g].color}"></i>`;

  function keys() {
    const k = (name, html) => { const n = $(`.cw-key[data-key="${name}"]`); if (n) n.innerHTML = html; };
    k("years", `<span>${kRing}${YEAR.P1}</span><span>${kMid}${YEAR.P2}</span><span>${kDot}${YEAR.P3}</span>`);
    k("series", SPL.es
      ? `<span>${kLine}preocupación seguida, suavizada</span><span>${kGrey}las otras ${W.length - 1}</span><span>${kHollow}estudio marcado</span>`
      : `<span>${kLine}followed worry, smoothed</span><span>${kGrey}the other ${W.length - 1}</span><span>${kHollow}flagged study</span>`);
    k("groups", D.groups.map((g) => `<span>${sq(g)}${esc(GROUPS[g].name)}</span>`).join(""));
    k("pressing", `<span>${kRing}${YEAR.P1}</span><span>${kDot}${T("Year 3, coloured by the electorate most over-represented", "Año 3, con el color del electorado más sobrerrepresentado")}</span>`);
    k("born", SPL.es
      ? `<span>${kRing}Nacidos en España</span><span>${kDot}Nacidos fuera</span><span>Diferencia: nacidos fuera menos nacidos en España</span>`
      : `<span>${kRing}Born in Spain</span><span>${kDot}Born abroad</span><span>Gap: born abroad minus born in Spain</span>`);
  }

  /* ── The words: rules over the data ────────────────────────────── */

  function texts() {
    keys();
    const Y = D.Y;
    const es = SPL.es;
    const top = W[0], next = W[1];
    const rank1 = W.slice().sort((a, b) => b.share.P1 - a.share.P1).findIndex((w) => w.k === top.k);
    const r = top.share.P3 / next.share.P3;
    const fall = W.slice().sort((a, b) => (a.share.P3 - a.share.P1) - (b.share.P3 - b.share.P1))[0];

    // Agenda: what came first, by how much, and what fell furthest.
    if (es) {
      $("#agenda-h").textContent = rank1 > 0
        ? `${cap(run(top))} ${pv(top, "pasó", "pasaron")} del ${ORD_ES[rank1]} puesto al primero.`
        : `${cap(run(top))} ${pv(top, "siguió", "siguieron")} en primer lugar.`;
      const times = r >= 1.85 && r < 2.5 ? "el doble que quienes citaron" : r >= 2.5 && r < 3.5 ? "el triple que quienes citaron" : `${SPL.num(r, 1)} veces la proporción de quienes citaron`;
      const art = { f: "la", m: "el", fp: "las", mp: "los" }[(RUN_ES[fall.k] || ["", "f"])[1]];
      $("#agenda-deck").innerHTML = `En los últimos doce meses, el <b>${pc(top.share.P3)}</b> citó ${esc(run(top))} entre los tres principales problemas del país, ${times} ${esc(run(next))}, la siguiente preocupación. En el primer año tras el 23-J era el ${pc(top.share.P1)}. ${esc(cap(run(fall)))} ${pv(fall, "fue", "fueron")} ${art} que más ${pv(fall, "cayó", "cayeron")}, del ${pc(fall.share.P1)} al ${pc(fall.share.P3)}.`;
    } else {
      $("#agenda-h").textContent = rank1 > 0
        ? `${cap(run(top))} went from ${ORDINAL[rank1]} to first.`
        : `${cap(run(top))} stayed first.`;
      const times = r >= 1.85 && r < 2.5 ? "twice as many as" : r >= 2.5 && r < 3.5 ? "three times as many as" : `${SPL.num(r, 1)} times as many as`;
      $("#agenda-deck").innerHTML = `In the last twelve months <b>${pc(top.share.P3)}</b> named ${esc(run(top))} among the country's three main problems, ${times} named ${esc(run(next))}, the next worry. In the first year after 23-J it was ${pc(top.share.P1)}. ${esc(cap(run(fall)))} fell the furthest, from ${pc(fall.share.P1)} to ${pc(fall.share.P3)}.`;
    }

    // Whose: the worry that spread the most, and the one that drew in.
    const V = W.map(verdict);
    const trans = V.filter((v) => v.dir < 0).sort((a, b) => a.dD - b.dD)[0];
    const conc = V.filter((v) => v.dir > 0).sort((a, b) => b.dD - a.dD)[0];
    if (es) {
      const spread = (v) => `${cap(run(v.w))} se ${pv(v.w, "extendió", "extendieron")} entre los electorados.`;
      const drew = (v) => `${cap(run(v.w))} se ${pv(v.w, "concentró", "concentraron")} más entre los ${electorates(v.where, false)}.`;
      $("#whose-h").textContent = trans && conc ? `${spread(trans)} ${drew(conc)}` : conc ? drew(conc) : trans ? spread(trans) : "Cada preocupación conservó sus electorados.";
      $("#whose-deck").innerHTML = `Cada barra es el <b>índice de partidismo (D)</b> de una preocupación en un año; cero significa que todos los electorados la citan por igual. Cuanto más larga la barra, más concentrada está la preocupación; sus colores son los electorados que la sostienen.`;
    } else {
      const whoTxt = (v) => list(v.where.map((g) => gname(g, true)));
      $("#whose-h").textContent = trans && conc
        ? `${cap(run(trans.w))} spread across electorates. ${cap(run(conc.w))} drew further into ${whoTxt(conc)}.`
        : conc ? `${cap(run(conc.w))} drew further into ${whoTxt(conc)}.`
        : trans ? `${cap(run(trans.w))} spread across electorates.` : "Each worry kept its electorates.";
      $("#whose-deck").innerHTML = `A bar is a worry's <b>partisanship index (D)</b> in one year; zero means every electorate names it alike. The longer the bar, the more concentrated the worry; its colours are the electorates that carry it.`;
    }

    // Pressing: which worries grew both more named and more partisan.
    const both = V.filter((v) => v.dir > 0 && v.w.share.P3 - v.w.share.P1 >= 1).map((v) => v.w);
    if (es) {
      const many = both.length > 1 || (both.length === 1 && plural(both[0]));
      $("#pressing-h").textContent = both.length
        ? `Solo ${list(both.map(run))} ${many ? "se volvieron a la vez más acuciantes y más partidistas" : "se volvió a la vez más acuciante y más partidista"}.`
        : "Ninguna preocupación se volvió a la vez más acuciante y más partidista.";
      $("#pressing-deck").innerHTML = `Cada preocupación es una flecha del Año 1 al Año 3. Hacia la derecha, más gente la cita; hacia arriba, pertenece más a unos electorados que a otros.`;
    } else {
      const names = both.map(run);
      $("#pressing-h").textContent = names.length
        ? `${names.length === 1 ? "Only " + names[0] : "Only " + list(names)} grew both more pressing and more partisan.`
        : "No worry grew both more pressing and more partisan.";
      $("#pressing-deck").innerHTML = `Each worry is an arrow from Year 1 to Year 3. To the right, more people name it; upward, it belongs more to some electorates than to others.`;
    }

    // Who: the age skews, and the one birthplace fact worth stating.
    const young = (w) => (w.age["18-24"] + w.age["25-34"]) / 2 - (w.age["55-64"] + w.age["65+"]) / 2;
    const bySkew = W.filter((w) => w.age).slice().sort((a, b) => young(b) - young(a));
    const yA = bySkew.slice(0, 2).filter((w) => young(w) > 2);
    const oA = bySkew.slice(-2).reverse().filter((w) => young(w) < -2);
    const imm = BY["18"];
    const immOK = imm && imm.born.spain != null;
    if (es) {
      const many = yA.length > 1 || (yA.length === 1 && plural(yA[0]));
      $("#who-h").textContent = yA.length && oA.length
        ? `${cap(list(yA.map(run)))} ${many ? "pesan" : "pesa"} más entre los jóvenes; ${list(oA.map(run))}, entre los mayores de 55.`
        : "Cada edad tiene sus propias preocupaciones.";
      $("#who-deck").innerHTML = `El CIS solo entrevista a ciudadanos españoles, así que <b>nacidos fuera</b> significa aquí españoles por ascendencia o por nacionalización, no residentes extranjeros.${immOK ? ` Citan la inmigración ${imm.born.abroad > imm.born.spain ? "algo más" : "algo menos"} que los españoles nacidos en España (${pc(imm.born.abroad)} frente a ${pc(imm.born.spain)}).` : ""}`;
    } else {
      $("#who-h").textContent = yA.length && oA.length
        ? `${cap(list(yA.map(run)))} weigh most on the young; ${list(oA.map(run))}, on the over-55s.`
        : "Each age names its own worries.";
      $("#who-deck").innerHTML = `The CIS interviews only Spanish nationals, so <b>born abroad</b> here means Spanish by descent or by naturalisation, not foreign residents.${immOK ? ` They name immigration ${imm.born.abroad > imm.born.spain ? "slightly more" : "slightly less"} often than Spaniards born in Spain (${pc(imm.born.abroad)} against ${pc(imm.born.spain)}).` : ""}`;
    }

    const P = D.meta.periods.reduce((o, p) => (o[p.key] = p, o), {});
    const yr = (k) => `${YEAR[k]} ${mon(Y[k].from)} – ${mon(Y[k].to)} (${P[k].editions} ${T("studies", "estudios")}, n = ${nfmt(P[k].interviews)})`;
    if (es) {
      $("#agenda-source").innerHTML = `Porcentaje de entrevistados que citan la preocupación entre los tres principales problemas del país, ponderado. ${PERIODS.map(yr).join(" · ")}. Cada línea recorre los estudios, suavizada en torno a un mes a cada lado; los puntos bajo la preocupación seguida son los propios estudios. Fuente: microdatos del CIS, reponderados por el Observatorio.`;
      $("#whose-source").innerHTML = `D = ½ Σ | proporción de quienes la citan en el grupo g − proporción de todos los entrevistados en g |, sobre nueve grupos: seis partidos, otros partidos, no votaría e indecisos. Las filas se agrupan según el cambio de D del Año 1 al Año 3, con un umbral de 2 puntos. Pasa el cursor por un segmento para ver sus cifras, y por una preocupación para ver la tasa de cada electorado.`;
      $("#pressing-source").innerHTML = `En horizontal, la proporción que cita la preocupación; en vertical, su índice de partidismo D. Anillo en el Año 1, punto en el Año 3. Las mismas cifras que las dos secciones anteriores, en un solo plano. «Más partidista» significa que D sube 2 puntos o más, como arriba; «más acuciante», que la citan al menos 1 punto más.`;
      $("#who-source").innerHTML = `Edad: Año 3, n = ${nfmt(P.P3.interviews)}. Lugar de nacimiento: los tres años, n = ${nfmt(D.meta.bornInterviews.spain)} nacidos en España y ${nfmt(D.meta.bornInterviews.abroad)} nacidos fuera. Las diferencias en negrita superan el ruido muestral (95 %, efecto de diseño ${DEFF}).`;
    } else {
      $("#agenda-source").innerHTML = `Share of interviewees who name the worry among the country's three main problems, weighted. ${PERIODS.map(yr).join(" · ")}. Lines are each study, smoothed over about a month either side; the points under the followed worry are the studies themselves. Source: CIS microdata, reweighted by the Observatorio.`;
      $("#whose-source").innerHTML = `D = ½ Σ | share of those who name it in group g − share of everyone asked in g |, over nine groups: six parties, other parties, would not vote, undecided. Rows are grouped by the change in D from Year 1 to Year 3, at 2 points. Hover a segment for its numbers, a worry for each electorate's own rate.`;
      $("#pressing-source").innerHTML = `Across: share naming the worry. Up: its partisanship index D. Ring at Year 1, dot at Year 3. The same figures as the two sections above, put on one plane. "More partisan" means D up 2 points or more, as above; "more pressing", named by at least 1 point more.`;
      $("#who-source").innerHTML = `Age: Year 3, n = ${nfmt(P.P3.interviews)}. Birthplace: all three years, n = ${nfmt(D.meta.bornInterviews.spain)} born in Spain and ${nfmt(D.meta.bornInterviews.abroad)} born abroad. Bold gaps are beyond sampling noise (95%, design effect ${DEFF}).`;
    }
  }

  /* ── The verdict on a worry's concentration ────────────────────── */

  function verdict(w) {
    const c = w.concentration;
    const ex = (P, g) => (c[P] ? (c[P].comp[g] || 0) - (c[P].base[g] || 0) : 0);
    const pos = (P, g) => Math.max(0, ex(P, g));
    const dD = c.P3.D - c.P1.D;
    const dir = dD >= 2 ? 1 : dD <= -2 ? -1 : 0;
    const grow = D.groups.map((g) => ({ g, d: pos("P3", g) - pos("P1", g), now: pos("P3", g) }));
    let where;
    if (dir > 0) where = grow.filter((x) => x.d >= 1 && x.now > 0).sort((a, b) => b.now - a.now).slice(0, 2).map((x) => x.g);
    else if (dir < 0) where = grow.filter((x) => x.d <= -1).sort((a, b) => a.d - b.d).slice(0, 2).map((x) => x.g);
    if (!where || !where.length) where = grow.filter((x) => x.now > 0).sort((a, b) => b.now - a.now).slice(0, 2).map((x) => x.g);
    return { w, dD, dir, where, ex, pos };
  }

  /* ── The evidence strip ─────────────────────────────────────────── */

  function strip() {
    const host = $("#cw-strip");
    const c = stripChart = chart(host, (w) => {
      const a = D.meta.anchors;
      const t0 = ms(a.election2023), t1 = ms(a.election2026);
      const x = (iso) => ((ms(iso) - t0) / (t1 - t0)) * w;
      const k = [];
      const barY = 22, tickY = 34;
      PERIODS.forEach((P) => {
        const p = D.Y[P];
        const xa = x(p.from + "-01"), xb = x(addMonths(p.to, 1) + "-01");
        k.push(el("rect", { x: xa + 1, y: barY, width: Math.max(0, xb - xa - 2), height: 6, rx: 1.5, fill: "#15181d" }));
        k.push(el("text", { x: xa + 1, y: barY - 7, class: "band-label" }, YEAR[P]));
      });
      D.series.forEach((s) => {
        const xx = x(s.date);
        const why = s.flagged ? D.meta.flagged.find((f) => f.study === s.study) : null;
        const id = tip(`<span class="tip-k">${s.flagged ? T("Flagged study · drawn, not counted", "Estudio marcado · dibujado, no contado") : esc(FAMILY[s.family] || s.family)}</span><h4>${T("CIS study", "Estudio del CIS")} ${s.study}</h4>${T("Fieldwork from", "Trabajo de campo desde el")} ${day(s.date)}${why ? `<p>${esc(SPL.loc(why).reason)}</p>` : ""}`);
        k.push(el("g", { "data-tip": id }, el("rect", { x: xx - 4, y: tickY - 2, width: 8, height: 18, fill: "transparent" }) +
          el("rect", { x: xx - 0.75, y: tickY, width: 1.5, height: 13, fill: s.flagged ? "#c3c9d1" : "#434b58" })));
      });
      // The elections close the strip at both ends; their names sit
      // under it, where nothing else is set.
      const anchor = (xx, top, sub, end) => el("g", { class: "anchor" },
        el("line", { x1: xx, x2: xx, y1: 10, y2: 54 }) +
        el("text", { x: xx + (end ? -6 : 6), y: 64, "text-anchor": end ? "end" : "start" },
          end ? `<tspan style="font-weight:500;fill:#626b7a">${sub}</tspan><tspan dx="7">${top}</tspan>`
            : `${top}<tspan dx="7" style="font-weight:500;fill:#626b7a">${sub}</tspan>`));
      k.push(anchor(0.5, "23-J", day(a.election2023), false));
      k.push(anchor(w - 0.5, "29-N", day(a.election2026), true));
      const n = D.meta.periods.reduce((s, p) => s + p.interviews, 0);
      const fl = D.meta.flagged.length;
      host.innerHTML = el("svg", { class: "cw-svg", width: w, height: 68, viewBox: `0 0 ${w} 68`, role: "img", "aria-label": T(`${D.series.length} CIS studies between the two elections`, `${D.series.length} estudios del CIS entre las dos elecciones`) }, k.join("")) +
        `<p class="cw-source" style="margin:12px 0 0">${SPL.es
          ? `${D.series.length} estudios del CIS con la pregunta de problemas · ${nfmt(n)} entrevistas contadas · ${fl} marcados por el Observatorio (en gris), dibujados pero no contados`
          : `${D.series.length} CIS studies with the problems question · ${nfmt(n)} interviews counted · ${fl} flagged by the Observatorio (grey), drawn but not counted`}</p>`;
    });
    // The strip has no worry, so following does not apply; it still
    // resizes with the column.
    watch(c);
  }

  /* ── 4.1 · The agenda, Year 1 to Year 3 ────────────────────────── */

  function agenda() {
    const host = $("#chart-agenda");
    return chart(host, (w) => {
      const narrow = w < 420;
      const labW = narrow ? 118 : 152, valW = 62, rowH = narrow ? 28 : 30, top = 24;
      const x0 = labW, x1 = w - valW - 8;
      const maxV = Math.max(...W.flatMap((d) => PERIODS.map((P) => d.share[P] || 0)));
      const xMax = Math.ceil(maxV / 10) * 10;
      const x = (v) => x0 + (v / xMax) * (x1 - x0);
      const H = top + W.length * rowH + 6;
      const k = [];
      const grid = [];
      for (let v = 0; v <= xMax; v += 10) {
        grid.push(el("line", { x1: x(v), x2: x(v), y1: top - 6, y2: H - 4 }));
        k.push(el("text", { x: x(v), y: 10, "text-anchor": "middle" }, v === xMax ? pc(v) : String(v)));
      }
      const rows = W.map((d, i) => {
        const y = top + i * rowH + rowH / 2;
        const a = x(d.share.P1), m = x(d.share.P2), b = x(d.share.P3);
        const rank1 = W.slice().sort((p, q) => q.share.P1 - p.share.P1).findIndex((q) => q.k === d.k) + 1;
        const id = tip(`<span class="tip-k">${cisTag(d)}</span><h4>${esc(d.name)}</h4><table>${PERIODS.map((P) => `<tr><td>${YEAR[P]}</td><td>${pc(d.share[P], 1)}</td></tr>`).join("")}<tr><td>${T("Rank, Year 1 → Year 3", "Puesto, Año 1 → Año 3")}</td><td>${rank1} → ${i + 1}</td></tr></table>`);
        return el("g", { class: "w travel", "data-k": d.k, "data-tip": id, role: "listitem", "aria-label": SPL.es ? `${d.name}: ${pc(d.share.P1, 1)} en el Año 1, ${pc(d.share.P3, 1)} en el Año 3` : `${d.name}: ${pc(d.share.P1, 1)} in Year 1, ${pc(d.share.P3, 1)} in Year 3` },
          el("rect", { class: "row-bg", x: -6, y: y - rowH / 2 + 1, width: w + 6, height: rowH - 2, rx: 8 }) +
          el("text", { class: "lab-l", x: labW - 14, y: y + 4.3, "text-anchor": "end", style: narrow ? "font-size:11.5px" : null }, d.short) +
          el("line", { class: `ln ${b >= a ? "up" : "down"}`, x1: Math.min(a, b), x2: Math.max(a, b), y1: y, y2: y }) +
          el("circle", { class: "ring", cx: a, cy: y, r: 4.5 }) +
          el("circle", { class: "mid", cx: m, cy: y, r: 2.2, style: `--back-m:${(a - m).toFixed(1)}px` }) +
          el("circle", { class: "dot", cx: b, cy: y, r: 5.5, style: `--back:${(a - b).toFixed(1)}px` }) +
          el("text", { class: "val", x: w, y: y + 4, "text-anchor": "end" }, `${f0(d.share.P1)} → ${f0(d.share.P3)}`) +
          el("rect", { x: -6, y: y - rowH / 2, width: w + 6, height: rowH, fill: "transparent" }));
      });
      host.innerHTML = el("svg", { class: "cw-svg", width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "list", "aria-label": T("Share naming each worry, Year 1 to Year 3", "Proporción que cita cada preocupación, del Año 1 al Año 3") },
        el("g", { class: "grid" }, grid.join("")) + el("g", { class: "axis" }, k.join("")) + rows.join(""));
      travel(host.firstChild);
    });
  }

  /* ── 4.1 · Study by study ──────────────────────────────────────── */

  function series() {
    const host = $("#chart-series");
    const fig = $("#fig-series");
    const keysTop = W.map((d) => d.k);
    const pts = D.series.map((s) => ({ ...s, m: mIndex(s.date) }));
    // Gaussian smoothing over the studies that count, evaluated at every
    // study. Flagged studies are drawn as points and kept out of the line.
    const SIG = 1.1;
    const smooth = {};
    keysTop.forEach((k) => {
      const own = pts.filter((p) => p.v[k] != null);
      const good = own.filter((p) => !p.flagged);
      smooth[k] = own.map((p) => {
        let sw = 0, sv = 0;
        good.forEach((q) => { const kk = Math.exp(-0.5 * ((q.m - p.m) / SIG) ** 2); sw += kk; sv += kk * q.v[k]; });
        return { p, y: sw ? sv / sw : p.v[k] };
      });
    });
    return chart(host, (w) => {
      const narrow = w < 480;
      const labW = narrow ? 92 : 112;
      const L = 30, R = w - labW, T = 22, H = Math.round(Math.max(300, Math.min(420, w * 0.6)));
      const B = H - 38;
      const a = D.meta.anchors;
      const t0 = ms(a.election2023), t1 = ms(a.election2026);
      const x = (iso) => L + ((ms(iso) - t0) / (t1 - t0)) * (R - L);
      const maxV = Math.max(...pts.flatMap((p) => Object.values(p.v)));
      const yMax = Math.ceil(maxV / 10) * 10;
      const y = (v) => B - (v / yMax) * (B - T);
      const k = [];
      PERIODS.forEach((P, i) => {
        const p = D.Y[P];
        const xa = x(p.from + "-01"), xb = x(addMonths(p.to, 1) + "-01");
        if (i === 1) k.push(el("rect", { class: "band", x: xa, y: T - 14, width: xb - xa, height: B - T + 14 }));
        k.push(el("text", { class: "band-label", x: (xa + xb) / 2, y: T - 4, "text-anchor": "middle" }, YEAR[P]));
      });
      const grid = [], ax = [];
      for (let v = 0; v <= yMax; v += 10) {
        grid.push(el("line", { x1: L, x2: R, y1: y(v), y2: y(v) }));
        ax.push(el("text", { x: L - 7, y: y(v) + 3.5, "text-anchor": "end" }, v === yMax ? pc(v) : String(v)));
      }
      ["2024", "2025", "2026"].forEach((yy) => ax.push(el("text", { x: x(`${yy}-01-01`), y: B + 15, "text-anchor": "middle" }, yy)));
      const anc = el("g", { class: "anchor" },
        el("line", { x1: x(a.election2023), x2: x(a.election2023), y1: T - 14, y2: B + 6 }) +
        el("line", { x1: x(a.election2026), x2: x(a.election2026), y1: T - 14, y2: B + 6 }) +
        el("text", { x: x(a.election2023), y: B + 30, "text-anchor": "start" }, "23-J") +
        el("text", { x: x(a.election2026), y: B + 30, "text-anchor": "end" }, "29-N"));

      // Only the followed worry is named at its line's end: eleven grey
      // names stacked in a margin read as a list, not as labels. The
      // others are named by the follow row, and on hover.
      const lines = keysTop.map((kk) => {
        const s = smooth[kk];
        const d = s.map((q, i) => `${i ? "L" : "M"}${x(q.p.date).toFixed(1)},${y(q.y).toFixed(1)}`).join("");
        const last = s[s.length - 1];
        const dots = pts.filter((p) => p.v[kk] != null).map((p) => el("circle", { class: `pt${p.flagged ? " flag" : ""}`, cx: x(p.date), cy: y(p.v[kk]), r: p.flagged ? 2.8 : 2.4 })).join("");
        return el("g", { class: "w raise", "data-k": kk },
          el("path", { class: "ln", d }) + el("path", { class: "hit", d }) + dots +
          el("text", { class: "lab end-lab", x: x(last.p.date) + 8, y: y(last.y) + 4 },
            `${esc(BY[kk].short)}<tspan class="end-val" x="${(x(last.p.date) + 8).toFixed(1)}" dy="14">${pc(last.y)} ${SPL.t("latest", "al cierre")}</tspan>`));
      });
      host.innerHTML = el("svg", { class: "cw-svg", width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "img", "aria-label": SPL.t("Share naming each worry, study by study, from 23-J to 29-N", "Proporción que cita cada preocupación, estudio a estudio, del 23-J al 29-N") },
        k.join("") + el("g", { class: "grid" }, grid.join("")) + el("g", { class: "axis" }, ax.join("")) + anc +
        el("line", { class: "cross", x1: 0, x2: 0, y1: T - 14, y2: B, stroke: "#15181d", "stroke-width": 1, opacity: 0, "pointer-events": "none" }) +
        el("g", {}, lines.join("")));

      // Crosshair: the nearest study, and every worry's value in it.
      const svgEl = host.firstChild;
      const cross = svgEl.querySelector(".cross");
      fig.__cross = true;
      svgEl.onpointermove = (e) => {
        const r = svgEl.getBoundingClientRect();
        const px = e.clientX - r.left;
        if (px < L || px > R + 4) { cross.setAttribute("opacity", 0); hideTip(); return; }
        let best = null, bd = Infinity;
        pts.forEach((p) => { const dd = Math.abs(x(p.date) - px); if (dd < bd) { bd = dd; best = p; } });
        if (!best) return;
        cross.setAttribute("x1", x(best.date));
        cross.setAttribute("x2", x(best.date));
        cross.setAttribute("opacity", 0.35);
        const on = preview || focus;
        const rows = Object.entries(best.v).sort((p, q) => q[1] - p[1]).map(([kk, v]) =>
          `<tr><td${kk === on ? ' style="color:#15181d;font-weight:700"' : ""}>${esc(BY[kk] ? BY[kk].short : kk)}</td><td>${pc(v, 1)}</td></tr>`).join("");
        const id = "cross" + best.study;
        tips.set(id, `<span class="tip-k">${best.flagged ? SPL.t("Flagged · not counted", "Marcado · no contado") : esc(FAMILY[best.family] || best.family)} · ${day(best.date)}</span><h4>${SPL.t("CIS study", "Estudio del CIS")} ${best.study}</h4><table>${rows}</table>`);
        showTip(id, e.clientX, e.clientY);
      };
      svgEl.onpointerleave = () => cross.setAttribute("opacity", 0);
    });
  }

  /* ── 4.3 · Whose worry is it: the split index ───────────────────── */

  function whose() {
    const host = $("#chart-whose");
    // Built again only when its words change (a language switch); a
    // resize only re-fits the names inside the segments.
    const c = { host, redraw: (force) => { if (force) build(); fitSegLabels(); } };
    build();
    return c;

    function build() {
    const V = W.map(verdict);
    const groups = [
      { dir: 1, title: T("More concentrated", "Más concentradas"), note: T("D up 2 points or more", "D sube 2 puntos o más"), rows: V.filter((v) => v.dir > 0).sort((a, b) => b.dD - a.dD) },
      { dir: 0, title: T("About the same", "Más o menos igual"), note: T("D within 2 points", "D se mueve menos de 2 puntos"), rows: V.filter((v) => v.dir === 0).sort((a, b) => b.w.concentration.P3.D - a.w.concentration.P3.D) },
      { dir: -1, title: T("More transversal", "Más transversales"), note: T("D down 2 points or more", "D baja 2 puntos o más"), rows: V.filter((v) => v.dir < 0).sort((a, b) => a.dD - b.dD) },
    ].filter((g) => g.rows.length);
    const maxD = Math.max(...W.flatMap((w) => PERIODS.map((P) => (w.concentration[P] ? w.concentration[P].D : 0))));
    const axisMax = Math.ceil(maxD / 10) * 10;

    const bar = (v, P, first) => {
      const c = v.w.concentration[P];
      if (!c) return "";
      const segs = D.groups.filter((g) => v.pos(P, g) > 0.05).map((g) => {
        const e = v.pos(P, g);
        const rate = c.rate[g];
        const id = tip(`<span class="tip-k">${esc(v.w.short)} · ${YEAR[P]}</span><h4 style="color:${groupInk(g)}">${esc(GROUPS[g].voters)}</h4><table><tr><td>${T("Share of those who name it", "Peso entre quienes la citan")}</td><td>${pc(c.comp[g], 1)}</td></tr><tr><td>${T("Share of everyone asked", "Peso entre todos los entrevistados")}</td><td>${pc(c.base[g], 1)}</td></tr><tr><td>${T("Over-represented by", "Sobrerrepresentados en")}</td><td>${sg(e)} pt</td></tr>${rate != null ? `<tr><td>${T("Of them, name it", "De ellos, la citan")}</td><td>${pc(rate, 1)}</td></tr>` : ""}</table>`);
        // The name goes inside the swatch in whichever of white and Ink
        // contrasts more, and only if that clears 4.5:1. PP's blue clears
        // neither, so its segments are named by the key, the verdict and
        // the tooltip instead.
        const bg = hexRgb(GROUPS[g].color);
        const cw = contrast(bg, [255, 255, 255]), ck = contrast(bg, [21, 24, 29]);
        const label = Math.max(cw, ck) >= 4.5 ? `<i style="color:${cw >= ck ? "#fff" : "#15181d"}">${esc(GROUPS[g].name)}</i>` : "";
        return `<span class="sp-seg" data-tip="${id}" style="flex:${e.toFixed(2)} 0 0;background:${GROUPS[g].color}">${label}</span>`;
      }).join("");
      return `<div class="sp-line sp-${P}">${first ? `<span class="sp-y">${P.replace("P", T("Y", "A"))}</span>` : '<span class="sp-y"></span>'}<span class="sp-track"><span class="sp-bar" style="width:${((c.D / axisMax) * 100).toFixed(2)}%">${segs}</span></span></div>`;
    };

    const rowTip = (v) => {
      const c = v.w.concentration;
      const parties = ["podemos", "sumar", "psoe", "pp", "vox", "salf"];
      return tip(`<span class="tip-k">${cisTag(v.w)}</span><h4>${esc(v.w.name)}: ${T("who names it", "quién la cita")}</h4><table>${parties.map((g) => `<tr><td style="color:${groupInk(g)};font-weight:600">${esc(GROUPS[g].voters)}</td><td>${f0(c.P1.rate[g])} → ${pc(c.P3.rate[g])}</td></tr>`).join("")}</table><p>${T("Share of each electorate naming it, Year 1 → Year 3.", "Proporción de cada electorado que la cita, Año 1 → Año 3.")}</p>`);
    };

    const where = whereHTML;

    const html = [];
    html.push(`<div class="sp-axis" aria-hidden="true"><span></span><div class="sp-scale">${Array.from({ length: axisMax / 10 + 1 }, (_, i) => `<span style="left:${((i * 10) / axisMax) * 100}%">${i * 10}</span>`).join("")}</div><span class="sp-scale-note">${T("D, Year 1 and Year 3", "D, Año 1 y Año 3")}</span></div>`);
    groups.forEach((g) => {
      html.push(`<div class="sp-group">${g.title}<small>${g.note}</small></div>`);
      g.rows.forEach((v, i) => {
        const c = v.w.concentration;
        html.push(`<div class="sp-row w" data-k="${esc(v.w.k)}" role="listitem">
          <div class="sp-name" data-tip="${rowTip(v)}"><b>${esc(v.w.short)}</b><small>${SPL.es ? `${pc(v.w.share.P3)} la cita en el Año 3` : `${pc(v.w.share.P3)} name it in Year 3`}</small></div>
          <div class="sp-bars" style="--ticks:${axisMax / 10}">${PERIODS.map((P) => bar(v, P, i === 0)).join("")}</div>
          <div class="sp-verdict" data-tip="${rowTip(v)}"><span class="sp-d">${f0(c.P1.D)} → ${f0(c.P3.D)} <em>D</em></span><span class="sp-where">${where(v)}</span></div>
        </div>`);
      });
    });
    host.innerHTML = `<div role="list" aria-label="${esc(T("Partisanship index of each worry, split by electorate, Year 1 to Year 3", "Índice de partidismo de cada preocupación, repartido por electorado, del Año 1 al Año 3"))}">${html.join("")}</div>`;
    }
  }

  // A party's name sits inside its segment only where it fits with room
  // to spare; otherwise the tooltip and the key carry it.
  function fitSegLabels() {
    $$("#chart-whose .sp-P3 .sp-seg").forEach((s) => {
      const i = s.firstElementChild;
      if (!i) return;
      i.style.visibility = s.clientWidth >= i.scrollWidth + 10 ? "visible" : "hidden";
    });
  }

  /* ── 4.4 · Pressing or partisan ─────────────────────────────────── */

  function pressing() {
    const host = $("#chart-pressing");
    const V = W.map(verdict);
    const topGroup = (v) => D.groups.slice().sort((a, b) => v.pos("P3", b) - v.pos("P3", a))[0];
    return chart(host, (w) => {
      const narrow = w < 560;
      const L = 40, R = w - (narrow ? 12 : 24), T = 26, H = Math.round(Math.max(340, Math.min(520, w * 0.5)));
      const B = H - 44;
      const xMaxV = Math.max(...W.flatMap((d) => [d.share.P1, d.share.P3]));
      const yMaxV = Math.max(...W.flatMap((d) => [d.concentration.P1.D, d.concentration.P3.D]));
      const xMax = Math.ceil(xMaxV / 5) * 5, yMax = Math.ceil(yMaxV / 10) * 10;
      const x = (v) => L + (v / xMax) * (R - L);
      const y = (v) => B - (v / yMax) * (B - T);
      const grid = [], ax = [];
      for (let v = 0; v <= xMax; v += 5) {
        if (v % 10 === 0) grid.push(el("line", { x1: x(v), x2: x(v), y1: T, y2: B }));
        if (v % 10 === 0) ax.push(el("text", { x: x(v), y: B + 15, "text-anchor": "middle" }, v === 0 ? "0" : pc(v)));
      }
      for (let v = 0; v <= yMax; v += 10) {
        grid.push(el("line", { x1: L, x2: R, y1: y(v), y2: y(v) }));
        ax.push(el("text", { x: L - 8, y: y(v) + 3.5, "text-anchor": "end" }, String(v)));
      }
      const titles = el("text", { class: "ax-title", x: R, y: B + 34, "text-anchor": "end" }, SPL.t("Named by, % of interviewees", "La citan, % de entrevistados")) +
        el("text", { class: "ax-title", x: L - 30, y: T - 12 }, SPL.t("Partisanship index, D", "Índice de partidismo, D"));

      // Labels: placed greedily around each Year 3 dot, the followed
      // worry and the most named first. A label never covers another
      // label, dot or ring, and never sits nearer to another worry's dot
      // than to its own; a worry that cannot be labelled that way is left
      // to its tooltip and the table, rather than mislabelled.
      const heads = V.map((v) => ({ v, cx: x(v.w.share.P3), cy: y(v.w.concentration.P3.D) }));
      const rings = V.map((v) => ({ cx: x(v.w.share.P1), cy: y(v.w.concentration.P1.D) }));
      const boxes = heads.map((h) => ({ x: h.cx - 7, y: h.cy - 7, w: 14, h: 14 }))
        .concat(rings.map((r) => ({ x: r.cx - 5, y: r.cy - 5, w: 10, h: 10 })));
      const order = heads.slice().sort((a, b) => (b.v.w.k === focus) - (a.v.w.k === focus) || b.v.w.share.P3 - a.v.w.share.P3);
      const placed = {};
      const hit = (bx, o) => bx.x < o.x + o.w && bx.x + bx.w > o.x && bx.y < o.y + o.h && bx.y + bx.h > o.y;
      const fits = (bx) => bx.x >= L - 4 && bx.x + bx.w <= R + 4 && bx.y >= T - 6 && bx.y + bx.h <= B + 2 && !boxes.some((o) => hit(bx, o));
      const gapTo = (bx, px, py) => Math.hypot(Math.max(bx.x - px, 0, px - (bx.x + bx.w)), Math.max(bx.y - py, 0, py - (bx.y + bx.h)));
      const ownNearest = (bx, h) => {
        const own = gapTo(bx, h.cx, h.cy);
        return heads.every((o) => o === h || gapTo(bx, o.cx, o.cy) > Math.max(own + 2, 16));
      };
      order.forEach((h) => {
        const t = h.v.w.short;
        const tw = textW(t, 11.5, 600) + 2, th = 13;
        const c = [
          [h.cx + 10, h.cy + 4, "start"], [h.cx - 10, h.cy + 4, "end"], [h.cx, h.cy - 11, "middle"], [h.cx, h.cy + 19, "middle"],
          [h.cx + 9, h.cy - 9, "start"], [h.cx + 9, h.cy + 15, "start"], [h.cx - 9, h.cy - 9, "end"], [h.cx - 9, h.cy + 15, "end"],
        ];
        for (const [lx, ly, an] of c) {
          const bx = { x: an === "start" ? lx : an === "end" ? lx - tw : lx - tw / 2, y: ly - th + 3, w: tw, h: th };
          if (fits(bx) && ownNearest(bx, h)) { boxes.push(bx); placed[h.v.w.k] = { lx, ly, an }; return; }
        }
        // The followed worry is always named: if nothing beside its dot is
        // free, it is set a little further out with a leader to its dot.
        if (h.v.w.k !== focus) return;
        const far = [[36, -26], [-36, -26], [36, 28], [-36, 28], [0, -40], [0, 44], [52, 4], [-52, 4]];
        for (const [dx, dy] of far) {
          const an = dx > 0 ? "start" : dx < 0 ? "end" : "middle";
          const lx = h.cx + dx, ly = h.cy + dy;
          const bx = { x: an === "start" ? lx : an === "end" ? lx - tw : lx - tw / 2, y: ly - th + 3, w: tw, h: th };
          if (!fits(bx)) continue;
          const tx = Math.max(bx.x, Math.min(h.cx, bx.x + bx.w)), ty = Math.max(bx.y, Math.min(h.cy, bx.y + bx.h));
          const len = Math.hypot(tx - h.cx, ty - h.cy) || 1;
          boxes.push(bx);
          placed[h.v.w.k] = { lx, ly, an, lead: [h.cx + ((tx - h.cx) / len) * 8, h.cy + ((ty - h.cy) / len) * 8, tx, ty] };
          return;
        }
      });

      // The four corner captions, each only where no mark sits under it.
      const and = narrow ? ", " : SPL.t(" and ", " y ");
      const qSize = narrow ? 9 : 10;
      const [qP, qS, qM, qX] = SPL.es ? ["Partidista", "Compartida", "menor", "acuciante"] : ["Partisan", "Shared", "minor", "pressing"];
      const quad = [
        [L + 10, T + 14, "start", `${qP}${and}${qM}`], [R - 8, T + 14, "end", `${qP}${and}${qX}`],
        [L + 10, B - 10, "start", `${qS}${and}${qM}`], [R - 8, B - 10, "end", `${qS}${and}${qX}`],
      ].map(([qx, qy, an, t]) => {
        const tw = textW(t.toUpperCase(), qSize, 600) + t.length * qSize * 0.13;
        const bx = { x: an === "start" ? qx : qx - tw, y: qy - qSize, w: tw, h: qSize + 3 };
        if (boxes.some((o) => hit(bx, o))) return "";
        return el("text", { class: "quad", x: qx, y: qy, "text-anchor": an, style: narrow ? "font-size:9px;letter-spacing:0.08em" : null }, t);
      }).join("");

      const marks = V.map((v) => {
        const c = v.w.concentration;
        const ax1 = x(v.w.share.P1), ay1 = y(c.P1.D), bx = x(v.w.share.P3), by = y(c.P3.D);
        const g = topGroup(v);
        const lab = placed[v.w.k];
        const id = tip(`<span class="tip-k">${cisTag(v.w)}</span><h4>${esc(v.w.name)}</h4><table><tr><td></td><td>${SPL.t("named · D", "la citan · D")}</td></tr>${PERIODS.map((P) => `<tr><td>${YEAR[P]}</td><td>${pc(v.w.share[P], 1)} · ${f1(c[P].D)}</td></tr>`).join("")}</table><p>${SPL.t("Most over-represented in Year 3:", "Los más sobrerrepresentados en el Año 3:")} <b style="color:${groupInk(g)}">${esc(GROUPS[g].voters)}</b> (${sg(v.pos("P3", g))} pt)</p>`);
        const d = `M${ax1.toFixed(1)},${ay1.toFixed(1)}L${bx.toFixed(1)},${by.toFixed(1)}`;
        return el("g", { class: "w raise", "data-k": v.w.k, "data-tip": id },
          el("path", { class: "ln", d }) + el("path", { class: "hit", d }) +
          el("circle", { class: "ring", cx: ax1, cy: ay1, r: 3.6 }) +
          el("circle", { class: "head", cx: bx, cy: by, r: 6.5, fill: GROUPS[g].color }) +
          el("circle", { cx: bx, cy: by, r: 14, fill: "transparent" }) +
          (lab && lab.lead ? el("line", { class: "lead", x1: lab.lead[0], y1: lab.lead[1], x2: lab.lead[2], y2: lab.lead[3] }) : "") +
          (lab ? el("text", { class: "lab", x: lab.lx, y: lab.ly, "text-anchor": lab.an, style: "font-size:11.5px;font-weight:600;fill:#434b58" }, v.w.short) : ""));
      });
      host.innerHTML = el("svg", { class: "cw-svg", width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "img", "aria-label": SPL.t("Each worry: share naming it against its partisanship index, Year 1 to Year 3", "Cada preocupación: proporción que la cita frente a su índice de partidismo, del Año 1 al Año 3") },
        el("g", { class: "grid" }, grid.join("")) + el("g", { class: "axis" }, ax.join("")) + quad + titles + el("g", {}, marks.join("")));
    });
  }

  /* ── 4.5 · By age ──────────────────────────────────────────────── */

  function age() {
    const host = $("#chart-age");
    const fig = $("#fig-age");
    const rows = W.filter((d) => d.age);
    return chart(host, (w) => {
      const narrow = w < 420;
      const labW = narrow ? 92 : 112;
      const L = 30, R = w - labW, T = 12, H = Math.round(Math.max(300, Math.min(400, w * 0.78)));
      const B = H - 30;
      const maxV = Math.max(...rows.flatMap((d) => AGES.map((a) => d.age[a] || 0)));
      const yMax = Math.ceil(maxV / 10) * 10;
      const x = (i) => L + 8 + (i / (AGES.length - 1)) * (R - L - 16);
      const y = (v) => B - (v / yMax) * (B - T);
      const grid = [], ax = [];
      for (let v = 0; v <= yMax; v += 10) {
        grid.push(el("line", { x1: L, x2: R, y1: y(v), y2: y(v) }));
        ax.push(el("text", { x: L - 7, y: y(v) + 3.5, "text-anchor": "end" }, v === yMax ? pc(v) : String(v)));
      }
      AGE_LABEL.forEach((a, i) => ax.push(el("text", { x: x(i), y: B + 17, "text-anchor": "middle" }, a)));
      const lines = rows.map((d) => {
        const p = AGES.map((a, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.age[a]).toFixed(1)}`).join("");
        const ex = x(AGES.length - 1) + 10, ey = y(d.age["65+"]);
        return el("g", { class: "w raise", "data-k": d.k },
          el("path", { class: "ln", d: p }) + el("path", { class: "hit", d: p }) +
          AGES.map((a, i) => el("circle", { class: "pt", cx: x(i), cy: y(d.age[a]), r: 2.6 })).join("") +
          el("text", { class: "lab end-lab", x: ex, y: ey + 4 },
            `${esc(d.short)}<tspan class="end-val" x="${ex.toFixed(1)}" dy="14">${pc(d.age["65+"])} ${SPL.t("at 65+", "con 65+")}</tspan>`));
      });
      host.innerHTML = el("svg", { class: "cw-svg", width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "img", "aria-label": SPL.t("Share naming each worry by age group, Year 3", "Proporción que cita cada preocupación por grupo de edad, Año 3") },
        el("g", { class: "grid" }, grid.join("")) + el("g", { class: "axis" }, ax.join("")) +
        el("line", { class: "cross", x1: 0, x2: 0, y1: T, y2: B, stroke: "#15181d", "stroke-width": 1, opacity: 0, "pointer-events": "none" }) +
        el("g", {}, lines.join("")));
      const svgEl = host.firstChild;
      const cross = svgEl.querySelector(".cross");
      fig.__cross = true;
      svgEl.onpointermove = (e) => {
        const r = svgEl.getBoundingClientRect();
        const px = e.clientX - r.left;
        if (px < L || px > R + 4) { cross.setAttribute("opacity", 0); hideTip(); return; }
        let bi = 0, bd = Infinity;
        AGES.forEach((_, i) => { const dd = Math.abs(x(i) - px); if (dd < bd) { bd = dd; bi = i; } });
        cross.setAttribute("x1", x(bi));
        cross.setAttribute("x2", x(bi));
        cross.setAttribute("opacity", 0.35);
        const on = preview || focus;
        const id = "age" + bi;
        tips.set(id, `<span class="tip-k">${SPL.es ? `Año 3 · ${AGE_ES[AGE_LABEL[bi]]}` : `Year 3 · aged ${AGE_LABEL[bi]}`}</span><h4>${SPL.t("What they name", "Lo que citan")}</h4><table>${rows.slice().sort((p, q) => q.age[AGES[bi]] - p.age[AGES[bi]]).map((d) => `<tr><td${d.k === on ? ' style="color:#15181d;font-weight:700"' : ""}>${esc(d.short)}</td><td>${pc(d.age[AGES[bi]], 1)}</td></tr>`).join("")}</table>`);
        showTip(id, e.clientX, e.clientY);
      };
      svgEl.onpointerleave = () => cross.setAttribute("opacity", 0);
    });
  }

  /* ── 4.5 · Born in Spain, born abroad ──────────────────────────── */

  function born() {
    const host = $("#chart-born");
    const nS = D.meta.bornInterviews.spain, nA = D.meta.bornInterviews.abroad;
    const sig = (s, a) => {
      const p = s / 100, q = a / 100;
      const se = Math.sqrt(DEFF * (p * (1 - p) / nS + q * (1 - q) / nA));
      return Math.abs(p - q) > 1.96 * se;
    };
    const rows = W.filter((d) => d.born && d.born.spain != null && d.born.abroad != null);
    return chart(host, (w) => {
      const narrow = w < 420;
      const labW = narrow ? 118 : 152, valW = 58, rowH = narrow ? 26 : 28, top = 24;
      const x0 = labW, x1 = w - valW - 6;
      const maxV = Math.max(...rows.flatMap((d) => [d.born.spain, d.born.abroad]));
      const xMax = Math.ceil(maxV / 10) * 10;
      const x = (v) => x0 + (v / xMax) * (x1 - x0);
      const H = top + rows.length * rowH + 6;
      const grid = [], ax = [];
      for (let v = 0; v <= xMax; v += 10) {
        grid.push(el("line", { x1: x(v), x2: x(v), y1: top - 6, y2: H - 4 }));
        ax.push(el("text", { x: x(v), y: 10, "text-anchor": "middle" }, v === xMax ? pc(v) : String(v)));
      }
      const g = rows.map((d, i) => {
        const y = top + i * rowH + rowH / 2;
        const a = x(d.born.spain), b = x(d.born.abroad);
        const gap = d.born.abroad - d.born.spain;
        const s = sig(d.born.spain, d.born.abroad);
        const id = tip(`<span class="tip-k">${T("All three years", "Los tres años")}</span><h4>${esc(d.name)}</h4><table><tr><td>${T("Born in Spain", "Nacidos en España")}</td><td>${pc(d.born.spain, 1)}</td></tr><tr><td>${T("Born abroad", "Nacidos fuera")}</td><td>${pc(d.born.abroad, 1)}</td></tr><tr><td>${T("Gap", "Diferencia")}</td><td>${sg(gap)} pt</td></tr></table><p>${s ? T("Beyond sampling noise.", "Más allá del ruido muestral.") : T("Within sampling noise.", "Dentro del ruido muestral.")}</p>`);
        return el("g", { class: "w", "data-k": d.k, "data-tip": id },
          el("rect", { class: "row-bg", x: -6, y: y - rowH / 2 + 1, width: w + 6, height: rowH - 2, rx: 8 }) +
          el("text", { class: "lab-l", x: labW - 14, y: y + 4.3, "text-anchor": "end", style: narrow ? "font-size:11.5px" : null }, d.short) +
          el("line", { class: "ln", x1: Math.min(a, b), x2: Math.max(a, b), y1: y, y2: y }) +
          el("circle", { class: "ring", cx: a, cy: y, r: 4.5 }) +
          el("circle", { class: "dot", cx: b, cy: y, r: 5 }) +
          el("text", { class: "val", x: w, y: y + 4, "text-anchor": "end", style: s ? "font-weight:700;fill:#15181d" : null }, sg(gap)) +
          el("rect", { x: -6, y: y - rowH / 2, width: w + 6, height: rowH, fill: "transparent" }));
      });
      ax.push(el("text", { class: "band-label", x: w, y: 10, "text-anchor": "end" }, T("Gap, pt", "Dif., pt")));
      host.innerHTML = el("svg", { class: "cw-svg", width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "img", "aria-label": T("Share naming each worry, Spaniards born in Spain against Spaniards born abroad", "Proporción que cita cada preocupación, españoles nacidos en España frente a nacidos fuera") },
        el("g", { class: "grid" }, grid.join("")) + el("g", { class: "axis" }, ax.join("")) + g.join(""));
    });
  }

  /* ── The numbers, as tables ────────────────────────────────────── */

  function table(head, rows) {
    return `<div class="cw-table-wrap"><table class="cw-table"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<td>${c}</td>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  function tables() {
    const es = SPL.es;
    const wk = T("Worry", "Preocupación");
    $("#table-agenda").innerHTML = table([wk, `${YEAR.P1} %`, `${YEAR.P2} %`, `${YEAR.P3} %`, T("Change, pt", "Cambio, pt")],
      W.map((w) => [esc(w.name), f1(w.share.P1), f1(w.share.P2), f1(w.share.P3), sg(w.share.P3 - w.share.P1)]));
    const V = W.map(verdict);
    $("#table-whose").innerHTML = table([wk, `D ${YEAR.P1}`, `D ${YEAR.P2}`, `D ${YEAR.P3}`, T("Over-represented in Year 3, pt", "Sobrerrepresentados en el Año 3, pt")],
      V.map((v) => [esc(v.w.name), f1(v.w.concentration.P1.D), f1(v.w.concentration.P2 ? v.w.concentration.P2.D : null), f1(v.w.concentration.P3.D),
        D.groups.filter((g) => v.pos("P3", g) >= 0.5).sort((a, b) => v.pos("P3", b) - v.pos("P3", a)).map((g) => `${esc(GROUPS[g].name)} ${sg(v.pos("P3", g))}`).join(" · ")]));
    $("#table-pressing").innerHTML = table(es ? [wk, "La citan A1 %", "La citan A3 %", "D A1", "D A3"] : [wk, "Named Y1 %", "Named Y3 %", "D Y1", "D Y3"],
      W.map((w) => [esc(w.name), f1(w.share.P1), f1(w.share.P3), f1(w.concentration.P1.D), f1(w.concentration.P3.D)]));
    $("#table-who").innerHTML = table([wk].concat(AGE_LABEL.map((a) => `${a} %`), es ? ["Nacidos en España %", "Nacidos fuera %"] : ["Born in Spain %", "Born abroad %"]),
      W.map((w) => [esc(w.name)].concat(AGES.map((a) => f1(w.age ? w.age[a] : null)), [f1(w.born.spain), f1(w.born.abroad)])));
  }

  /* ── How it was read ───────────────────────────────────────────── */

  function method() {
    const m = D.meta;
    const P = m.periods.reduce((o, p) => (o[p.key] = p, o), {});
    const fam = m.familyWeights || {};
    const q = `<q>¿Cuál es, a su juicio, el principal problema que existe actualmente en España? ¿Y el segundo? ¿Y el tercero?</q>`;
    const flagged = m.flagged.map((f) => `${f.study} (${mon(f.month)}: ${esc(SPL.loc(f).reason)})`).join("; ");
    const defs = SPL.es ? [
      ["La pregunta", `El CIS la plantea abierta y codifica las respuestas: ${q} Una preocupación cuenta si aparece en cualquiera de las tres respuestas, y solo entre quienes la tenían en su cuestionario.`],
      ["Los estudios", `${m.studies} estudios del CIS que la incluyen (${list(m.families.map((f) => FAMILIES[f] || f))}), desde octubre de 2023 hasta el último, el estudio ${m.latest.estudio}, con trabajo de campo del ${day(m.latest.inicio)}${m.latest.fin ? ` al ${day(m.latest.fin)}` : ""}. Leídos desde los microdatos del CIS, entrevista a entrevista.`],
      ["La corrección", `Cada estudio se ajusta por raking al recuerdo de voto del 23-J, al sexo por edad y a la educación: el estimador principal del Observatorio (<code>${esc(m.estimator)}</code>). Las cifras anuales reescalan después cada estudio a su tamaño efectivo y a la fiabilidad de su familia${fam.monografico ? ` (un barómetro cuenta 1; un estudio monográfico, ${SPL.num(fam.monografico, 3)})` : ""}, para que un estudio grande no pese más que varios barómetros.`],
      ["Los tres años", PERIODS.map((k) => `<b>${YEAR[k]}</b>, de ${mon(D.Y[k].from)} a ${mon(D.Y[k].to)}: ${P[k].editions} estudios, ${nfmt(P[k].interviews)} entrevistas`).join("; ") + ". El Año 1 es fijo; el Año 3 son los doce meses que terminan con el último estudio."],
      ["Estudios marcados", `El Observatorio marca un estudio cuando su muestra bruta no supera alguno de sus controles de calidad. ${m.flagged.length} se dibujan en la serie como puntos huecos y quedan fuera de toda cifra anual: ${flagged}.`],
      ["Índice de partidismo (D)", `La disimilitud entre quienes citan una preocupación y el conjunto de los entrevistados, en nueve electorados según la intención de voto actual: la mitad de la suma de las diferencias absolutas entre sus proporciones. Se lee como el porcentaje de los preocupados que tendría que cambiar de electorado para que ambos coincidieran. Sus diferencias positivas suman D, y así se dibujan las barras repartidas.`],
      ["Nacidos fuera", `El CIS solo encuesta a ciudadanos españoles. Nacidos fuera son los españoles nacidos fuera de España, por ascendencia o por nacionalización; la comparación junta los tres años para ganar tamaño.`],
      ["Reprodúcelo", `La instantánea es <code>data/spain/worries-23j-29n.json</code>, generada el ${day(m.built)} por <code>build/worries_29n.py</code>, que ejecuta la agregación del propio Observatorio sobre la copia de su método y de sus datos que guarda el portfolio, y nunca escribe en ellos.`],
    ] : [
      ["The question", `The CIS asks it open-ended and codes the answers: ${q} A worry counts if it is named in any of the three answers, and only among people whose questionnaire offered it.`],
      ["The studies", `${m.studies} CIS studies that ask it (${list(m.families.map((f) => FAMILIES[f] || f))}), from October 2023 to the latest, study ${m.latest.estudio}, fieldwork ${day(m.latest.inicio)}${m.latest.fin ? ` to ${day(m.latest.fin)}` : ""}. Read from the CIS microdata, interview by interview.`],
      ["The correction", `Each study is raked to the vote recalled from 23-J, sex by age and education, the Observatorio's main estimator (<code>${esc(m.estimator)}</code>). Yearly figures then rescale each study to its effective size and its family's reliability${fam.monografico ? ` (a barometer counts 1, a monographic study ${SPL.num(fam.monografico, 3)})` : ""}, so one large study does not outweigh several barometers.`],
      ["The three years", PERIODS.map((k) => `<b>${YEAR[k]}</b>, ${mon(D.Y[k].from)} to ${mon(D.Y[k].to)}: ${P[k].editions} studies, ${nfmt(P[k].interviews)} interviews`).join("; ") + ". Year 1 is fixed; Year 3 is the twelve months that end with the latest study."],
      ["Flagged studies", `The Observatorio flags a study when its raw sample fails one of its quality checks. ${m.flagged.length} are drawn in the series as hollow points and kept out of every yearly figure: ${flagged}.`],
      ["Partisanship index (D)", `The dissimilarity between the people who name a worry and everyone asked, across nine electorates by vote intention today: half the sum of the absolute differences in their shares. It reads as the percentage of the worried who would have to change electorate for the two to match. Its positive differences add up to D, which is how the split bars are drawn.`],
      ["Born abroad", `The CIS samples Spanish nationals only. Born abroad means Spaniards born outside Spain, by descent or by naturalisation; the comparison pools all three years for size.`],
      ["Reproduce it", `The snapshot is <code>data/spain/worries-23j-29n.json</code>, built ${day(m.built)} by <code>build/worries_29n.py</code>, which runs the Observatorio's own aggregation on the portfolio's own copy of its method and data, and never writes to either.`],
    ];
    $("#method-list").innerHTML = defs.map(([t, d]) => `<div class="cw-def"><dt>${t}</dt><dd>${d}</dd></div>`).join("");
  }
})();
