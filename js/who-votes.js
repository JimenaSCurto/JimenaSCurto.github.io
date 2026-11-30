/* ──────────────────────────────────────────────────────────────────
   Who Votes for Each Party (Quién vota a cada partido).

   Draws the whole reading from one snapshot, data/spain/who-votes.json,
   written by build/who_votes_29n.py from the Observatorio's chapter 1 of
   «España tras el 23J» on corrected CIS microdata.

   One party is followed at a time. The followed party wears its own
   colour in every figure; every other party is ink at a quarter of its
   strength. Choosing another party redraws each figure and rewrites each
   section's finding and facts, which are rules over the data, so no
   sentence on the page is typed by hand.

   English and Spanish. Labels for traits and groups come from the
   snapshot (labels.*, both languages); the rules that put them into
   sentences live here, one per language, because Spanish needs its own
   grammar (articles on party names, agreement), not a word-for-word
   copy. js/sp-i18n.js holds the choice and the number formats; when it
   changes, everything below is redrawn and the followed party is kept.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const DATA = "../data/spain/who-votes.json";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The language engine. If it failed to load, the page stays English.
  const SPL = window.SPL || {
    lang: "en", es: false,
    t: (en) => en,
    L: (v) => (v && typeof v === "object" ? v.en : v),
    num: (x, d) => (x < 0 ? "−" : "") + Math.abs(x).toFixed(d || 0),
    signed: (x, d) => { const s = Math.abs(x).toFixed(d); return (+s === 0 ? "±" : x > 0 ? "+" : "−") + s; },
    pct: (x, d) => (x < 0 ? "−" : "") + Math.abs(x).toFixed(d == null ? 1 : d) + "%",
    on: () => {},
  };
  const ES = () => SPL.lang === "es";
  const T = (en, es) => (ES() ? es : en);

  /* Party colours as data/spain/surveys-29n.json carries them. The three
     blocs that are not parties take their names from the snapshot. */
  const PARTY = {
    podemos: { name: "Podemos", color: "#7B2D8E" },
    sumar: { name: "Sumar", color: "#D63384" },
    psoe: { name: "PSOE", color: "#D62B2B" },
    pp: { name: "PP", color: "#1C7CD6" },
    vox: { name: "VOX", color: "#63B22F" },
    salf: { name: "SALF", color: "#333333" },
    otros: { name: "Other parties", color: "#8A929E" },
    abs: { name: "Would not vote", color: "#AEB5BF" },
    ind: { name: "Undecided", color: "#D3D7DD" },
  };
  const FOLLOW = ["psoe", "pp", "vox", "sumar", "podemos", "salf"];
  const P7 = ["podemos", "sumar", "psoe", "pp", "vox", "salf", "otros"];
  const ALL9 = P7.concat(["abs", "ind"]);
  const yearOf = (P) => T({ P1: "Year 1", P2: "Year 2", P3: "Year 3" }[P], { P1: "Año 1", P2: "Año 2", P3: "Año 3" }[P]);
  // Inside a Spanish sentence a year takes its article: "en el año 1".
  const elAño = (P) => `el año ${P.slice(1)}`;

  const ORD = {
    edad: ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"],
    sexo: ["hombre", "mujer"],
    estudios: ["basico", "bach", "fp", "sup"],
    clase: ["alta_media_alta", "media_media", "media_baja", "trabajadora", "baja"],
    ocupacion: ["alta_cualif", "tecnicos_admin", "servicios", "manual", "parado", "estudiante", "domestico", "jubilado"],
    religion: ["cat_pract", "cat_nopract", "otra", "agn_indif", "ateo"],
    ingresos: ["<1100", "1100-1800", "1800-2700", "2700-3900", ">3900"],
    tamuni: ["<10k", "10-50k", "50-100k", "100-400k", ">400k"],
    ideologia: ["1-2", "3-4", "5-6", "7-8", "9-10", "no_ubica"],
    nacimiento: ["es", "origen", "adquirida"],
    sexedad: ["H 18-34", "H 35-54", "H 55+", "M 18-34", "M 35-54", "M 55+"],
  };

  /* How a group reads as a trait of a party's voters, for the portrait's
     headline in English. Ideology is left out on purpose: that a left
     party's voters place themselves on the left is not a portrait. */
  const ADJ = {
    "18-24": "young", "25-34": "young", "35-44": "in their prime", "45-54": "middle-aged", "55-64": "older", "65+": "elderly",
    hombre: "male", mujer: "female",
    basico: "less schooled", bach: "secondary-educated", fp: "vocationally trained", sup: "university-educated",
    alta_media_alta: "well-off", media_media: "middle-class", media_baja: "lower-middle-class", trabajadora: "working-class", baja: "poor",
    alta_cualif: "professional", tecnicos_admin: "white-collar", servicios: "in services", manual: "manual", parado: "out of work",
    estudiante: "studying", domestico: "at home", jubilado: "retired",
    cat_pract: "practising Catholic", cat_nopract: "nominally Catholic", otra: "of other faiths", agn_indif: "agnostic", ateo: "atheist",
  };
  const PORTRAIT = ["edad", "sexo", "estudios", "clase", "religion", "ideologia"];
  /* How a group reads inside a sentence ("strongest among …"). Spanish
     carries its article, so the same phrase serves as subject and object
     ("pesan más los jubilados", "es más fuerte entre la clase media"). */
  const PROSE = {
    "18-24": "18–24-year-olds", "25-34": "25–34-year-olds", "35-44": "35–44-year-olds", "45-54": "45–54-year-olds",
    "55-64": "55–64-year-olds", "65+": "the over-65s", hombre: "men", mujer: "women",
    basico: "people with basic schooling", bach: "people with upper-secondary schooling", fp: "people with vocational training", sup: "university graduates",
    alta_media_alta: "the upper and upper-middle class", media_media: "the middle class", media_baja: "the lower-middle class",
    trabajadora: "the working class", baja: "people who call themselves low-income or poor",
    alta_cualif: "managers and professionals", tecnicos_admin: "technicians and clerks", servicios: "service and sales workers",
    manual: "manual and farm workers", parado: "the unemployed", estudiante: "students", domestico: "people in home duties", jubilado: "pensioners",
    cat_pract: "practising Catholics", cat_nopract: "non-practising Catholics", otra: "believers of other religions",
    agn_indif: "agnostics and the indifferent", ateo: "atheists",
    "<1100": "households under €1,100 a month", "1100-1800": "households on €1,100–1,800", "1800-2700": "households on €1,800–2,700",
    "2700-3900": "households on €2,700–3,900", ">3900": "households over €3,900",
    "<10k": "towns under 10,000", "10-50k": "towns of 10,000–50,000", "50-100k": "towns of 50,000–100,000",
    "100-400k": "cities of 100,000–400,000", ">400k": "cities over 400,000",
    es: "the Spain-born", origen: "Spaniards born abroad by descent", adquirida: "naturalised Spaniards born abroad",
  };
  const PROSE_ES = {
    "18-24": "los de 18 a 24 años", "25-34": "los de 25 a 34 años", "35-44": "los de 35 a 44 años", "45-54": "los de 45 a 54 años",
    "55-64": "los de 55 a 64 años", "65+": "los mayores de 65 años", hombre: "los hombres", mujer: "las mujeres",
    basico: "quienes tienen estudios básicos", bach: "quienes tienen bachillerato", fp: "quienes tienen formación profesional", sup: "los universitarios",
    alta_media_alta: "la clase alta y media alta", media_media: "la clase media", media_baja: "la clase media baja",
    trabajadora: "la clase trabajadora", baja: "quienes se consideran de clase baja o pobres",
    alta_cualif: "los directivos y profesionales", tecnicos_admin: "los técnicos y administrativos", servicios: "los trabajadores de servicios y comercio",
    manual: "los trabajadores manuales y agrarios", parado: "los parados", estudiante: "los estudiantes", domestico: "quienes se dedican a las labores del hogar", jubilado: "los jubilados",
    cat_pract: "los católicos practicantes", cat_nopract: "los católicos no practicantes", otra: "los creyentes de otras religiones",
    agn_indif: "los agnósticos e indiferentes", ateo: "los ateos",
    "<1100": "los hogares de menos de 1.100 € al mes", "1100-1800": "los hogares de 1.100 a 1.800 €", "1800-2700": "los hogares de 1.800 a 2.700 €",
    "2700-3900": "los hogares de 2.700 a 3.900 €", ">3900": "los hogares de más de 3.900 €",
    "<10k": "los municipios de menos de 10.000 habitantes", "10-50k": "los municipios de 10.000 a 50.000", "50-100k": "los municipios de 50.000 a 100.000",
    "100-400k": "las ciudades de 100.000 a 400.000", ">400k": "las ciudades de más de 400.000",
    es: "los nacidos en España", origen: "los nacidos fuera con nacionalidad de origen", adquirida: "los nacidos fuera y nacionalizados",
  };
  /* A trait as a Spanish noun with its article, for sentences. */
  const TRAIT_ES = {
    edad: "la edad", sexo: "el sexo", estudios: "los estudios", clase: "la clase", ocupacion: "la ocupación",
    religion: "la religión", ingresos: "los ingresos", tamuni: "el tamaño del municipio", ideologia: "la ideología",
    nacimiento: "el lugar de nacimiento", sexedad: "el sexo y la edad", ccaa: "la comunidad autónoma",
  };
  const ADJ_TRAITS = ["edad", "sexo", "estudios", "clase", "religion", "ocupacion"];
  const SOCIAL = ["clase", "estudios", "ocupacion", "religion", "ingresos", "tamuni", "nacimiento"];

  const MONTHS = {
    en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"],
    long: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  };
  const mon = (ym) => `${MONTHS[ES() ? "es" : "en"][+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
  const day = (iso) => (ES()
    ? `${+iso.slice(8, 10)} de ${MONTHS.long[+iso.slice(5, 7) - 1]} de ${iso.slice(0, 4)}`
    : `${+iso.slice(8, 10)} ${MONTHS.en[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`);
  const bad = (v) => v == null || isNaN(v);
  const f0 = (v) => (bad(v) ? "·" : SPL.num(v, 0));
  const f1 = (v) => (bad(v) ? "·" : SPL.num(v, 1));
  const fx = (v, d) => (bad(v) ? "·" : SPL.num(v, d));
  const sg = (v, d = 1) => (bad(v) ? "·" : SPL.signed(v, d));
  const pc = (v, d = 1) => (bad(v) ? "·" : SPL.pct(v, d));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const nb = (s) => `<span style="white-space:nowrap">${s}</span>`;
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const list = (xs) => {
    if (xs.length < 2) return xs.join("");
    return `${xs.slice(0, -1).join(", ")} ${T("and", "y")} ${xs[xs.length - 1]}`;
  };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function el(tag, at, inner) {
    let a = "";
    for (const [k, v] of Object.entries(at || {})) {
      if (v == null || v === false) continue;
      a += ` ${k}="${typeof v === "number" ? Math.round(v * 100) / 100 : esc(v)}"`;
    }
    return inner == null ? `<${tag}${a}/>` : `<${tag}${a}>${inner}</${tag}>`;
  }

  // Text is measured, not guessed, wherever a label column has to fit
  // both languages ("Women" and "Mujeres" are not the same width).
  const ctxW = document.createElement("canvas").getContext("2d");
  const measure = (txt, font) => { ctxW.font = `${font} Archivo, sans-serif`; return ctxW.measureText(String(txt)).width; };
  const widest = (xs, font) => Math.max(0, ...xs.map((x) => measure(x, font)));

  /* ── Colour: the Darkened Ink Rule ──────────────────────────────── */

  const hexRgb = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const lum = (c) => {
    const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const inkCache = {};
  function ink(k) {
    if (inkCache[k]) return inkCache[k];
    if (["otros", "abs", "ind"].includes(k)) return (inkCache[k] = "#434b58");
    const rgb = hexRgb(PARTY[k].color);
    let out = PARTY[k].color;
    for (let i = 0; i <= 18; i++) {
      const c = rgb.map((v) => Math.round(v * (1 - i * 0.05)));
      if (contrast(c, [255, 255, 255]) >= 4.5) { out = "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); break; }
    }
    return (inkCache[k] = out);
  }

  /* ── Names ──────────────────────────────────────────────────────── */

  // A party's name, or a bloc's in the reader's language.
  const pname = (k) => {
    if (k === "ALL") return T("All adults", "Todos los adultos");
    const g = D && D.labels && D.labels.groups && D.labels.groups[k];
    return g ? SPL.L(g) : PARTY[k].name;
  };
  // The followed party is named in its own darkened ink; every other
  // party in Ink Two, so only one name on the page carries a hue.
  const pn = (k) => `<span class="pn" style="color:${k === focus ? ink(k) : "#434b58"}">${esc(pname(k))}</span>`;
  // Spanish puts an article before PSOE and PP ("el PP", "del PSOE") and
  // none before VOX, Sumar, Podemos or SALF. One helper writes all four
  // forms, as a coloured name (html) or as plain text (scopes, charts,
  // tips; party names carry nothing that needs escaping).
  const ART = { psoe: true, pp: true };
  function sp(k, form, plain) {
    const name = plain ? pname(k) : pn(k);
    const a = ART[k];
    if (form === "El") return a ? `El ${name}` : name;
    if (form === "el") return a ? `el ${name}` : name;
    if (form === "del") return a ? `del ${name}` : `de ${name}`;
    if (form === "al") return a ? `al ${name}` : `a ${name}`;
    return name;
  }
  const cl = (c) => SPL.L(((D && D.labels && D.labels.cats) || {})[c]) || c;
  const trait = (v) => SPL.L(((D && D.labels && D.labels.traits) || {})[v]) || v;
  const hasTrait = (v) => !!(D.labels && D.labels.traits && D.labels.traits[v]);
  const prose = (c) => (ES() ? PROSE_ES[c] : PROSE[c]) || lc(cl(c));
  // A group as it goes into a sentence, escaped, with any hyphenated word
  // ("35–44-year-olds", "over-65s") kept whole so a phone cannot break it.
  // A span, not U+2011: Archivo has no glyph for the non-breaking hyphen.
  const pr = (c) => esc(prose(c)).replace(/(\S*-\S*)/g, '<span style="white-space:nowrap">$1</span>');
  // A trait inside a sentence: "class" / "la clase"; bare, for labels: "clase".
  const tnBare = (v) => esc(lc(trait(v).split(",")[0]));
  const tnSay = (v) => (ES() ? esc(TRAIT_ES[v] || tnBare(v)) : tnBare(v));
  // Spanish verbs agree: one singular group takes "pesa", anything else "pesan".
  const plural = (xs) => xs.length > 1 || !/^(la|el)\s/.test(xs[0] || "");
  // An age band's bounds, from its code: "35-44" → 35 and 44; "65+" → 65.
  const lo = (c) => c.slice(0, 2);
  const hi = (c) => (c.split("-")[1] || "");
  const ageEs = (c) => (c === "65+" ? "65 años o más" : `${lo(c)} a ${hi(c)} años`);

  // In a bar, every party but the followed one is a pale tint of its own
  // colour (a quarter of its strength); the non-party blocs keep their grey.
  const fill = (k) => (k === focus || !FOLLOW.includes(k) ? PARTY[k].color : alpha(PARTY[k].color, 0.26));
  const textInk = (k) => (k === focus ? ink(k) : "#434b58");
  const alpha = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };
  const GREY = "rgba(21,24,29,0.22)";

  /* ── State ──────────────────────────────────────────────────────── */

  let D = null, focus = "pp";
  const mount = $("#wv");
  const tips = new Map();
  let tipSeq = 0;
  const tip = (html) => { const id = "t" + ++tipSeq; tips.set(id, html); return id; };

  fetch(DATA)
    .then((r) => { if (!r.ok) throw new Error(`${r.status} on ${DATA}`); return r.json(); })
    .then((d) => { D = d; start(); })
    .catch((err) => {
      console.error("who-votes:", err);
      mount.insertAdjacentHTML("beforeend", `<p class="wv-fail">${T("This reading could not load its data", "Esta lectura no ha podido cargar sus datos")} (<code>data/spain/who-votes.json</code>).</p>`);
    });

  const size = (P, k) => (D.size[P][k] || {}).sh;
  const prof = (P, v) => D.profiles[P][v] || { cats: {} };
  const cat = (P, v, c) => (prof(P, v).cats || {})[c];

  function start() {
    // The followed party at first is the largest electorate in Year 3.
    focus = FOLLOW.reduce((a, b) => (size("P3", b) > size("P3", a) ? b : a), "psoe");
    const hash = location.hash.slice(1).toLowerCase();
    if (FOLLOW.includes(hash)) focus = hash;
    paintIcons();
    chips();
    dock();
    lede();
    drawAll();
    tables();
    method();
    wireTips();
    let w = innerWidth;
    addEventListener("resize", () => {
      if (Math.abs(innerWidth - w) < 4) return;
      w = innerWidth;
      clearTimeout(start.t);
      start.t = setTimeout(drawAll, 120);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawAll);
    // A new language rewrites every sentence and label; the followed
    // party, the open tables and the scroll position stay as they were.
    SPL.on(() => { showTip(null); lede(); drawAll(); tables(); method(); });
  }

  function lede() {
    const m = D.meta, P = m.periods;
    $("#wv-lede").innerHTML = T(
      `Every Spanish electorate measured against the adults it is drawn from: ${f0(m.interviews)} interviews in ${m.studies} CIS studies, from ${mon(P[0].from)} to ${mon(P[P.length - 1].to)}, reweighted by the Observatorio.`,
      `Cada electorado español, medido frente a los adultos de los que sale: ${f0(m.interviews)} entrevistas en ${m.studies} estudios del CIS, de ${mon(P[0].from)} a ${mon(P[P.length - 1].to)}, reponderadas por el Observatorio.`);
  }

  /* ── Following a party ──────────────────────────────────────────── */

  function chips() {
    const host = $("#wv-chips");
    host.innerHTML = FOLLOW.map((k) => `<button type="button" class="wv-chip" data-k="${k}" aria-pressed="false"><i class="sq" style="background:${PARTY[k].color}"></i>${esc(PARTY[k].name)}</button>`).join("");
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-k]");
      if (b) follow(b.dataset.k);
    });
  }

  function follow(k) {
    if (!FOLLOW.includes(k) || k === focus) return;
    focus = k;
    history.replaceState(null, "", `${location.pathname}${location.search}#${k}`);
    drawAll(true);
  }

  function setChips() {
    $$("#wv-chips [data-k]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === focus)));
    document.documentElement.style.setProperty("--party", PARTY[focus].color);
    document.documentElement.style.setProperty("--party-ink", ink(focus));
  }

  function dock() {
    const bar = $("#wv-follow");
    if (!bar || !("IntersectionObserver" in window)) return;
    const s = document.createElement("div");
    s.style.height = "1px";
    s.setAttribute("aria-hidden", "true");
    bar.parentNode.insertBefore(s, bar);
    new IntersectionObserver(([e]) => bar.classList.toggle("is-stuck", !e.isIntersecting), { threshold: 0 }).observe(s);
  }

  function drawAll(swap) {
    if (!D) return;
    tips.clear();
    setChips();
    const parts = [sizeSection, portrait, age, sex, social, separate, ideology];
    parts.forEach((f) => f());
    if (swap && !still) {
      $$(".wv-card .wv-chart, .wv-rail").forEach((n) => {
        n.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      });
    }
  }

  /* ── Tooltip ────────────────────────────────────────────────────── */

  const tipEl = $("#wv-tip");
  function showTip(html, x, y) {
    if (!html) { tipEl.hidden = true; return; }
    tipEl.innerHTML = html;
    tipEl.hidden = false;
    const r = tipEl.getBoundingClientRect();
    let l = x + 14, t = y + 14;
    if (l + r.width > innerWidth - 8) l = x - r.width - 14;
    if (t + r.height > innerHeight - 8) t = y - r.height - 14;
    tipEl.style.transform = `translate(${Math.round(l)}px, ${Math.round(t)}px)`;
  }
  function wireTips() {
    document.addEventListener("pointermove", (e) => {
      const t = e.target.closest && e.target.closest("[data-tip]");
      showTip(t ? tips.get(t.getAttribute("data-tip")) : null, e.clientX, e.clientY);
    });
    addEventListener("scroll", () => showTip(null), { passive: true });
    document.addEventListener("click", (e) => {
      const t = e.target.closest && e.target.closest("[data-tip]");
      if (t && e.pointerType && e.pointerType !== "mouse") showTip(tips.get(t.getAttribute("data-tip")), e.clientX, e.clientY);
      const k = e.target.closest && e.target.closest("[data-follow]");
      if (k) follow(k.getAttribute("data-follow"));
    });
  }

  const icon = (d, s = 14) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  function paintIcons() {
    const a = $(".wv-up");
    if (a && !a.querySelector("svg")) a.insertAdjacentHTML("afterbegin", icon('<path d="M19 12H6M11 6l-6 6 6 6"/>'));
    $$(".wv-numbers summary").forEach((s) => { if (!s.querySelector("svg")) s.insertAdjacentHTML("afterbegin", icon('<path d="M9 6l6 6-6 6"/>', 13)); });
  }

  const W = (id) => Math.max(280, Math.floor($(id).clientWidth));
  // The followed party's own figure for a section, set in its rail under a
  // rule in its colour: label over figure, a short line under it.
  function now(sec, label, fig, sub, plain) {
    let n = $(`#${sec}-now`);
    if (!n) {
      $(`#${sec} .wv-rail .wv-facts`).insertAdjacentHTML("beforebegin", `<div class="wv-now" id="${sec}-now"></div>`);
      n = $(`#${sec}-now`);
    }
    n.classList.toggle("is-ink", !!plain);
    n.innerHTML = `<span class="lbl">${label}</span><b class="fig">${fig}</b>${sub ? `<span class="sub">${sub}</span>` : ""}`;
  }
  const facts = (id, items) => { $(id).innerHTML = items.filter(Boolean).map((x) => `<li>${x}</li>`).join(""); };
  const yr = (P) => { const p = D.meta.periods.find((x) => x.key === P); return p ? `${mon(p.from)} – ${mon(p.to)}` : ""; };

  /* ── 1.1 · All adults, one bar ──────────────────────────────────── */

  function sizeSection() {
    const parties = FOLLOW.slice();
    const biggest = parties.reduce((a, b) => (size("P3", b) > size("P3", a) ? b : a));
    const ind = size("P3", "ind");
    $("#size-h").innerHTML = ind > size("P3", biggest)
      ? T(`The undecided are the largest bloc: <b>${pc(ind, 0)}</b> of adults, more than any party.`,
        `Los indecisos son el bloque más grande: el <b>${pc(ind, 0)}</b> de los adultos, más que cualquier partido.`)
      : T(`${pn(biggest)} is the largest electorate, at ${pc(size("P3", biggest), 0)} of adults.`,
        `${sp(biggest, "El")} tiene el electorado más grande: el ${pc(size("P3", biggest), 0)} de los adultos.`);
    $("#size-scope").textContent = T(
      `Share of all adults, not of decided voters. Year 1 (${yr("P1")}) above, Year 3 (${yr("P3")}) below.`,
      `Porcentaje sobre todos los adultos, no sobre los decididos. Arriba, el año 1 (${yr("P1")}); abajo, el año 3 (${yr("P3")}).`);
    const rel = parties.filter((k) => size("P1", k) >= 2).map((k) => ({ k, r: size("P3", k) / size("P1", k) - 1 }));
    const up = rel.slice().sort((a, b) => b.r - a.r)[0], down = rel.slice().sort((a, b) => a.r - b.r)[0];
    const two = ["psoe", "pp"].map((k) => `${pn(k)} <b>${f1(size("P1", k))} → ${pc(size("P3", k))}</b>`).join("; ");
    const dP = size("P3", "psoe") - size("P1", "psoe"), dQ = size("P3", "pp") - size("P1", "pp");
    const both = dP < 0 && dQ < 0 ? T("The two largest parties both fell", "Los dos grandes partidos cayeron")
      : dP > 0 && dQ > 0 ? T("The two largest parties both grew", "Los dos grandes partidos crecieron")
        : T("The two largest parties", "Los dos grandes partidos");
    facts("#size-facts", [
      up && up.r > 0 ? T(`${pn(up.k)} grew by <b>${pc(up.r * 100, 0)}</b>, from ${pc(size("P1", up.k))} to <b>${pc(size("P3", up.k))}</b> of adults.`,
        `${sp(up.k, "El")} creció un <b>${pc(up.r * 100, 0)}</b>: del ${pc(size("P1", up.k))} al <b>${pc(size("P3", up.k))}</b> de los adultos.`) : "",
      down && down.r < 0 ? T(`${pn(down.k)} shrank by <b>${pc(-down.r * 100, 0)}</b>, from ${pc(size("P1", down.k))} to <b>${pc(size("P3", down.k))}</b>.`,
        `${sp(down.k, "El")} se encogió un <b>${pc(-down.r * 100, 0)}</b>: del ${pc(size("P1", down.k))} al <b>${pc(size("P3", down.k))}</b>.`) : "",
      `${both}: ${two}.`,
    ]);

    const W0 = W("#chart-size"), G = 62, w = W0 - G;
    const y1 = 8, h1 = 12, y3 = 70, h3 = 46;
    const tot = (P) => ALL9.reduce((s, k) => s + (size(P, k) || 0), 0);
    const spans = (P) => { let acc = 0; const T0 = tot(P); return ALL9.map((k) => { const a = acc; acc += (size(P, k) || 0) / T0 * w; return { k, x: a, w: acc - a }; }); };
    const s1 = spans("P1"), s3 = spans("P3");
    const aria = T("All adults as one bar, Year 1 and Year 3, by electorate", "Todos los adultos en una sola barra, año 1 y año 3, por electorado");
    let svg = el("text", { class: "cap", x: -G, y: y1 + 10 }, yearOf("P1")) + el("text", { class: "cap", x: -G, y: y3 + h3 / 2 + 4 }, yearOf("P3"));
    ALL9.forEach((k, i) => {
      const a = s1[i], b = s3[i], col = PARTY[k].color, on = k === focus;
      const id = tip(`<h4 style="color:${ink(k)}">${esc(pname(k))}</h4><table>${["P1", "P2", "P3"].map((P) => `<tr><td>${yearOf(P)}</td><td>${pc(size(P, k))}</td></tr>`).join("")}</table><p>${T("Share of all adults interviewed.", "Porcentaje sobre todos los adultos entrevistados.")}</p>`);
      const rib = !FOLLOW.includes(k) ? alpha(col === "#D3D7DD" ? "#9aa3b0" : col, 0.12) : alpha(col, on ? 0.32 : 0.07);
      svg += el("path", { d: `M${a.x + 0.5},${y1 + h1}L${a.x + a.w - 0.5},${y1 + h1}L${b.x + b.w - 0.5},${y3}L${b.x + 0.5},${y3}Z`, fill: rib });
      svg += el("rect", { x: a.x, y: y1, width: Math.max(0, a.w - 2), height: h1, fill: fill(k), rx: 1.5, "data-tip": id });
      svg += el("rect", { x: b.x, y: y3, width: Math.max(0, b.w - 2), height: h3, fill: fill(k), rx: 3, "data-tip": id, ...(FOLLOW.includes(k) ? { "data-follow": k, style: "cursor:pointer" } : {}) });
      if (on) svg += el("rect", { x: b.x - 2.5, y: y3 - 2.5, width: b.w + 3, height: h3 + 5, fill: "none", stroke: "#15181d", "stroke-width": 2, rx: 5 });
    });
    const valOf = (k) => `${pc(size("P3", k))}  ${sg(size("P3", k) - size("P1", k))}`;
    // Too narrow for labels under each segment: a key in three columns,
    // each name beside its square, in the bar's own order.
    if (w < 640) {
      const colW = W0 / 3, ky = y3 + h3 + 26;
      ALL9.forEach((k, i) => {
        const x = -G + (i % 3) * colW, yy = ky + Math.floor(i / 3) * 36, on = k === focus;
        svg += el("rect", { x, y: yy - 9, width: 9, height: 9, rx: 2, fill: fill(k) });
        svg += el("text", { x: x + 14, y: yy, class: `lab${on ? " on" : ""}`, style: `font-weight:700;font-size:11.5px;fill:${textInk(k)}` }, esc(pname(k)));
        svg += el("text", { x: x + 14, y: yy + 14, class: `val${on ? " on" : ""}`, style: "font-size:11px" }, valOf(k));
      });
      const H = ky + 3 * 36;
      $("#chart-size").innerHTML = el("svg", { class: "wv-svg", width: W0, height: H, viewBox: `${-G} 0 ${W0} ${H}`, role: "img", "aria-label": aria }, svg);
      return;
    }
    // Labels under the bar, in Ink. A label first slides along its row to
    // the next free place; only if that is too far does it drop a row.
    const labs = [];
    const placed = [[], []];
    s3.forEach((b) => {
      const k = b.k, name = pname(k), v = valOf(k);
      const tw = Math.max(measure(name, "700 12px"), measure(v, "500 11.5px")) + 12;
      const cx = b.x + b.w / 2;
      const ideal = Math.max(0, Math.min(w - tw, cx - tw / 2));
      const free = (r, xx) => placed[r].every((p) => xx + tw <= p.x || xx >= p.x + p.w);
      let row = 0, x = ideal;
      if (!free(0, x)) {
        const last = placed[0][placed[0].length - 1];
        const slid = last ? last.x + last.w : x;
        if (slid - ideal <= 90 && slid + tw <= w && free(0, slid)) x = slid;
        else { row = 1; x = ideal; if (!free(1, x)) { const l1 = placed[1][placed[1].length - 1]; x = Math.min(w - tw, l1.x + l1.w); } }
      }
      placed[row].push({ x, w: tw });
      labs.push({ k, x, row, cx, name, v });
    });
    const ly = y3 + h3 + 22;
    labs.forEach((l) => {
      const yy = ly + l.row * 38;
      const on = l.k === focus;
      const lx = l.x + 6;
      const d = Math.abs(lx - l.cx) < 3
        ? `M${l.cx},${y3 + h3 + 3}V${yy - 13}`
        : `M${l.cx},${y3 + h3 + 3}V${y3 + h3 + 9}H${lx}V${yy - 13}`;
      svg += el("path", { d, fill: "none", stroke: "#c3c9d1", "stroke-width": 1 });
      svg += el("text", { x: lx, y: yy, class: `lab${on ? " on" : ""}`, style: `font-weight:700;fill:${textInk(l.k)}` }, esc(l.name));
      svg += el("text", { x: lx, y: yy + 14, class: `val${on ? " on" : ""}` }, esc(l.v));
    });
    const H = ly + (placed[1].length ? 38 : 0) + 22;
    $("#chart-size").innerHTML = el("svg", { class: "wv-svg", width: W0, height: H, viewBox: `${-G} 0 ${W0} ${H}`, role: "img", "aria-label": aria }, svg);
  }

  /* ── 1.2 · The portrait ─────────────────────────────────────────── */

  function portrait() {
    const k = focus;
    const over = (P, v, c) => { const x = cat(P, v, c); return x && x.comp ? x.comp[k] - x.sh : null; };
    // The headline: the most over-represented group in each trait, the
    // three strongest traits. English says them as adjectives ("lean
    // male, older"); Spanish as the groups that weigh more among its
    // voters ("pesan más los hombres, los mayores de 65 años").
    const best = ADJ_TRAITS.map((v) => {
      const cs = ORD[v].map((c) => ({ v, c, d: over("P3", v, c) })).filter((x) => x.d != null).sort((a, b) => b.d - a.d);
      return cs[0];
    }).filter(Boolean).sort((a, b) => b.d - a.d);
    const adj = [];
    best.forEach((x) => { const a = ES() ? PROSE_ES[x.c] : ADJ[x.c]; if (a && !adj.includes(a) && adj.length < 3) adj.push(a); });
    $("#portrait-h").innerHTML = T(`${pn(k)} voters lean ${list(adj)}.`,
      `Entre los votantes ${sp(k, "del")} ${plural(adj) ? "pesan" : "pesa"} más ${esc(list(adj))}.`);
    $("#portrait-scope").textContent = T(
      "Who makes up its voters against who makes up all adults, Year 3. Bars to the right: a group its voters over-represent. Ring: Year 1.",
      "Quién forma su electorado frente a quién forma el conjunto de los adultos, año 3. Barra a la derecha: un grupo que sus votantes sobrerrepresentan. Anillo: año 1.");
    const all = ADJ_TRAITS.flatMap((v) => ORD[v].map((c) => ({ v, c, d: over("P3", v, c), x: cat("P3", v, c) }))).filter((r) => r.d != null);
    const top = all.slice().sort((a, b) => b.d - a.d).slice(0, 2);
    const low = all.slice().sort((a, b) => a.d - b.d)[0];
    now("portrait", T("Most over-represented", "El más sobrerrepresentado"), `${sg(top[0].d)} pt`,
      T(`${esc(cl(top[0].c))}: ${pc(top[0].x.comp[k])} of its voters, ${pc(top[0].x.sh)} of adults`,
        `${top[0].v === "edad" ? `De ${ageEs(top[0].c)}` : esc(cl(top[0].c))}: el ${pc(top[0].x.comp[k])} de sus votantes, el ${pc(top[0].x.sh)} de los adultos`));
    facts("#portrait-facts", [
      top[1] ? T(`Next: ${pr(top[1].c)}, <b>${pc(top[1].x.comp[k])}</b> of its voters against ${pc(top[1].x.sh)} of adults.`,
        `Después, ${pr(top[1].c)}: el <b>${pc(top[1].x.comp[k])}</b> de sus votantes frente al ${pc(top[1].x.sh)} de los adultos.`) : "",
      low ? T(`Least like it: ${pr(low.c)}, <b>${pc(low.x.comp[k])}</b> of its voters against ${pc(low.x.sh)} of adults.`,
        `Los menos representados, ${pr(low.c)}: el <b>${pc(low.x.comp[k])}</b> de sus votantes frente al ${pc(low.x.sh)} de los adultos.`) : "",
    ]);

    const w = W("#chart-portrait");
    const cols = w >= 760 ? 2 : 1;
    const gap = 36, cw = (w - gap * (cols - 1)) / cols;
    const labFont = cw < 360 ? "500 11px" : "500 12px";
    const labs = PORTRAIT.flatMap((v) => ORD[v].map(cl));
    const labW = Math.min(Math.max(110, widest(labs, labFont) + 4), cw * 0.44), valW = 52, rowH = 22;
    const max = Math.ceil(Math.max(5, ...PORTRAIT.flatMap((v) => ORD[v].flatMap((c) => [over("P1", v, c), over("P3", v, c)].filter((x) => x != null).map(Math.abs)))) / 5) * 5;
    const x0 = labW + 8, x1 = cw - valW - 6, mid = (x0 + x1) / 2;
    const sx = (d) => mid + (d / max) * ((x1 - x0) / 2);
    const col = PARTY[k].color;
    const blocks = PORTRAIT.map((v) => {
      const rows = ORD[v].filter((c) => cat("P3", v, c) && cat("P3", v, c).comp);
      let s = el("text", { class: "trait", x: 0, y: 12 }, esc(trait(v)));
      s += el("line", { class: "zero", x1: mid, x2: mid, y1: 20, y2: 24 + rows.length * rowH });
      rows.forEach((c, i) => {
        const y = 24 + i * rowH, x3 = cat("P3", v, c), d3 = over("P3", v, c), d1 = over("P1", v, c);
        const id = tip(`<h4>${esc(cl(c))}</h4><table><tr><td>${T(`Of ${esc(pname(k))} voters, ${yearOf("P3")}`, `De los votantes ${sp(k, "del", true)}, año 3`)}</td><td>${pc(x3.comp[k])}</td></tr><tr><td>${T("Of all adults", "Del total de adultos")}</td><td>${pc(x3.sh)}</td></tr><tr><td>${T("Over or under", "Por encima o por debajo")}</td><td>${sg(d3)} pt</td></tr>${d1 != null ? `<tr><td>${yearOf("P1")}</td><td>${sg(d1)} pt</td></tr>` : ""}</table>`);
        const a = Math.min(sx(0), sx(d3)), bw = Math.abs(sx(d3) - sx(0));
        s += el("rect", { class: "hit", x: 0, y: y + 1, width: cw, height: rowH - 2, "data-tip": id });
        s += el("text", { class: "lab", x: labW, y: y + rowH / 2 + 4, "text-anchor": "end", style: cw < 360 ? "font-size:11px" : null }, esc(cl(c)));
        s += el("rect", { x: a, y: y + 5, width: Math.max(1, bw), height: rowH - 10, rx: 2, fill: d3 >= 0 ? col : alpha(col, 0.32), "pointer-events": "none" });
        if (d1 != null) s += el("circle", { cx: sx(d1), cy: y + rowH / 2, r: 3.4, fill: "#fff", stroke: "#15181d", "stroke-width": 1.4, "pointer-events": "none" });
        s += el("text", { class: `val${Math.abs(d3) >= 5 ? " on" : ""}`, x: cw, y: y + rowH / 2 + 4, "text-anchor": "end" }, sg(d3));
      });
      const H = 28 + rows.length * rowH;
      return { s, H };
    });
    // Flow the six blocks into the columns, tallest-first balancing.
    const colsH = Array(cols).fill(0), colsS = Array.from({ length: cols }, () => "");
    blocks.forEach((b) => {
      const i = colsH.indexOf(Math.min(...colsH));
      colsS[i] += `<g transform="translate(${i * (cw + gap)},${colsH[i]})">${b.s}</g>`;
      colsH[i] += b.H + 18;
    });
    const H = Math.max(...colsH);
    const capFits = (t) => measure(t.toUpperCase(), "600 10.5px") * 1.12 <= w;
    const longCap = T(`Points over or under all adults · scale ±${max}`, `Puntos por encima o por debajo del total · escala ±${max}`);
    const axis = el("text", { class: "cap", x: 0, y: H + 8 }, capFits(longCap) ? longCap : T(`Points over or under · ±${max}`, `Puntos sobre o bajo el total · ±${max}`));
    $("#chart-portrait").innerHTML = el("svg", { class: "wv-svg", width: w, height: H + 14, viewBox: `0 0 ${w} ${H + 14}`, role: "img", "aria-label": T(`Who makes up ${pname(k)}'s voters against all adults`, `Quién forma el electorado ${sp(k, "del", true)} frente al total de adultos`) }, colsS.join("") + axis);
  }

  /* ── 1.3 · Age ──────────────────────────────────────────────────── */

  function age() {
    const v = "edad", bands = ORD.edad, k = focus;
    const vote = (P, c, p) => ((cat(P, v, c) || {}).vote || {})[p];
    const leads = bands.map((c) => FOLLOW.reduce((a, b) => ((vote("P3", c, b) || 0) > (vote("P3", c, a) || 0) ? b : a), "psoe"));
    const runs = [];
    leads.forEach((p, i) => { if (runs.length && runs[runs.length - 1].p === p) runs[runs.length - 1].to = i; else runs.push({ p, from: i, to: i }); });
    const last = bands.length - 1;
    const span = (r) => (r.from === 0 && r.to < last
      ? T(`under ${lo(bands[r.to + 1])}`, `entre los menores de ${lo(bands[r.to + 1])}`)
      : r.to === last && r.from > 0
        ? T(`from ${lo(bands[r.from])}`, `desde los ${lo(bands[r.from])}`)
        : T(`at ${lo(bands[r.from])}–${hi(bands[r.to])}`, `entre los ${lo(bands[r.from])} y los ${hi(bands[r.to])}`));
    const v3 = bands.map((c) => vote("P3", c, k)), v1 = bands.map((c) => vote("P1", c, k));
    const iHi = v3.indexOf(Math.max(...v3)), iLo = v3.indexOf(Math.min(...v3));
    const mean = v3.reduce((t, x) => t + (x || 0), 0) / v3.length || 1;
    const slope = (v3[v3.length - 1] - v3[0]) / mean;
    $("#age-h").innerHTML = Math.abs(slope) < 0.2
      ? T(`${pn(k)} draws much the same at every age.`, `${sp(k, "El")} recibe un apoyo parecido a todas las edades.`)
      : slope > 0
        ? T(`${pn(k)} grows with age: strongest among ${pr(bands[iHi])}.`, `${sp(k, "El")} crece con la edad: es más fuerte entre ${pr(bands[iHi])}.`)
        : T(`${pn(k)} is a younger vote: strongest among ${pr(bands[iHi])}.`, `${sp(k, "El")} es un voto más joven: es más fuerte entre ${pr(bands[iHi])}.`);
    $("#age-scope").textContent = T(
      `Decided vote within each age group. Bold line: ${pname(k)} in Year 3; faint: Year 1; grey: the other parties.`,
      `Voto decidido dentro de cada grupo de edad. Línea gruesa: ${sp(k, "el", true)} en el año 3; tenue: año 1; gris: los demás partidos.`);
    now("age", T(`Among ${esc(cl(bands[iHi]))}`, `De ${ageEs(bands[iHi])}`), pc(v3[iHi]),
      T(`${pc(v3[iLo])} among ${esc(cl(bands[iLo]))}`, `${pc(v3[iLo])} entre los de ${ageEs(bands[iLo])}`));
    const ch = bands.map((c, i) => ({ c, d: v3[i] - v1[i] })).sort((a2, b2) => Math.abs(b2.d) - Math.abs(a2.d))[0];
    facts("#age-facts", [
      T(`Its largest move since Year 1: <b>${sg(ch.d)} points</b> among ${pr(ch.c)}.`,
        `Su mayor cambio desde el año 1: <b>${sg(ch.d)} puntos</b> entre ${pr(ch.c)}.`),
      runs.length > 1
        ? T(`The lead passes with age: ${runs.map((r) => `${pn(r.p)} ${span(r)}`).join(", ")}.`,
          `El liderazgo cambia con la edad: ${list(runs.map((r) => `${sp(r.p, "el")} ${span(r)}`))}.`)
        : T(`${pn(runs[0].p)} leads at every age.`, `${sp(runs[0].p, "El")} lidera a todas las edades.`),
    ]);

    const leadsCap = T("Leads", "Lidera");
    const w = W("#chart-age"), H = 300, L = Math.max(34, Math.ceil(measure(leadsCap.toUpperCase(), "600 10.5px") * 1.12) + 10), R = w - 80, Tp = 14, B = H - 54;
    const max = Math.ceil(Math.max(...FOLLOW.flatMap((p) => bands.map((c) => Math.max(vote("P3", c, p) || 0, vote("P1", c, p) || 0)))) / 10) * 10;
    const x = (i) => L + 10 + (i / (bands.length - 1)) * (R - L - 20);
    const y = (val) => B - (val / max) * (B - Tp);
    let s2 = "";
    for (let g = 0; g <= max; g += 10) s2 += el("line", { x1: L, x2: R, y1: y(g), y2: y(g), stroke: "#e3e6eb" }) + el("text", { x: L - 8, y: y(g) + 3.5, "text-anchor": "end", class: "val", style: "font-weight:500;font-size:10.5px;fill:#626b7a" }, g === max ? pc(g, 0) : String(g));
    const path = (vals) => vals.map((val, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(val || 0).toFixed(1)}`).join("");
    // The other parties: grey, unnamed at the end (hover names them; a
    // click follows them). Only the followed line is named.
    FOLLOW.filter((p) => p !== k).forEach((p) => {
      s2 += el("path", { d: path(bands.map((c) => vote("P3", c, p))), fill: "none", stroke: GREY, "stroke-width": 1.5 });
      s2 += el("path", { d: path(bands.map((c) => vote("P3", c, p))), fill: "none", stroke: "transparent", "stroke-width": 20, "data-follow": p, style: "cursor:pointer;pointer-events:stroke", "data-tip": tip(`<h4>${esc(pname(p))}</h4><table>${bands.map((c) => `<tr><td>${esc(cl(c))}</td><td>${pc(vote("P3", c, p))}</td></tr>`).join("")}</table><p>${T("Click to follow.", "Haz clic para seguirlo.")}</p>`) });
    });
    const col = PARTY[k].color;
    s2 += el("path", { d: path(v1), fill: "none", stroke: alpha(col, 0.38), "stroke-width": 2, "stroke-linecap": "round" });
    s2 += el("path", { d: path(v3), fill: "none", stroke: col, "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" });
    bands.forEach((c, i) => {
      const id = tip(`<h4>${esc(cl(c))}</h4><table>${FOLLOW.slice().sort((a2, b2) => (vote("P3", c, b2) || 0) - (vote("P3", c, a2) || 0)).map((p) => `<tr><td style="color:${textInk(p)};font-weight:${p === k ? 700 : 500}">${esc(pname(p))}</td><td>${pc(vote("P3", c, p))}</td></tr>`).join("")}</table><p>${T(`Decided vote, Year 3. ${esc(pname(k))} in Year 1: ${pc(v1[i])}.`, `Voto decidido, año 3. ${cap(sp(k, "el", true))} en el año 1: ${pc(v1[i])}.`)}</p>`);
      s2 += el("circle", { cx: x(i), cy: y(v3[i]), r: 4.5, fill: col, stroke: "#fff", "stroke-width": 2 });
      s2 += el("rect", { class: "hit", x: x(i) - 24, y: Tp, width: 48, height: B - Tp, "data-tip": id });
      s2 += el("text", { x: x(i), y: B + 16, "text-anchor": "middle", class: "val", style: "font-weight:500;fill:#626b7a" }, c === "65+" ? "65+" : `${lo(c)}–${hi(c)}`);
      const on = leads[i] === k;
      s2 += el("rect", { x: x(i) - 4, y: B + 26, width: 8, height: 8, rx: 2, fill: on ? col : "rgba(21,24,29,0.3)" });
      s2 += el("text", { x: x(i), y: B + 47, "text-anchor": "middle", class: "lab", style: `font-size:11px;font-weight:${on ? 700 : 600};fill:${textInk(leads[i])}` }, esc(pname(leads[i])));
    });
    s2 += el("text", { x: R + 8, y: y(v3[5]) + 4, class: "lab on", style: `fill:${ink(k)};font-weight:700` }, esc(pname(k)));
    s2 += el("text", { x: L - 8, y: B + 47, "text-anchor": "end", class: "cap" }, leadsCap);
    $("#chart-age").innerHTML = el("svg", { class: "wv-svg", width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "img", "aria-label": T("Decided vote by age group", "Voto decidido por grupo de edad") }, s2);
  }

  /* ── 1.4 · Sex ──────────────────────────────────────────────────── */

  function sex() {
    const v = "sexo", k = focus;
    const vote = (P, c, p) => ((cat(P, v, c) || {}).vote || {})[p];
    const wv = vote("P3", "mujer", k), mv = vote("P3", "hombre", k);
    const male = ((cat("P3", v, "hombre") || {}).comp || {})[k];
    const menShare = (cat("P3", v, "hombre") || {}).sh;
    const lean = male - menShare;
    $("#sex-h").innerHTML = Math.abs(lean) < 4
      ? T(`${pn(k)} draws women and men alike.`, `${sp(k, "El")} atrae por igual a mujeres y hombres.`)
      : T(`${pn(k)} leans ${lean < 0 ? "female" : "male"}: ${pc(lean < 0 ? 100 - male : male, 0)} of its voters are ${lean < 0 ? "women" : "men"}.`,
        `${sp(k, "El")} tiene un voto más ${lean < 0 ? "femenino" : "masculino"}: el ${pc(lean < 0 ? 100 - male : male, 0)} de sus votantes son ${lean < 0 ? "mujeres" : "hombres"}.`);
    $("#sex-scope").textContent = T("Decided vote among women and among men. Ring: Year 1; dot: Year 3.",
      "Voto decidido entre las mujeres y entre los hombres. Anillo: año 1; punto: año 3.");
    now("sex", T("Women · men", "Mujeres · hombres"), `${pc(wv)} · ${pc(mv)}`,
      T(`${pc(vote("P1", "mujer", k))} · ${pc(vote("P1", "hombre", k))} in Year 1`, `${pc(vote("P1", "mujer", k))} · ${pc(vote("P1", "hombre", k))} en el año 1`));
    const gaps = FOLLOW.map((p) => ({ p, g: (vote("P3", "mujer", p) || 0) - (vote("P3", "hombre", p) || 0) }));
    const fem = gaps.slice().sort((a2, b2) => b2.g - a2.g)[0], mas = gaps.slice().sort((a2, b2) => a2.g - b2.g)[0];
    const sa = (P, c) => ((cat(P, "sexedad", c) || {}).vote || {})[k];
    facts("#sex-facts", [
      sa("P3", "H 18-34") != null ? T(
        `Among the young: <b>${pc(sa("P3", "H 18-34"))}</b> of men 18–34 and <b>${pc(sa("P3", "M 18-34"))}</b> of women 18–34 (${pc(sa("P1", "H 18-34"))} and ${pc(sa("P1", "M 18-34"))} in Year 1).`,
        `Entre los jóvenes: el <b>${pc(sa("P3", "H 18-34"))}</b> de los hombres de 18 a 34 años y el <b>${pc(sa("P3", "M 18-34"))}</b> de las mujeres de esa edad (${pc(sa("P1", "H 18-34"))} y ${pc(sa("P1", "M 18-34"))} en el año 1).`) : "",
      T(`Across parties, ${pn(fem.p)} is the party of women (<b>${sg(fem.g, 0)}</b>) and ${pn(mas.p)} of men (<b>${sg(mas.g, 0)}</b>).`,
        `De todos los partidos, ${sp(fem.p, "el")} es el más femenino (<b>${sg(fem.g, 0)}</b>) y ${sp(mas.p, "el")}, el más masculino (<b>${sg(mas.g, 0)}</b>).`),
    ]);

    const w = W("#chart-sex"), narrow = w < 520;
    const sexW = widest(["mujer", "hombre"].map(cl), "500 11.5px");
    const labW = narrow ? 0 : 96, sub = Math.max(narrow ? 52 : 64, sexW + 16), valW = narrow ? 46 : 92, rowH = 22, blockGap = narrow ? 14 : 10, head = narrow ? 18 : 0;
    const max = Math.ceil(Math.max(...FOLLOW.flatMap((p) => ["hombre", "mujer"].flatMap((c) => [vote("P1", c, p) || 0, vote("P3", c, p) || 0]))) / 10) * 10;
    const x0 = labW + sub, x1 = w - valW - 8, inset = 7;
    const sx = (val) => x0 + inset + (val / max) * (x1 - x0 - inset);
    let s2 = "", y = 22;
    const step = narrow ? 20 : 10;
    const gridH = 22 + FOLLOW.length * (2 * rowH + blockGap + head);
    for (let g = 0; g <= max; g += step) s2 += el("line", { x1: sx(g), x2: sx(g), y1: 14, y2: gridH, stroke: "#e3e6eb" }) + el("text", { x: sx(g), y: 10, "text-anchor": "middle", class: "val", style: "font-weight:500;font-size:10.5px;fill:#626b7a" }, g === max ? pc(g, 0) : String(g));
    FOLLOW.forEach((p) => {
      const on = p === k, col = on ? PARTY[p].color : GREY;
      if (narrow) { s2 += el("text", { x: 0, y: y + 12, class: `lab${on ? " on" : ""}`, style: `fill:${textInk(p)};font-weight:${on ? 700 : 600}`, "data-follow": p }, esc(pname(p))); y += head; }
      else s2 += el("text", { x: 0, y: y + rowH + 4, class: `lab${on ? " on" : ""}`, style: `fill:${textInk(p)};${on ? "font-weight:700" : ""}`, "data-follow": p }, esc(pname(p)));
      ["mujer", "hombre"].forEach((c, j) => {
        const yy = y + j * rowH + rowH / 2, a2 = vote("P1", c, p), b2 = vote("P3", c, p);
        const id = tip(`<h4>${esc(pname(p))} · ${esc(cl(c).toLowerCase())}</h4><table><tr><td>${yearOf("P1")}</td><td>${pc(a2)}</td></tr><tr><td>${yearOf("P2")}</td><td>${pc(vote("P2", c, p))}</td></tr><tr><td>${yearOf("P3")}</td><td>${pc(b2)}</td></tr></table>`);
        s2 += el("rect", { class: "hit", x: labW, y: yy - rowH / 2, width: w - labW, height: rowH, "data-tip": id });
        s2 += el("text", { x: x0 - 10, y: yy + 4, "text-anchor": "end", class: "val", style: "font-weight:500;fill:#626b7a" }, esc(cl(c)));
        s2 += el("line", { x1: sx(Math.min(a2, b2)), x2: sx(Math.max(a2, b2)), y1: yy, y2: yy, stroke: col, "stroke-width": on ? 2.4 : 1.6, "pointer-events": "none" });
        s2 += el("circle", { cx: sx(b2), cy: yy, r: on ? 5 : 4, fill: on ? PARTY[p].color : "rgba(21,24,29,0.34)", stroke: "#fff", "stroke-width": on ? 2 : 0, "pointer-events": "none" });
        s2 += el("circle", { cx: sx(a2), cy: yy, r: 3.6, fill: "none", stroke: on ? "#15181d" : "rgba(21,24,29,0.45)", "stroke-width": 1.4, "pointer-events": "none" });
        s2 += el("text", { x: w, y: yy + 4, "text-anchor": "end", class: `val${on ? " on" : ""}` }, narrow ? f0(b2) : `${f0(a2)} → ${f0(b2)}`);
      });
      y += 2 * rowH + blockGap;
    });
    $("#chart-sex").innerHTML = el("svg", { class: "wv-svg", width: w, height: y + 4, viewBox: `0 0 ${w} ${y + 4}`, role: "img", "aria-label": T("Decided vote among women and men, by party", "Voto decidido entre mujeres y hombres, por partido") }, s2);
  }

  /* ── 1.5 · The social map ───────────────────────────────────────── */

  function social() {
    const k = focus;
    const vote = (P, v, c, p) => ((cat(P, v, c) || {}).vote || {})[p];
    const rows = SOCIAL.flatMap((v) => ORD[v].filter((c) => cat("P3", v, c)).map((c) => ({ v, c, val: vote("P3", v, c, k), d: vote("P3", v, c, k) - (vote("P1", v, c, k) ?? NaN) })));
    const top = rows.slice().sort((a2, b2) => b2.val - a2.val);
    const gain = rows.filter((r) => !isNaN(r.d)).sort((a2, b2) => b2.d - a2.d)[0];
    $("#social-h").innerHTML = T(`${pn(k)} is strongest among ${pr(top[0].c)}.`, `${sp(k, "El")} es más fuerte entre ${pr(top[0].c)}.`);
    $("#social-scope").textContent = T(
      `Decided vote within each group, Year 3, with the change since Year 1. ${pname(k)}'s column is shaded by its strength; in bold, the party that leads each group.`,
      `Voto decidido dentro de cada grupo, año 3, con el cambio desde el año 1. La columna ${sp(k, "del", true)} se sombrea según su fuerza; en negrita, el partido que lidera cada grupo.`);
    now("social", T("Strongest group", "Su grupo más fuerte"), pc(top[0].val), esc(cl(top[0].c)));
    const next = top.slice(1, 3).map((r) => `${pr(r.c)} (<b>${pc(r.val, 0)}</b>)`);
    facts("#social-facts", [
      T(`Next: ${next.join(" and ")}.`, `Después, ${list(next)}.`),
      gain && gain.d >= 0.5
        ? T(`Its largest gain since Year 1: <b>${sg(gain.d)} points</b> among ${pr(gain.c)}.`,
          `Su mayor avance desde el año 1: <b>${sg(gain.d)} puntos</b> entre ${pr(gain.c)}.`)
        : (() => {
          const fall = rows.filter((r) => !isNaN(r.d)).sort((a2, b2) => a2.d - b2.d)[0];
          return T(`It lost ground almost everywhere since Year 1, most among ${pr(fall.c)} (<b>${sg(fall.d)} points</b>).`,
            `Desde el año 1 ha perdido terreno en casi todos los grupos, sobre todo entre ${pr(fall.c)} (<b>${sg(fall.d)} puntos</b>).`);
        })(),
    ]);
    const colMax = Math.max(1, ...rows.map((r) => r.val || 0));
    let h = `<table class="wv-map"><thead><tr><th scope="col">${T("Group", "Grupo")}</th>${FOLLOW.map((p) => `<th scope="col" class="${p === k ? "on" : ""}" data-follow="${p}" style="cursor:pointer">${esc(pname(p))}</th>`).join("")}</tr></thead><tbody>`;
    SOCIAL.forEach((v) => {
      h += `<tr class="grp"><th colspan="${FOLLOW.length + 1}" scope="rowgroup">${esc(trait(v))}</th></tr>`;
      ORD[v].forEach((c) => {
        const x3 = cat("P3", v, c);
        if (!x3) return;
        const lead = FOLLOW.reduce((a2, b2) => ((x3.vote[b2] || 0) > (x3.vote[a2] || 0) ? b2 : a2), "psoe");
        h += `<tr><th scope="row">${esc(cl(c))}</th>${FOLLOW.map((p) => {
          const val = x3.vote[p], d = val - (vote("P1", v, c, p) ?? NaN);
          const cls = [p === lead ? "lead" : "", p === k ? "on" : ""].join(" ").trim();
          const wash = p === k ? `<i class="wash" style="background:${alpha(PARTY[p].color, (0.08 + 0.42 * (val / colMax)).toFixed(3))}"></i>` : "";
          return `<td class="${cls}">${wash}<span>${f1(val)}<small>${isNaN(d) ? "" : sg(d)}</small></span></td>`;
        }).join("")}</tr>`;
      });
    });
    h += "</tbody></table>";
    $("#chart-social").innerHTML = `<div class="wv-map-wrap">${h}</div>`;
  }

  /* ── 1.6 · What separates them ──────────────────────────────────── */

  function separate() {
    const keys = Object.keys(D.profiles.P3).filter((v) => D.profiles.P3[v].V != null && hasTrait(v));
    const rows = keys.map((v) => ({ v, a: prof("P1", v).V, m: prof("P2", v).V, b: prof("P3", v).V })).sort((x, y) => y.b - x.b);
    const low = rows.filter((r) => r.b < 0.07).slice(-2).reverse().map((r) => tnSay(r.v));
    $("#separate-h").innerHTML = T(
      `${cap(tnSay(rows[0].v))} and ${tnSay(rows[1].v)} sort the vote${low.length ? `; ${list(low)} barely ${low.length > 1 ? "do" : "does"}` : ""}.`,
      `${cap(tnSay(rows[0].v))} y ${tnSay(rows[1].v)} ordenan el voto${low.length ? `; ${list(low)} apenas lo ${low.length > 1 ? "hacen" : "hace"}` : ""}.`);
    $("#separate-scope").textContent = T(
      "Cramér's V between each trait and the decided vote, for the whole vote rather than one party: 0 means the trait tells nothing about how someone votes. Ring: Year 1; small dot: Year 2; dot: Year 3.",
      "V de Cramér entre cada rasgo y el voto decidido, para el voto en su conjunto y no para un partido: 0 significa que el rasgo no dice nada de cómo vota alguien. Anillo: año 1; punto pequeño: año 2; punto: año 3.");
    const tn = tnBare;
    now("separate", T(`Strongest divide · ${tn(rows[0].v)}`, `La mayor división · ${tn(rows[0].v)}`), `V ${fx(rows[0].b, 2)}`,
      `${tn(rows[1].v)} ${fx(rows[1].b, 2)}; ${tn(rows[rows.length - 1].v)} ${fx(rows[rows.length - 1].b, 2)}`, true);
    const ch = rows.map((r) => ({ v: r.v, d: r.b - r.a })).sort((x, y) => y.d - x.d);
    const say = (r) => `${tnSay(r.v)} (<b>${sg(r.d, 3)}</b>)`;
    facts("#separate-facts", [
      T(`Rising since Year 1: ${say(ch[0])} and ${say(ch[1])}.`, `Suben desde el año 1: ${say(ch[0])} y ${say(ch[1])}.`),
      T(`Falling: ${say(ch[ch.length - 1])} and ${say(ch[ch.length - 2])}.`, `Bajan: ${say(ch[ch.length - 1])} y ${say(ch[ch.length - 2])}.`),
    ]);
    const w = W("#chart-separate"), narrow = w < 520;
    const short = (v) => trait(v).split(",")[0];
    const labFont = narrow ? "500 11px" : "500 12px";
    const labW = Math.min(Math.max(narrow ? 96 : 150, widest(rows.map((r) => short(r.v)), labFont) + 4), w * 0.45), valW = narrow ? 0 : 92, rowH = 26;
    const max = Math.ceil(Math.max(...rows.map((r) => Math.max(r.a, r.b))) * 10) / 10;
    const x0 = labW + 8, x1 = w - valW - 8, sx = (val) => x0 + (val / max) * (x1 - x0);
    let s2 = "";
    for (let g = 0; g <= max + 1e-9; g += narrow ? 0.2 : 0.1) s2 += el("line", { x1: sx(g), x2: sx(g), y1: 14, y2: 18 + rows.length * rowH, stroke: "#e3e6eb" }) + el("text", { x: sx(g), y: 10, "text-anchor": "middle", class: "val", style: "font-weight:500;font-size:10.5px;fill:#626b7a" }, fx(g, 1));
    rows.forEach((r, i) => {
      const y = 20 + i * rowH + rowH / 2, big = Math.abs(r.b - r.a) > 0.02;
      const id = tip(`<h4>${esc(trait(r.v))}</h4><table><tr><td>${yearOf("P1")}</td><td>${fx(r.a, 3)}</td></tr><tr><td>${yearOf("P2")}</td><td>${fx(r.m, 3)}</td></tr><tr><td>${yearOf("P3")}</td><td>${fx(r.b, 3)}</td></tr></table><p>${T("Cramér's V with the decided vote.", "V de Cramér con el voto decidido.")}</p>`);
      s2 += el("rect", { class: "hit", x: 0, y: y - rowH / 2, width: w, height: rowH, "data-tip": id });
      s2 += el("text", { x: labW, y: y + 4, "text-anchor": "end", class: "lab", style: narrow ? "font-size:11px" : null }, esc(short(r.v)));
      s2 += el("line", { x1: sx(Math.min(r.a, r.b)), x2: sx(Math.max(r.a, r.b)), y1: y, y2: y, stroke: "#15181d", "stroke-width": 2, "pointer-events": "none" });
      if (r.m != null) s2 += el("circle", { cx: sx(r.m), cy: y, r: 2, fill: "#15181d", "pointer-events": "none" });
      s2 += el("circle", { cx: sx(r.b), cy: y, r: 5, fill: "#15181d", "pointer-events": "none" });
      s2 += el("circle", { cx: sx(r.a), cy: y, r: 3.8, fill: "#fff", "fill-opacity": 0.001, stroke: "#15181d", "stroke-width": 1.5, "pointer-events": "none" });
      if (!narrow) s2 += el("text", { x: w, y: y + 4, "text-anchor": "end", class: `val${big ? " on" : ""}` }, `${fx(r.a, 2)} → ${fx(r.b, 2)}`);
    });
    const H = 24 + rows.length * rowH;
    $("#chart-separate").innerHTML = el("svg", { class: "wv-svg", width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "img", "aria-label": T("How strongly each trait separates the vote, Cramér's V", "Cuánto separa el voto cada rasgo, V de Cramér") }, s2);
  }

  /* ── 1.7 · Ideology ─────────────────────────────────────────────── */

  function ideology() {
    const k = focus, I = D.ideo;
    const m = (P, p) => (I[P][p] || {}).m;
    const all1 = m("P1", "ALL"), all3 = m("P3", "ALL");
    const d = m("P3", k) - m("P1", k);
    $("#ideology-h").innerHTML = Math.abs(d) < 0.05
      ? T(`${pn(k)}'s voters stay where they were, at ${fx(m("P3", k), 2)}.`, `Los votantes ${sp(k, "del")} siguen donde estaban, en ${fx(m("P3", k), 2)}.`)
      : T(`${pn(k)}'s voters moved ${d > 0 ? "right" : "left"}, to ${fx(m("P3", k), 2)}.`,
        `Los votantes ${sp(k, "del")} se han desplazado a la ${d > 0 ? "derecha" : "izquierda"}, hasta ${fx(m("P3", k), 2)}.`);
    $("#ideology-scope").textContent = T(
      "Self-placement from 1 (left) to 10 (right). Above, each electorate's average, Year 1 ring to Year 3 dot. Below, the followed party's voters by placement, and how the centre (5–6) votes.",
      "Autoubicación de 1 (izquierda) a 10 (derecha). Arriba, la media de cada electorado, del anillo del año 1 al punto del año 3. Abajo, los votantes del partido seguido según su ubicación, y cómo vota el centro (5–6).");
    const h3 = (I.P3[k] || {}).h || [], ref = (D.ref23 || {})[k];
    const same23 = ref && Math.abs(ref.m - m("P3", k)) < 0.05;
    const placeLbl = T("Average placement, 1 to 10", "Ubicación media, de 1 a 10");
    if (Math.abs(d) < 0.05) now("ideology", placeLbl, fx(m("P3", k), 2), T(`Same as Year 1${same23 ? " and at 23-J" : ""}`, `Igual que en el año 1${same23 ? " y en el 23-J" : ""}`));
    else now("ideology", placeLbl, `${fx(m("P1", k), 2)} → ${fx(m("P3", k), 2)}`, T("Year 1 to Year 3", "Del año 1 al año 3"));
    const right = (h3[8] || 0) + (h3[9] || 0), left = (h3[0] || 0) + (h3[1] || 0);
    const cv = (P) => ((cat(P, "ideologia", "5-6") || {}).vote || {});
    const cLead = (P) => FOLLOW.reduce((a2, b2) => ((cv(P)[b2] || 0) > (cv(P)[a2] || 0) ? b2 : a2), "psoe");
    const l1 = cLead("P1"), l2 = cLead("P2"), l3 = cLead("P3");
    const at23 = ref && !same23 ? T(` Its 23-J voters averaged ${fx(ref.m, 2)}.`, ` Quienes le votaron el 23-J se situaban, de media, en ${fx(ref.m, 2)}.`) : "";
    // When the followed party is the one leading the centre, the sentence
    // runs on from it rather than naming it twice.
    const share = `<b>${pc(cv("P3")[k])}</b>`;
    const centre = l1 === l3
      ? (l2 === l1
        ? T(`${pn(l1)} leads the centre (5–6) in every year`, `${sp(l1, "El")} lidera el centro (5–6) los tres años`)
        : T(`${pn(l1)} leads the centre (5–6) in Year 1 and again in Year 3`, `${sp(l1, "El")} lidera el centro (5–6) en el año 1 y de nuevo en el año 3`))
      : T(`The centre (5–6) passed from ${pn(l1)} to ${pn(l3)}`, `El centro (5–6) ha pasado ${sp(l1, "del")} ${sp(l3, "al")}`);
    facts("#ideology-facts", [
      T(`<b>${pc(left, 0)}</b> of its voters place themselves at ${nb("1–2")} and <b>${pc(right, 0)}</b> at ${nb("9–10")}.${at23}`,
        `El <b>${pc(left, 0)}</b> de sus votantes se sitúa en ${nb("1–2")} y el <b>${pc(right, 0)}</b>, en ${nb("9–10")}.${at23}`),
      l3 !== k
        ? T(`${centre}; ${pn(k)} takes ${share} of it now.`, `${centre}; ${sp(k, "el")} se lleva hoy el ${share}.`)
        : l1 === l3
          ? T(`${centre} and takes ${share} of it now.`, `${centre} y hoy se lleva el ${share}.`)
          : T(`${centre}, which takes ${share} of it now.`, `${centre}, que hoy se lleva el ${share}.`),
      Math.abs(all3 - all1) < 0.1
        ? T(`The country barely moved (<b>${fx(all1, 2)} → ${fx(all3, 2)}</b>): the change is a sorting within each bloc.`,
          `El país apenas se ha movido (<b>${fx(all1, 2)} → ${fx(all3, 2)}</b>): el cambio es una reordenación dentro de cada bloque.`)
        : T(`The country moved ${all3 > all1 ? "right" : "left"}, <b>${fx(all1, 2)} → ${fx(all3, 2)}</b>.`,
          `El país se ha desplazado a la ${all3 > all1 ? "derecha" : "izquierda"}: <b>${fx(all1, 2)} → ${fx(all3, 2)}</b>.`),
    ]);

    // The spectrum: one row per electorate, plus all adults.
    const order = ["podemos", "sumar", "psoe", "otros", "ind", "abs", "salf", "pp", "vox"].filter((p) => m("P1", p) != null && m("P3", p) != null);
    const w = W("#chart-spectrum"), narrow = w < 520;
    const labW = Math.min(Math.max(narrow ? 84 : 110, widest(order.concat(["ALL"]).map(pname), "700 12px") + 4), w * 0.4), valW = narrow ? 0 : 88, rowH = 22;
    const x0 = labW + 8, x1 = w - valW - 8, sx = (val) => x0 + ((val - 1) / 9) * (x1 - x0);
    let s2 = "";
    for (let g = 1; g <= 10; g++) s2 += el("line", { x1: sx(g), x2: sx(g), y1: 16, y2: 22 + (order.length + 1) * rowH, stroke: "#e3e6eb" }) + el("text", { x: sx(g), y: 10, "text-anchor": "middle", class: "val", style: "font-weight:500;font-size:10.5px;fill:#626b7a" }, String(g));
    order.concat(["ALL"]).forEach((p, i) => {
      const y = 22 + i * rowH + rowH / 2, a2 = m("P1", p), b2 = m("P3", p), on = p === k, isAll = p === "ALL";
      const col = on ? PARTY[p].color : isAll ? "#15181d" : "rgba(21,24,29,0.34)";
      const name = pname(p);
      const id = tip(`<h4>${esc(name)}</h4><table><tr><td>${yearOf("P1")}</td><td>${fx(a2, 2)}</td></tr><tr><td>${yearOf("P2")}</td><td>${fx(m("P2", p), 2)}</td></tr><tr><td>${yearOf("P3")}</td><td>${fx(b2, 2)}</td></tr></table><p>${T("Average self-placement, 1 left to 10 right.", "Autoubicación media, de 1 (izquierda) a 10 (derecha).")}</p>`);
      s2 += el("rect", { class: "hit", x: 0, y: y - rowH / 2, width: w, height: rowH, "data-tip": id, ...(FOLLOW.includes(p) ? { "data-follow": p, style: "cursor:pointer" } : {}) });
      s2 += el("text", { x: labW, y: y + 4, "text-anchor": "end", class: `lab${on || isAll ? " on" : ""}`, style: on ? `fill:${ink(p)}` : isAll ? "fill:#15181d" : null }, esc(name));
      s2 += el("line", { x1: sx(Math.min(a2, b2)), x2: sx(Math.max(a2, b2)), y1: y, y2: y, stroke: col, "stroke-width": on ? 2.6 : 1.8, "pointer-events": "none" });
      s2 += el("circle", { cx: sx(b2), cy: y, r: on ? 5.5 : 4.4, fill: col, stroke: "#fff", "stroke-width": on ? 2 : 0, "pointer-events": "none" });
      s2 += el("circle", { cx: sx(a2), cy: y, r: 3.6, fill: "none", stroke: on || isAll ? "#15181d" : "rgba(21,24,29,0.45)", "stroke-width": 1.4, "pointer-events": "none" });
      if (!narrow) s2 += el("text", { x: w, y: y + 4, "text-anchor": "end", class: `val${on || isAll ? " on" : ""}` }, `${fx(a2, 2)} → ${fx(b2, 2)}`);
    });
    const Hs = 26 + (order.length + 1) * rowH;
    $("#chart-spectrum").innerHTML = el("svg", { class: "wv-svg", width: w, height: Hs, viewBox: `0 0 ${w} ${Hs}`, role: "img", "aria-label": T("Average ideological self-placement of each electorate", "Autoubicación ideológica media de cada electorado") }, s2);

    // The followed party's voters by placement, against its 23-J voters.
    // The two headers share a line when they fit, and stack when they
    // do not (Spanish runs longer).
    const hw = Math.max(260, Math.floor($("#chart-hist").clientWidth));
    const hCap = T(`${pname(k)} voters by placement`, `Votantes ${sp(k, "del", true)} según su ubicación`);
    const hKey = ref ? T("Outline: its 23-J voters", "Contorno: sus votantes del 23-J") : T("Did not stand at 23-J", "No se presentó el 23-J");
    const capW = measure(hCap.toUpperCase(), "600 10.5px") * 1.12, keyW = measure(hKey, "500 11.5px");
    const stack = capW + keyW + 16 > hw;
    const lift = stack ? 16 : 0;
    const hh = 210 + lift, hL = 8, hR = hw - 8, hT = 30 + lift, hB = hh - 26;
    const hmax = Math.ceil(Math.max(...h3, ...(ref ? ref.h : [0])) / 10) * 10 || 10;
    const bw = (hR - hL) / 10;
    let hs = el("text", { class: "cap", x: 0, y: 12 }, esc(hCap));
    hs += stack
      ? el("text", { x: 0, y: 30, class: "val", style: "font-weight:500;fill:#626b7a" }, esc(hKey))
      : el("text", { x: hw, y: 12, "text-anchor": "end", class: "val", style: "font-weight:500;fill:#626b7a" }, esc(hKey));
    h3.forEach((val, i) => {
      const x = hL + i * bw, y = hB - (val / hmax) * (hB - hT);
      const id = tip(`<h4>${T(`Placed at ${i + 1}`, `Ubicados en el ${i + 1}`)}</h4><table><tr><td>${T(`${esc(pname(k))} voters, ${yearOf("P3")}`, `Votantes ${sp(k, "del", true)}, año 3`)}</td><td>${pc(val)}</td></tr>${ref ? `<tr><td>${T("Its 23-J voters", "Sus votantes del 23-J")}</td><td>${pc(ref.h[i])}</td></tr>` : ""}</table>`);
      hs += el("rect", { x: x + 3, y, width: bw - 6, height: hB - y, rx: 2, fill: PARTY[k].color, "data-tip": id });
      if (ref) { const ry = hB - (ref.h[i] / hmax) * (hB - hT); hs += el("rect", { x: x + 1, y: ry, width: bw - 2, height: hB - ry, fill: "none", stroke: "#15181d", "stroke-width": 1.2, rx: 2, "pointer-events": "none" }); }
      hs += el("text", { x: x + bw / 2, y: hB + 16, "text-anchor": "middle", class: "val", style: "font-weight:500;fill:#626b7a" }, String(i + 1));
    });
    $("#chart-hist").innerHTML = el("svg", { class: "wv-svg", width: hw, height: hh, viewBox: `0 0 ${hw} ${hh}`, role: "img", "aria-label": T(`${pname(k)} voters by ideological self-placement`, `Votantes ${sp(k, "del", true)} según su autoubicación ideológica`) }, hs);

    // How the centre votes, year by year: the followed party at full
    // strength, every other a tint of its own colour.
    const cw = Math.max(260, Math.floor($("#chart-centre").clientWidth)), lab = 58;
    let cs = el("text", { class: "cap", x: 0, y: 12 }, T("How the centre (5–6) votes", "Cómo vota el centro (5–6)"));
    ["P1", "P2", "P3"].forEach((Pk, i) => {
      const vt = cv(Pk), tot = P7.reduce((t, p) => t + (vt[p] || 0), 0) || 1;
      const y = 34 + i * 50;
      cs += el("text", { x: 0, y: y + 15, class: "lab" }, yearOf(Pk));
      let acc = lab;
      P7.forEach((p) => {
        const wv = ((vt[p] || 0) / tot) * (cw - lab);
        const id = tip(`<h4>${esc(pname(p))}</h4><table><tr><td>${T(`Centre (5–6), ${yearOf(Pk)}`, `Centro (5–6), ${lc(yearOf(Pk))}`)}</td><td>${pc(vt[p])}</td></tr></table><p>${T("Decided vote.", "Voto decidido.")}</p>`);
        cs += el("rect", { x: acc, y, width: Math.max(0, wv - 2), height: 22, fill: fill(p), rx: 2, "data-tip": id });
        if (p === k) cs += el("rect", { x: acc - 2, y: y - 2, width: wv + 2, height: 26, fill: "none", stroke: "#15181d", "stroke-width": 2, rx: 4, "pointer-events": "none" });
        if (p === k && wv > 30) cs += el("text", { x: acc + wv / 2 - 1, y: y - 6, "text-anchor": "middle", class: "val on" }, f0(vt[p]));
        acc += wv;
      });
    });
    $("#chart-centre").innerHTML = el("svg", { class: "wv-svg", width: cw, height: 194, viewBox: `0 0 ${cw} 194`, role: "img", "aria-label": T("Decided vote of centrists, Year 1 to Year 3", "Voto decidido del centro, del año 1 al año 3") }, cs);
  }

  /* ── The numbers ────────────────────────────────────────────────── */

  function tables() {
    const t = (caption, head, rows) => `<div class="wv-table-wrap"><table class="wv-table"><caption>${caption}</caption><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    const years = ["P1", "P2", "P3"].map(yearOf);
    const sizeRows = ALL9.map((k) => [esc(pname(k)), f1(size("P1", k)), f1(size("P2", k)), f1(size("P3", k)), sg(size("P3", k) - size("P1", k))]);
    const vRows = Object.keys(D.profiles.P3).filter(hasTrait).map((v) => [esc(trait(v)), fx(prof("P1", v).V, 3), fx(prof("P2", v).V, 3), fx(prof("P3", v).V, 3)]);
    const iRows = ["podemos", "sumar", "psoe", "otros", "ind", "abs", "salf", "pp", "vox", "ALL"].filter((p) => D.ideo.P3[p]).map((p) => [esc(pname(p)), fx((D.ideo.P1[p] || {}).m, 2), fx((D.ideo.P2[p] || {}).m, 2), fx((D.ideo.P3[p] || {}).m, 2)]);
    $("#wv-tables").innerHTML =
      t(T("Share of all adults, %", "Porcentaje sobre todos los adultos"), [T("Electorate", "Electorado"), ...years, T("Change, pt", "Cambio, pt")], sizeRows) +
      t(T("Cramér's V with the decided vote", "V de Cramér con el voto decidido"), [T("Trait", "Rasgo"), ...years], vRows) +
      t(T("Average self-placement, 1 to 10", "Autoubicación media, de 1 a 10"), [T("Electorate", "Electorado"), ...years], iRows);
  }

  /* ── How it was read ────────────────────────────────────────────── */

  function method() {
    const m = D.meta, P = m.periods;
    const defs = ES() ? [
      ["Los estudios", `${m.studies} estudios del CIS (barómetros, estudios monográficos y preelectorales), ${f0(m.interviews)} entrevistas con una respuesta válida de intención de voto, leídas desde los microdatos. El último es el estudio ${m.latest.estudio}, con trabajo de campo desde el ${day(m.latest.inicio)}.`],
      ["Los tres años", P.map((p) => `<b>${yearOf(p.key)}</b>, de ${mon(p.from)} a ${mon(p.to)}: ${p.editions} estudios`).join("; ") + `. El año 1 es fijo; el año 3 son los doce meses que terminan con el último estudio. Un estudio de 4.000 entrevistas no aguanta estos cruces; muchos juntos, sí.`],
      ["La corrección", `Cada estudio se ajusta (raking) al recuerdo de voto del 23-J, al sexo por edad y a los estudios (el estimador principal del Observatorio, <code>${esc(m.estimator)}</code>) y después se reescala según su tamaño efectivo y la fiabilidad de su familia. Los estudios que el Observatorio marca en rojo (${m.flagged.length}) quedan fuera.`],
      ["Tres porcentajes", `<b>Tamaño</b>: el peso de un electorado sobre todos los adultos, indecisos y abstencionistas incluidos. <b>Voto</b>: el porcentaje de un partido sobre el voto decidido dentro de un grupo. <b>Composición</b>: qué parte de los votantes de un partido pertenece a un grupo, frente al peso de ese grupo entre todos los adultos.`],
      ["V de Cramér", "Una medida de 0 a 1 de cuánto dice un rasgo sobre el voto, calculada sobre una tabla ponderada del rasgo frente a siete opciones de voto. Permite comparar rasgos con distinto número de grupos."],
      ["Ideología", "Autoubicación en la escala del CIS de 1 (izquierda) a 10 (derecha). La comparación con el 23-J usa la ubicación de quienes recuerdan haber votado al partido el 23-J, medida en el año 1."],
      ["Clase", "La clase es aquella en la que cada persona se sitúa, no una deducida de sus ingresos o de su ocupación."],
      ["Cómo reproducirlo", `La instantánea es <code>data/spain/who-votes.json</code>, generada el ${day(m.built)} por <code>build/who_votes_29n.py</code>, que ejecuta la agregación del Observatorio sobre la copia propia que el portafolio guarda de su método y sus datos (<code>build/observatorio/</code>), nunca sobre el Observatorio.`],
    ] : [
      ["The studies", `${m.studies} CIS studies (barometers, monographic and pre-electoral studies), ${f0(m.interviews)} interviews with a valid vote-intention answer, read from the microdata. The latest is study ${m.latest.estudio}, fieldwork from ${day(m.latest.inicio)}.`],
      ["The three years", P.map((p) => `<b>${yearOf(p.key)}</b>, ${mon(p.from)} to ${mon(p.to)}: ${p.editions} studies`).join("; ") + `. Year 1 is fixed; Year 3 is the twelve months that end with the latest study. One study of 4,000 interviews cannot carry these crossings; many together can.`],
      ["The correction", `Each study is raked to the vote recalled from 23-J, sex by age and education (the Observatorio's main estimator, <code>${esc(m.estimator)}</code>), then rescaled to its effective size and its family's reliability. Studies the Observatorio flags (${m.flagged.length}) stay out.`],
      ["Three kinds of share", `<b>Size</b>: an electorate's share of all adults, undecided and non-voters included. <b>Vote</b>: a party's share of the decided vote within a group. <b>Make-up</b>: what share of a party's voters belong to a group, set against that group's share of all adults.`],
      ["Cramér's V", "A measure from 0 to 1 of how much knowing a trait tells about the vote, over a weighted table of the trait against seven vote options. It compares traits with different numbers of groups."],
      ["Ideology", "Self-placement on the CIS scale from 1 (left) to 10 (right). The 23-J comparison uses the placement of those who recall voting for the party at 23-J, measured in Year 1."],
      ["Class", "Class is the one people place themselves in, not one derived from income or occupation."],
      ["Reproduce it", `The snapshot is <code>data/spain/who-votes.json</code>, built ${day(m.built)} by <code>build/who_votes_29n.py</code>, which runs the Observatorio's aggregation on the portfolio's own copy of its method and data (<code>build/observatorio/</code>), never on the Observatorio itself.`],
    ];
    $("#method-list").innerHTML = defs.map(([t, d]) => `<div class="wv-def"><dt>${t}</dt><dd>${d}</dd></div>`).join("");
  }
})();
