/* ──────────────────────────────────────────────────────────────────
   Reading Spanish Politics: English / Spanish.

   The same choice as the rest of the site: it is kept under the same
   key ("jsc-lang") as js/i18n.js, so a visitor who picks Español on
   the home page lands on these pages in Spanish, and the other way
   round. ?lang=es or ?lang=en in a link wins for that visit only.

   Two kinds of text, two mechanisms:

   1. Static markup. English is written in the HTML, and the Spanish
      sits beside it on the same element, so the pair is edited
      together:

        <p data-es="Texto en español">English text</p>
        <p data-es-html="Con <i>marca</i>">With <i>markup</i></p>
        <img alt="English" data-es-alt="Español">
        <div aria-label="English" data-es-aria="Español">
        <a title="English" data-es-title="Español">

      Switching back to English restores what the markup said.

   2. Text a page script draws. The script reads SPL.lang (or uses
      SPL.t / SPL.L) while drawing, and redraws when SPL.on fires.

   Numbers and dates go through SPL.num, SPL.pct, SPL.date and
   SPL.month, so Spanish gets its decimal comma ("31,7 %") and its
   lower-case months ("4 oct") without each page reinventing it.

   The switch itself is drawn into any element with data-sp-lang.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const KEY = "jsc-lang";
  const LOCALE = { en: "en-GB", es: "es-ES" };
  const ATTRS = [
    ["es", "text"],
    ["esHtml", "html"],
    ["esAlt", "alt"],
    ["esAria", "aria-label"],
    ["esTitle", "title"],
    ["esContent", "content"],
  ];
  const original = new WeakMap();
  const subs = [];

  let lang = "en";
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "es" || saved === "en") lang = saved;
  } catch (_) { /* private mode: English */ }
  const forced = new URLSearchParams(location.search).get("lang");
  if (forced === "es" || forced === "en") lang = forced;

  function remember(el) {
    if (!original.has(el)) {
      original.set(el, {
        text: el.textContent,
        html: el.innerHTML,
        alt: el.getAttribute("alt"),
        "aria-label": el.getAttribute("aria-label"),
        title: el.getAttribute("title"),
        content: el.getAttribute("content"),
      });
    }
    return original.get(el);
  }

  function apply(root) {
    const scope = root || document;
    const sel = ATTRS.map(([d]) => `[data-${d.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}]`).join(",");
    scope.querySelectorAll(sel).forEach((el) => {
      const was = remember(el);
      ATTRS.forEach(([d, what]) => {
        if (!(d in el.dataset)) return;
        const es = el.dataset[d];
        const on = lang === "es";
        if (what === "text") el.textContent = on ? es : was.text;
        else if (what === "html") el.innerHTML = on ? es : was.html;
        else {
          const v = on ? es : was[what];
          if (v == null) el.removeAttribute(what);
          else el.setAttribute(what, v);
        }
      });
    });
  }

  function drawSwitches() {
    document.querySelectorAll("[data-sp-lang]").forEach((host) => {
      if (!host.querySelector("button")) {
        host.classList.add("sp-lang");
        host.setAttribute("role", "group");
        host.innerHTML =
          '<button type="button" data-lang="en" lang="en" aria-label="English">EN</button>' +
          '<span class="sp-lang-sep" aria-hidden="true">/</span>' +
          '<button type="button" data-lang="es" lang="es" aria-label="Español">ES</button>';
      }
      host.setAttribute("aria-label", lang === "es" ? "Idioma" : "Language");
      host.querySelectorAll("button").forEach((b) => {
        const on = b.dataset.lang === lang;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", String(on));
      });
    });
  }

  function set(next, persist) {
    next = next === "es" ? "es" : "en";
    const changed = next !== lang;
    lang = next;
    document.documentElement.lang = lang;
    apply();
    drawSwitches();
    if (persist) {
      try { localStorage.setItem(KEY, lang); } catch (_) {}
      // A forced ?lang= would contradict the choice just made.
      const u = new URL(location.href);
      if (u.searchParams.has("lang")) {
        u.searchParams.delete("lang");
        history.replaceState(history.state, "", u.pathname + u.search + u.hash);
      }
    }
    if (changed) subs.forEach((fn) => { try { fn(lang); } catch (e) { console.error(e); } });
  }

  /* ── Formatting ─────────────────────────────────────────────────── */

  const MINUS = "−";
  const NBSP = " ";

  function num(x, d, opts) {
    if (x == null || x !== x) return "–";
    const o = Object.assign({ minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }, opts || {});
    const s = Math.abs(x).toLocaleString(LOCALE[lang], o);
    const neg = x < 0 && Number(s.replace(/[^\d]/g, "")) !== 0;
    return (neg ? MINUS : "") + s;
  }

  // +1.2 / −1.2 / ±0.0. A sign is printed on every change, so a rise
  // and a fall read the same way in both languages.
  function signed(x, d) {
    if (x == null || x !== x) return "–";
    const s = num(Math.abs(x), d);
    if (Number(s.replace(/[^\d]/g, "")) === 0) return "±" + s;
    return (x > 0 ? "+" : MINUS) + s;
  }

  // English sets the sign against the figure (31.7%); Spanish, as the
  // RAE and the CIS do, after a non-breaking space (31,7 %).
  function pct(x, d) {
    if (x == null || x !== x) return "–";
    return num(x, d == null ? 1 : d) + (lang === "es" ? NBSP + "%" : "%");
  }

  function date(iso, opts) {
    const d = new Date(String(iso).length <= 10 ? iso + "T12:00:00" : iso);
    return d.toLocaleDateString(LOCALE[lang], opts || { day: "numeric", month: "short", year: "numeric" })
      .replace(/\.(?=\s|$)/g, "");
  }

  function month(ym, opts) {
    const d = new Date(ym + "-15T12:00:00");
    return d.toLocaleDateString(LOCALE[lang], opts || { month: "short", year: "numeric" })
      .replace(/\.(?=\s|$)/g, "");
  }

  window.SPL = {
    get lang() { return lang; },
    get locale() { return LOCALE[lang]; },
    get es() { return lang === "es"; },
    // Pick by language: t("Window", "Periodo").
    t: (en, es) => (lang === "es" && es != null ? es : en),
    // A value that may be bilingual: "x", or { en: "x", es: "y" }.
    L: (v) => (v && typeof v === "object" && !Array.isArray(v) ? (lang === "es" && v.es != null ? v.es : v.en) : v),
    // An object whose Spanish rides in an `es` block: { label, es: { label } }.
    loc: (o) => (o && lang === "es" && o.es ? Object.assign({}, o, o.es) : o),
    num, signed, pct, date, month,
    MINUS, NBSP,
    on: (fn) => subs.push(fn),
    set,
    apply,
  };

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sp-lang] button[data-lang]");
    if (b) set(b.dataset.lang, true);
  });

  // Keep two open tabs in step.
  addEventListener("storage", (e) => {
    if (e.key === KEY && (e.newValue === "es" || e.newValue === "en")) set(e.newValue, false);
  });

  document.documentElement.lang = lang;
  apply();
  drawSwitches();
})();
