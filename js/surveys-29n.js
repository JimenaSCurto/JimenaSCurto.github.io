/* ──────────────────────────────────────────────────────────────────
   Keeping up with the Surveys — the 29-N campaign, replayed.

   One screen, no page scroll. The timeline across the top is the
   instrument: every other panel reads whatever week it is parked on,
   so moving it is a replay of what was knowable that week and nothing
   later. Nothing here is a forecast. Every number on this page was
   published by a polling house before the week it sits in closed.

   Where the numbers come from
   ───────────────────────────
   data/spain/surveys-29n.json, written by build/surveys_29n.py out of
   the portfolio's own copy of the Observatorio's base (build/observatorio/). One row per published poll, with the
   house, the medium, the fieldwork dates, the sample and the figure
   it gave each party. This file does the reading; it invents nothing.

   The one piece of arithmetic worth arguing about
   ───────────────────────────────────────────────
   A week's figure for a party is NOT the mean of every poll in it. A
   house running a daily tracking poll publishes seven rows a week and
   would otherwise outvote six other houses. So: take each house's LAST
   poll of that week, then average across houses. One house, one vote.

   That also gives the two uncertainties the page draws, which are
   different things and are never added together:

     SAMPLING MARGIN   how wrong one poll can be by chance alone, at
                       95%: 1.96·√(p(1−p)/n). Drawn as the inner band.
                       It is the margin of the typical poll that week,
                       not of the average, which would be narrower and
                       would pretend the houses are measuring the same
                       thing in the same way.

     DISAGREEMENT      how far apart the houses actually are: the
                       lowest and the highest house that week. Drawn
                       as the outer ticks. When it is wider than the
                       sampling margin (it usually is), the spread is
                       not chance, it is method.

   Frente Amplio stands where Sumar stood: one track, and the label
   changes with whatever the houses were measuring that week. Where a
   house breaks Compromís and UPC out of the FA total, the exporter
   adds them back in, because the total is what the other houses give.

   Two languages
   ─────────────
   Every string this file draws exists in English and Spanish (T), and
   every label that comes from the snapshot carries its Spanish in an
   `es` block (loc). Numbers and dates go through js/sp-i18n.js, so
   Spanish gets "31,7 %" and "4 oct". Switching language redraws the
   page where it stands: same week, panel open or shut as it was.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const DATA = "../data/spain/surveys-29n.json";
  const Z95 = 1.959964;

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let D = null;            // the snapshot
  let weeks = [];          // every week, including ones with nothing in yet
  let live = [];           // the weeks that have polls
  let sel = null;          // the week index the page is parked on
  let panelOpen = false;
  let lastFocus = null;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];

  // The language engine (js/sp-i18n.js). If it failed to load, the page
  // still draws, in English, with the same number formats as before.
  const SPL = window.SPL || {
    lang: "en", es: false, locale: "en-GB",
    t: (en) => en, loc: (o) => o,
    num: (x, d) => (x == null ? "–" : Math.abs(x).toLocaleString("en-GB", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 })),
    pct: (x, d) => (x == null ? "–" : x.toFixed(d == null ? 1 : d) + "%"),
    date: (iso, o) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", o),
    on: () => {}, NBSP: "\u00a0",
  };
  const T = (en, es) => SPL.t(en, es);
  const loc = (o) => SPL.loc(o);
  // n poll / n polls; n encuesta / n encuestas.
  const plural = (n, en1, enN, es1, esN) => `${SPL.num(n, 0)} ${n === 1 ? T(en1, es1) : T(enN, esN)}`;

  /* ── Boot ───────────────────────────────────────────────────────── */

  fetch(DATA)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} on ${DATA}`);
      return r.json();
    })
    .then((d) => {
      D = d;
      weeks = d.weeks;
      live = weeks.filter((w) => w.polls > 0);
      if (!live.length) throw new Error("the snapshot holds no polls");
      sel = live[live.length - 1].i;
      paintStatic();
      paintIcons();
      buildTimeline();
      wire();
      render();
      document.body.classList.add("is-ready");
      SPL.on(relabel);
    })
    .catch((err) => {
      console.error("surveys-29n:", err);
      fail(err);
    });

  function fail(err) {
    const host = $("#dash");
    if (!host) return;
    host.innerHTML = `
      <div class="dash-fail">
        <h1>${T("This reading could not load its data.", "Esta lectura no ha podido cargar sus datos.")}</h1>
        <p>${T("It wants", "Necesita")} <code>data/spain/surveys-29n.json</code>, ${
          T("which is written by", "que escribe")}
           <code>build/surveys_29n.py</code> ${T("from the Observatorio.", "a partir del Observatorio.")}</p>
        <p class="dash-fail-why">${esc(err.message)}</p>
      </div>`;
  }

  /* ── The things that never change ───────────────────────────────── */

  function paintStatic() {
    const m = D.meta;
    $("#dash-count").textContent =
      `${plural(m.counts.polls, "poll", "polls", "encuesta", "encuestas")} · ${
        plural(m.counts.houses, "house", "houses", "encuestadora", "encuestadoras")}`;
    // One year, said once: "4 October – 23 November 2026" /
    // "Del 4 de octubre al 23 de noviembre de 2026".
    const a = m.convocation.date, b = m.blackout.lastPublishable;
    const same = a.slice(0, 4) === b.slice(0, 4);
    const from = same ? SPL.date(a, { day: "numeric", month: "long" }) : longDate(a);
    $("#dash-window").textContent = SPL.es
      ? `Del ${from} al ${longDate(b)}`
      : `${from} – ${longDate(b)}`;

    $("#dash-rule").innerHTML =
      `${T("Polling stops here.", "Aquí se acaban las encuestas.")} ${esc(loc(m.blackout).rule)}`;

    const src = $("#dash-source");
    const ann = m.convocation.announced
      ? T(`Announced ${longDate(m.convocation.announced)}, called by `,
          `Anunciadas el ${longDate(m.convocation.announced)} y convocadas por el `)
      : T("Called by ", "Convocadas por el ");
    src.innerHTML = ann +
      `<a href="${esc(m.convocation.url)}" target="_blank" rel="noopener noreferrer" hreflang="es">${
        esc(m.convocation.decree)}</a>. ${T("Every figure as its house published it.",
          "Cada cifra, tal como la publicó su encuestadora.")}`;
  }

  // The language changed: everything this file wrote is redrawn where
  // it stands. The week, the open panel and the focused party survive,
  // because none of them lives in the markup being replaced.
  function relabel() {
    paintStatic();
    buildTimeline();
    render();
  }

  /* ── The timeline ───────────────────────────────────────────────── */

  // Nodes are evenly spaced: this is a grouping by week, not a time
  // axis, and the last node is a single day (the last on which a poll
  // may legally be published). The chart below shares these positions,
  // so the timeline is literally its x-axis.
  function xOf(i) {
    return weeks.length === 1 ? 50 : ((i - 1) / (weeks.length - 1)) * 100;
  }

  function buildTimeline() {
    const maxPolls = Math.max(...weeks.map((w) => w.polls), 1);
    const host = $("#tl-nodes");

    host.innerHTML = weeks.map((w) => {
      const on = w.polls > 0;
      const h = on ? Math.max(10, (w.polls / maxPolls) * 100) : 0;
      return `
        <button type="button" class="tl-node${on ? "" : " is-empty"}${w.final ? " is-final" : ""}"
                data-week="${w.i}" style="left:${xOf(w.i).toFixed(4)}%"
                ${on ? "" : "disabled aria-disabled=\"true\""}
                aria-label="${esc(loc(w).label)}, ${esc(loc(w).short)}, ${
                  on ? plural(w.polls, "poll", "polls", "encuesta", "encuestas")
                     : T("no polls published yet", "todavía sin encuestas publicadas")}">
          <span class="tl-bar" style="--h:${h.toFixed(1)}%"><i>${on ? w.polls : ""}</i></span>
          <span class="tl-tick"></span>
          <span class="tl-when">${esc(loc(w).short)}</span>
        </button>`;
    }).join("");

    // The campaign proper, drawn as a band behind the nodes. It starts
    // in the middle of a week, so it is placed by date (interpolated
    // inside its week) rather than snapped to a node, and it runs off
    // the end of the rail because it outlives the last publishable day.
    const band = $("#tl-campaign");
    const from = xAtDate(D.meta.campaign.from);
    if (from != null) {
      band.style.left = from.toFixed(4) + "%";
      band.style.right = "0%";
      band.hidden = false;
    }

    const slider = $("#tl-slider");
    slider.setAttribute("aria-valuemin", String(live[0].i));
    slider.setAttribute("aria-valuemax", String(live[live.length - 1].i));
  }

  function weekAt(iso) {
    const w = weeks.find((x) => iso >= x.from && iso <= x.to);
    return w ? w.i : null;
  }

  // Where a date falls on the rail. The nodes are evenly spaced weeks,
  // so a date inside a week is interpolated between its node and the
  // next one. Before the first week it is 0; after the last, 100.
  function xAtDate(iso) {
    if (iso <= weeks[0].from) return 0;
    const last = weeks[weeks.length - 1];
    if (iso >= last.to) return 100;
    const k = weeks.findIndex((w) => iso >= w.from && iso <= w.to);
    if (k < 0) return null;
    const w = weeks[k];
    const next = weeks[k + 1];
    if (!next) return xOf(w.i);
    const span = (new Date(w.to) - new Date(w.from)) / 86400000 + 1;
    const into = (new Date(iso) - new Date(w.from)) / 86400000;
    return xOf(w.i) + (into / span) * (xOf(next.i) - xOf(w.i));
  }

  /* ── Reading a week ─────────────────────────────────────────────── */

  // Each house's LAST poll of the week. One house, one vote.
  function housesIn(week, pid) {
    const byHouse = new Map();
    D.polls.forEach((p) => {
      if (p.week !== week) return;
      if (pid != null && p.est[pid] == null) return;
      const prev = byHouse.get(p.house);
      if (!prev || p.pub > prev.pub || (p.pub === prev.pub && (p.n || 0) >= (prev.n || 0))) {
        byHouse.set(p.house, p);
      }
    });
    return [...byHouse.values()];
  }

  // Everything the page says about one party in one week.
  function read(week, pid) {
    const polls = housesIn(week, pid);
    if (!polls.length) return null;
    const vals = polls.map((p) => p.est[pid]);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;

    // The margin of the typical poll that week, not of the average.
    const margins = polls
      .filter((p) => p.n > 0)
      .map((p) => {
        const q = p.est[pid] / 100;
        return Z95 * Math.sqrt(Math.max(q * (1 - q), 0) / p.n) * 100;
      })
      .sort((a, b) => a - b);
    const moe = margins.length ? margins[Math.floor(margins.length / 2)] : null;

    return {
      pid,
      mean,
      houses: polls.length,
      min: Math.min(...vals),
      max: Math.max(...vals),
      spread: Math.max(...vals) - Math.min(...vals),
      moe,
      polls,
    };
  }

  // The FA track is one line with two names on it. Whichever of the
  // pair a week actually measured is what that week shows.
  function trackRead(week, pid) {
    const direct = read(week, pid);
    if (direct) return Object.assign(direct, { shown: pid });
    const before = (D.meta.succession || {})[pid];
    if (!before) return null;
    const old = read(week, before);
    return old ? Object.assign(old, { shown: before, pid }) : null;
  }

  // The previous week that said anything about this party, so a week
  // a house skipped does not read as a collapse to zero.
  function previous(week, pid) {
    for (let i = week - 1; i >= 1; i--) {
      const r = trackRead(i, pid);
      if (r) return { week: i, read: r };
    }
    return null;
  }

  function label(pid, shown) {
    const p = D.parties[shown || pid] || {};
    return p.short || p.name || pid;
  }

  function colour(pid) {
    return (D.parties[pid] || {}).color || "#727b8a";
  }

  /* ── A party's colour, made readable as text ────────────────────── */

  // The parties' own colours are the only colour on this screen, and
  // they are not negotiable: VOX is that green whatever it does to a
  // white card. But several of them (that green, Frente Amplio's pink)
  // land near 2.6:1 as small text, which is unreadable. So the mark
  // keeps the true colour and the LETTERS get a darkened one, stepped
  // down until it clears 4.5:1 on the card. Same hue, same party,
  // actually legible.
  const inkCache = new Map();
  function ink(pid) {
    const base = colour(pid);
    if (inkCache.has(base)) return inkCache.get(base);
    let out = base;
    const rgb = hex(base);
    if (rgb) {
      for (let k = 0; k <= 18; k++) {
        const f = 1 - k * 0.05;
        const c = rgb.map((v) => Math.round(v * f));
        if (contrast(c, [255, 255, 255]) >= 4.5) {
          out = "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
          break;
        }
      }
    }
    inkCache.set(base, out);
    return out;
  }

  function hex(s) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(s).trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function luminance(c) {
    const [r, g, b] = c.map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrast(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  // What this force got at 23J, and what to say when there is no such
  // number. A force that did not exist in 2023 has not "fallen to
  // zero": it has nothing to be compared with, and the page says which.
  function baseline(pid, shown) {
    const ref = loc(D.reference);
    const key = ref.values[shown] != null ? shown : pid;
    const value = ref.values[key];
    if (value == null) {
      return {
        value: null,
        why: (ref.missing || {})[key] || (ref.missing || {})[pid] ||
          T(`No ${ref.label} result to compare this force with.`,
            `Sin resultado del ${ref.label} con el que comparar esta fuerza.`),
      };
    }
    const note = (ref.notes || {})[pid] || (ref.notes || {})[key];
    return {
      value,
      why: `${ref.full}: ${SPL.pct(value, 1)}.` + (note ? ` ${note}` : ""),
    };
  }

  /* ── Render ─────────────────────────────────────────────────────── */

  function render() {
    const w = weeks.find((x) => x.i === sel);
    const wl = loc(w);
    $("#dash-week").textContent = wl.label;
    $("#dash-dates").textContent = T(`${wl.short}, 2026`, `${wl.short} 2026`) +
      (w.final ? T(" · polling stops here", " · aquí se acaban las encuestas") : "");
    $("#dash-polls").textContent = T(
      `${plural(w.polls, "poll", "polls")} published`,
      `${plural(w.polls, "", "", "encuesta publicada", "encuestas publicadas")}`);

    const daysOut = Math.round(
      (new Date(D.meta.election.date) - new Date(w.to)) / 86400000
    );
    $("#dash-out").textContent = daysOut > 0
      ? T(`${plural(daysOut, "day", "days")} before the vote`,
          `${plural(daysOut, "", "", "día", "días")} antes de la votación`)
      : T("polling day", "día de la votación");

    $$(".tl-node").forEach((b) => {
      const on = Number(b.dataset.week) === sel;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-current", on ? "true" : "false");
    });
    const handle = $("#tl-handle");
    handle.style.left = xOf(sel).toFixed(4) + "%";
    $("#tl-done").style.width = xOf(sel).toFixed(4) + "%";

    const slider = $("#tl-slider");
    slider.setAttribute("aria-valuenow", String(sel));
    slider.setAttribute("aria-valuetext", `${wl.label}, ${wl.short}`);

    drawChart();
    drawRail();
    drawTable();
    if (panelOpen) drawPanel();
  }

  /* ── The series ─────────────────────────────────────────────────── */

  function drawChart() {
    const host = $("#dash-chart");
    const box = host.getBoundingClientRect();
    const W = Math.max(box.width, 320);
    const H = Math.max(box.height, 200);
    const PAD = { t: 16, r: 108, b: 32, l: 36 };

    const tracks = D.meta.tracks;
    const series = tracks.map((pid) => ({
      pid,
      pts: weeks.map((w) => (w.i <= sel ? trackRead(w.i, pid) : null)),
    })).filter((s) => s.pts.some(Boolean));

    const vals = series.flatMap((s) => s.pts.filter(Boolean).flatMap((r) => [r.mean, r.max]));
    if (!vals.length) { host.innerHTML = ""; return; }
    // Up to the next multiple of 5, and no further: headroom nobody
    // uses is vertical space the small parties badly need.
    const hi = Math.max(...vals);
    const top = Math.max(Math.ceil(hi / 5) * 5, hi + 0.5);

    // Same week positions as the timeline above, so the two read in
    // step even though the chart has axes of its own on either side.
    const x = (i) => PAD.l + (xOf(i) / 100) * (W - PAD.l - PAD.r);
    const y = (v) => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);

    const drawn = weeks.filter((w) => w.i <= sel);
    const marks = [...new Set([drawn[0].i, sel, drawn[drawn.length - 1].i])]
      .map((i) => weeks.find((w) => w.i === i))
      .filter(Boolean);
    // The first and last marks sit on the edges of the plot, so a centred
    // label would hang over the y-axis on one side and run under the party
    // read-outs on the other. They anchor inwards instead.
    const xlabs = marks.map((w, k) => {
      const edge = k === 0 ? "start" : (k === marks.length - 1 ? "end" : "middle");
      return `
      <text class="ch-xlab${w.i === sel ? " is-on" : ""}" text-anchor="${edge}"
            x="${x(w.i).toFixed(1)}" y="${(H - 6).toFixed(1)}">${esc(loc(w).short)}</text>`;
    }).join("");

    const grid = [];
    for (let v = 0; v <= top; v += 5) {
      grid.push(`
        <line class="ch-grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>
        <text class="ch-ylab" x="${PAD.l - 8}" y="${(y(v) + 3.5).toFixed(1)}">${v}</text>`);
    }

    const lines = series.map((s) => {
      const pts = s.pts
        .map((r, k) => (r ? { i: weeks[k].i, v: r.mean, r } : null))
        .filter(Boolean);
      if (!pts.length) return "";

      // Behind each line, the week's lowest and highest house. The
      // line is where the houses agree to sit; the ribbon is how far
      // from each other they actually were, carried across the whole
      // campaign rather than only in this week's gauge.
      const ribbon = pts.length > 1
        ? `<path class="ch-band" d="${
            pts.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)} ${y(p.r.max).toFixed(1)}`).join(" ")
            } ${
            pts.slice().reverse().map((p) => `L${x(p.i).toFixed(1)} ${y(p.r.min).toFixed(1)}`).join(" ")
            } Z"/>`
        : "";

      // Everything is grey. Only the move INTO the selected week is
      // inked, which is the whole point: the eye goes to what changed.
      const grey = pts.slice(0, -1).map((p, k) =>
        `${k ? "L" : "M"}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ");
      const lastTwo = pts.slice(-2);
      const head = lastTwo.length === 2
        ? `M${x(lastTwo[0].i).toFixed(1)} ${y(lastTwo[0].v).toFixed(1)} L${
             x(lastTwo[1].i).toFixed(1)} ${y(lastTwo[1].v).toFixed(1)}`
        : "";
      const end = pts[pts.length - 1];
      const c = colour(s.pid);

      // Where the name on the line changes (Sumar to Frente Amplio),
      // the handover is marked rather than smoothed over.
      const hand = pts.find((p, k) => k > 0 && p.r.shown !== pts[k - 1].r.shown);

      // The whole track as one path, drawn in nothing but used as the
      // pointer target: a 2px line is not something anyone can hover.
      const full = pts.map((p, k) =>
        `${k ? "L" : "M"}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ");

      return `
        <g class="ch-series" data-pid="${esc(s.pid)}" style="--c:${c}">
        ${ribbon}
        ${grey ? `<path class="ch-line" d="${grey}${
          pts.length > 1 ? ` L${x(lastTwo[0].i).toFixed(1)} ${y(lastTwo[0].v).toFixed(1)}` : ""}"/>` : ""}
        ${head ? `<path class="ch-line is-now" style="--c:${c}" d="${head}"/>` : ""}
        ${hand ? `<circle class="ch-hand" cx="${x(hand.i).toFixed(1)}" cy="${y(hand.v).toFixed(1)}" r="4"/>` : ""}
        <circle class="ch-dot" style="--c:${c}" cx="${x(end.i).toFixed(1)}" cy="${y(end.v).toFixed(1)}" r="3.6"/>
        <text class="ch-name" style="--c:${ink(s.pid)}" x="${(W - PAD.r + 10).toFixed(1)}"
              y="${(y(end.v) - 1).toFixed(1)}">${esc(label(s.pid, end.r.shown))}</text>
        <text class="ch-val" x="${(W - PAD.r + 10).toFixed(1)}"
              y="${(y(end.v) + 11).toFixed(1)}">${SPL.pct(end.v, 1)}</text>
        <path class="ch-hit" d="${full}"></path>
        </g>`;
    }).join("");

    host.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img"
           aria-label="${T("Weekly polling average for the six tracked forces, from the convocation to",
             "Media semanal de las encuestas para las seis fuerzas seguidas, desde la convocatoria hasta el")} ${
             esc(loc(weeks.find((w) => w.i === sel)).short)}">
        ${grid.join("")}
        ${xlabs}
        ${lines}
      </svg>`;

    // Labels that would sit on top of each other are nudged apart, so
    // the small parties stay readable where they bunch up.
    deOverlap(host.querySelectorAll(".ch-name"), host.querySelectorAll(".ch-val"),
             PAD.t + 4, H - PAD.b - 14);
    wireFocus(host);
  }

  /* ── One party at a time ────────────────────────────────────────── */

  // Six tracks and their uncertainty ribbons on one axis is a crowd.
  // Pointing at any of them takes the other five back far enough to
  // read the one in hand, bands included. Leaving puts them all back.
  function wireFocus(host) {
    const svg = host.querySelector("svg");
    if (!svg) return;
    svg.querySelectorAll(".ch-series").forEach((g) => {
      g.addEventListener("pointerenter", () => focusTrack(g.dataset.pid));
      g.addEventListener("pointerleave", () => focusTrack(null));
    });
    // The chart is redrawn on any resize, which replaces these nodes
    // while the pointer may still be resting on one of them. Put the
    // focus back on the new nodes rather than waiting for the pointer
    // to leave and return.
    applyFocus();
  }

  // Drives the chart whether the pointer is on a line or on that
  // party's card beside it, so the two read as one control.
  let focused = null;

  function focusTrack(pid) {
    focused = pid || null;
    applyFocus();
  }

  function applyFocus() {
    const svg = $("#dash-chart svg");
    if (svg) {
      svg.classList.toggle("is-focusing", !!focused);
      svg.querySelectorAll(".ch-series").forEach((g) =>
        g.classList.toggle("is-focus", g.dataset.pid === focused));
    }
    $$(".rail-row").forEach((r) =>
      r.classList.toggle("is-focus", !!focused && r.dataset.pid === focused));
  }

  // Labels that would sit on top of each other are pushed apart, then the
  // whole stack is pulled back inside the plot: pushing the last one down
  // past the axis just trades a collision with a neighbour for a collision
  // with the week names.
  function deOverlap(names, vals, top, bottom) {
    const rows = [...names].map((n, i) => ({ n, v: vals[i], y: parseFloat(n.getAttribute("y")) }))
      .sort((a, b) => a.y - b.y);
    if (!rows.length) return;
    const MIN = 26;

    for (let i = 1; i < rows.length; i++) {
      const gap = rows[i].y - rows[i - 1].y;
      if (gap < MIN) rows[i].y += MIN - gap;
    }

    const over = rows[rows.length - 1].y - bottom;
    if (over > 0) {
      rows.forEach((r) => { r.y -= over; });
      // Pushing up can collide at the top, so settle the stack from there.
      for (let i = 1; i < rows.length; i++) {
        if (rows[i].y - rows[i - 1].y < MIN) rows[i].y = rows[i - 1].y + MIN;
      }
      if (rows[0].y < top) rows[0].y = top;
    }

    rows.forEach((r) => {
      r.n.setAttribute("y", r.y.toFixed(1));
      r.v.setAttribute("y", (r.y + 12).toFixed(1));
    });
  }

  /* ── The party rail ─────────────────────────────────────────────── */

  // The footnote under each party is 8px type in a card 276px wide at
  // its narrowest, so the Spanish uses the trade's short words there
  // (casas, horquilla, vs.); every tooltip says it in full.
  function drawRail() {
    const host = $("#dash-rail");
    host.innerHTML = D.meta.tracks.map((pid) => {
      const r = trackRead(sel, pid);
      if (!r) return rowEmpty(pid);
      const prev = previous(sel, pid);
      const delta = prev ? r.mean - prev.read.mean : null;
      const base = baseline(pid, r.shown);
      const vs = base.value != null ? r.mean - base.value : null;
      return `
        <div class="rail-row" data-pid="${esc(pid)}" style="--c:${colour(pid)}">
          <div class="rail-head">
            <span class="rail-name">${esc(label(pid, r.shown))}</span>
            <span class="rail-val">${SPL.num(r.mean, 1)}<i>${SPL.es ? SPL.NBSP : ""}%</i></span>
            <span class="rail-move${sign(delta)}"
                  title="${T("Change on the week, in points", "Cambio sobre la semana anterior, en puntos")}">${fmtDelta(delta)}</span>
          </div>
          ${gauge(r, base.value)}
          <div class="rail-foot">
            <span title="${T("The margin of the typical poll this week, at 95%. Sampling error alone.",
              "El margen de la encuesta típica de esta semana, al 95 %. Solo error de muestreo.")}">±${
              r.moe ? SPL.num(r.moe, 1) : "·"} ${T("sampling", "muestreo")}</span>
            <span title="${T(`Lowest house ${SPL.num(r.min, 1)}, highest ${SPL.num(r.max, 1)}. This is disagreement between houses, not sampling error.`,
              `La encuestadora más baja da ${SPL.num(r.min, 1)} y la más alta ${SPL.num(r.max, 1)}. Es desacuerdo entre encuestadoras, no error de muestreo.`)}">${
              T(`${SPL.num(r.spread, 1)} apart`, `${SPL.num(r.spread, 1)} horquilla`)}</span>
            <span title="${T("Houses with a figure for it this week", "Casas (encuestadoras) que le dan cifra esta semana")}">${
              plural(r.houses, "house", "houses", "casa", "casas")}</span>
            <span class="${base.value == null ? "is-na" : sign(vs).trim()}"
                  title="${esc(base.why)}">${
              base.value == null ? T("n/a", "s/d") : fmtDelta(vs)} ${T("vs", "vs.")} ${esc(loc(D.reference).label)}</span>
          </div>
        </div>`;
    }).join("");
  }

  function rowEmpty(pid) {
    return `
      <div class="rail-row is-quiet" data-pid="${esc(pid)}" style="--c:${colour(pid)}">
        <div class="rail-head">
          <span class="rail-name">${esc(label(pid))}</span>
          <span class="rail-val">·</span>
        </div>
        <p class="rail-none">${T("No house measured it this week.", "Ninguna encuestadora lo midió esta semana.")}</p>
      </div>`;
  }

  // The two uncertainties, drawn so they cannot be confused: a solid
  // inner band for sampling error, open outer ticks for how far the
  // houses are from each other, and a hairline where 23J stands.
  function gauge(r, base) {
    const want = [r.min, r.max, r.mean];
    if (r.moe) want.push(r.mean - r.moe, r.mean + r.moe);
    if (base != null) want.push(base);
    let lo = Math.min(...want), hi = Math.max(...want);
    const pad = Math.max((hi - lo) * 0.18, 0.35);
    lo -= pad; hi += pad;
    const pct = (v) => ((v - lo) / (hi - lo)) * 100;

    const moeBand = r.moe
      ? `<span class="g-moe" style="left:${pct(r.mean - r.moe).toFixed(2)}%;right:${
           (100 - pct(r.mean + r.moe)).toFixed(2)}%"></span>`
      : "";

    return `
      <div class="rail-gauge">
        <div class="g-track">
          <span class="g-spread" style="left:${pct(r.min).toFixed(2)}%;right:${
            (100 - pct(r.max)).toFixed(2)}%"></span>
          ${moeBand}
          ${base != null ? `<span class="g-ref" style="left:${pct(base).toFixed(2)}%"
            title="${esc(loc(D.reference).full)}: ${SPL.pct(base, 1)}"></span>` : ""}
          <span class="g-point" style="left:${pct(r.mean).toFixed(2)}%"></span>
        </div>
      </div>`;
  }

  /* ── The table ──────────────────────────────────────────────────── */

  function drawTable() {
    const polls = D.polls
      .filter((p) => p.week === sel)
      .sort((a, b) => (a.pub < b.pub ? 1 : a.pub > b.pub ? -1 : a.house.localeCompare(b.house)));

    const tracks = D.meta.tracks;
    const head = `
      <tr>
        <th scope="col" class="t-house">${T("House", "Encuestadora")}</th>
        <th scope="col">${T("Published", "Publicada")}</th>
        <th scope="col">${T("Fieldwork", "Trabajo de campo")}</th>
        <th scope="col" class="t-num">n</th>
        ${tracks.map((pid) => {
          const r = trackRead(sel, pid);
          return `<th scope="col" class="t-num" style="--c:${ink(pid)}">${
            esc(label(pid, r && r.shown))}</th>`;
        }).join("")}
      </tr>`;

    const rows = polls.length ? polls.map((p) => `
      <tr>
        <td class="t-house">
          <b>${esc(p.house)}</b>
          ${p.medium ? `<i>${esc(p.medium)}</i>` : ""}
          ${p.tracking ? `<span class="t-tag" title="${T("A daily tracking poll. Only each house's last poll of the week counts towards the average above.",
            "Una encuesta de seguimiento diario. Para la media de arriba solo cuenta la última encuesta de cada encuestadora en la semana.")}">tracking</span>` : ""}
        </td>
        <td>${shortDate(p.pub)}</td>
        <td>${field(p)}</td>
        <td class="t-num">${p.n ? SPL.num(p.n, 0, { useGrouping: true }) : "·"}</td>
        ${tracks.map((pid) => {
          const key = p.est[pid] != null ? pid : (D.meta.succession || {})[pid];
          const v = key != null ? p.est[key] : null;
          return `<td class="t-num${v == null ? " is-none" : ""}">${
            v == null ? "·" : SPL.num(v, 1)}</td>`;
        }).join("")}
      </tr>`).join("") : `
      <tr><td colspan="${4 + tracks.length}" class="t-empty">
        ${T("No poll was published in this week.", "Esta semana no se publicó ninguna encuesta.")}
      </td></tr>`;

    $("#dash-table").innerHTML = `<thead>${head}</thead><tbody>${rows}</tbody>`;
    const w = weeks.find((x) => x.i === sel);
    const headEl = $("#dash-table-head");
    if (headEl) headEl.textContent = T(`Published ${w.short}`, `Publicadas ${loc(w).span || loc(w).short}`);
    $("#dash-table-count").textContent = polls.length
      ? plural(polls.length, "poll", "polls", "encuesta", "encuestas")
      : T("none", "ninguna");
  }

  function field(p) {
    const [a, b] = p.field;
    if (!a && !b) return "·";
    if (!a) return shortDate(b);
    if (!b || a === b) return shortDate(a);
    return `${shortDate(a)} – ${shortDate(b)}`;
  }

  /* ── The side panel: every party measured ───────────────────────── */

  function drawPanel() {
    const w = weeks.find((x) => x.i === sel);
    const seen = new Set();
    D.polls.filter((p) => p.week === sel).forEach((p) =>
      Object.keys(p.est).forEach((k) => seen.add(k)));

    const rows = [...seen]
      .map((pid) => read(sel, pid))
      .filter(Boolean)
      .sort((a, b) => b.mean - a.mean);

    const tracked = new Set(D.meta.tracks);
    $("#panel-when").textContent = `${loc(w).label} · ${loc(w).short}`;
    $("#panel-body").innerHTML = `
      <p class="panel-note">${T(
        `Every force at least one house put a figure on this week. The same
        arithmetic as the rail: each house's last poll of the week, averaged
        across houses. “Apart” is the gap between the lowest and the highest
        house, which is disagreement, not sampling error.`,
        `Todas las fuerzas a las que al menos una encuestadora dio cifra esta
        semana. La misma cuenta que en la columna: la última encuesta de cada
        encuestadora en la semana, promediada entre encuestadoras. La
        «horquilla» es la distancia entre la encuestadora más baja y la más
        alta, que es desacuerdo y no error de muestreo.`)}
      </p>
      <table class="panel-table">
        <thead>
          <tr>
            <th scope="col">${T("Force", "Fuerza")}</th>
            <th scope="col" class="t-num">${T("Average", "Media")}</th>
            <th scope="col" class="t-num">${T("Houses", "Encuestadoras")}</th>
            <th scope="col" class="t-num">${T("Apart", "Horquilla")}</th>
            <th scope="col" class="t-num">${T("vs", "Frente al")} ${esc(loc(D.reference).label)}</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r) => {
            const base = baseline(r.pid, r.pid);
            return `
              <tr class="${tracked.has(r.pid) ? "is-tracked" : ""}">
                <td><span class="panel-swatch" style="--c:${colour(r.pid)}"></span>${
                  esc(label(r.pid))}</td>
                <td class="t-num"><b>${SPL.num(r.mean, 1)}</b></td>
                <td class="t-num">${r.houses}</td>
                <td class="t-num">${SPL.num(r.spread, 1)}</td>
                <td class="t-num${base.value == null ? " is-na" : sign(r.mean - base.value)}"
                    title="${esc(base.why)}">${
                  base.value == null ? T("n/a", "s/d") : fmtDelta(r.mean - base.value)}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>`;
  }

  // One stroke, one weight, same geometry as the hub's.
  function icon(d, size) {
    return `<svg class="dash-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"
      width="${size}" height="${size}" aria-hidden="true">${d}</svg>`;
  }

  const ICON_ARROW = '<path d="M5 12h13M13 6l6 6-6 6"/>';
  const ICON_CLOSE = '<path d="M6 6l12 12M18 6L6 18"/>';
  const ICON_BACK = '<path d="M19 12H6M11 6l-6 6 6 6"/>';

  function paintIcons() {
    const a = $(".dash-up");
    if (a && !a.querySelector("svg")) a.insertAdjacentHTML("afterbegin", icon(ICON_BACK, 14));
    const g = $("#dash-all .dash-arrow");
    if (g) g.innerHTML = icon(ICON_ARROW, 15);
    const c = $("#panel-close");
    if (c && !c.querySelector("svg")) c.innerHTML = icon(ICON_CLOSE, 15);
  }

  function togglePanel(open) {
    panelOpen = open;
    const panel = $("#dash-panel");
    panel.hidden = !open;
    panel.classList.toggle("is-open", open);
    $("#dash-all").setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("panel-open", open);
    if (open) {
      lastFocus = document.activeElement;
      drawPanel();
      $("#panel-close").focus();
    } else if (lastFocus) {
      lastFocus.focus();
      lastFocus = null;
    }
  }

  /* ── Wiring ─────────────────────────────────────────────────────── */

  function wire() {
    $("#tl-nodes").addEventListener("click", (e) => {
      const b = e.target.closest(".tl-node");
      if (b && !b.disabled) go(Number(b.dataset.week));
    });

    const slider = $("#tl-slider");
    slider.addEventListener("keydown", (e) => {
      const k = e.key;
      const at = live.findIndex((w) => w.i === sel);
      let next = null;
      if (k === "ArrowRight" || k === "ArrowUp") next = live[Math.min(at + 1, live.length - 1)];
      else if (k === "ArrowLeft" || k === "ArrowDown") next = live[Math.max(at - 1, 0)];
      else if (k === "Home") next = live[0];
      else if (k === "End") next = live[live.length - 1];
      else if (k === "PageUp") next = live[Math.min(at + 2, live.length - 1)];
      else if (k === "PageDown") next = live[Math.max(at - 2, 0)];
      if (!next) return;
      e.preventDefault();
      go(next.i);
    });

    // Dragging the handle: the nearest week with polls wins, so the
    // scrubber never parks somewhere there is nothing to show.
    let dragging = false;
    const rail = $("#tl-rail");
    // Measured on the inner box, which is the box the nodes are
    // positioned in. Measuring the outer one would put every pick
    // half a node out.
    const inner = $("#tl-inner");
    const pick = (clientX) => {
      const b = inner.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (clientX - b.left) / b.width)) * 100;
      let best = live[0], bd = Infinity;
      live.forEach((w) => {
        const d = Math.abs(xOf(w.i) - p);
        if (d < bd) { bd = d; best = w; }
      });
      go(best.i);
    };
    rail.addEventListener("pointerdown", (e) => {
      dragging = true;
      rail.setPointerCapture(e.pointerId);
      pick(e.clientX);
    });
    rail.addEventListener("pointermove", (e) => { if (dragging) pick(e.clientX); });
    const stop = (e) => {
      if (!dragging) return;
      dragging = false;
      try { rail.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    rail.addEventListener("pointerup", stop);
    rail.addEventListener("pointercancel", stop);

    const cards = $("#dash-rail");
    cards.addEventListener("pointerover", (e) => {
      const row = e.target.closest(".rail-row");
      if (row) focusTrack(row.dataset.pid);
    });
    cards.addEventListener("pointerleave", () => focusTrack(null));

    $("#dash-all").addEventListener("click", () => togglePanel(!panelOpen));
    $("#panel-close").addEventListener("click", () => togglePanel(false));
    $("#dash-scrim").addEventListener("click", () => togglePanel(false));

    addEventListener("keydown", (e) => {
      if (e.key === "Escape" && panelOpen) { e.preventDefault(); togglePanel(false); }
    });

    // The chart is sized from its box, so it has to be redrawn when
    // the box changes. ResizeObserver rather than a window listener:
    // opening the panel resizes it without resizing the window.
    if ("ResizeObserver" in window) {
      let t = null;
      new ResizeObserver(() => {
        clearTimeout(t);
        t = setTimeout(drawChart, 90);
      }).observe($("#dash-chart"));
    } else {
      addEventListener("resize", () => drawChart(), { passive: true });
    }
  }

  function go(week) {
    if (week === sel || !weeks.some((w) => w.i === week && w.polls > 0)) return;
    sel = week;
    if (!reduceMotion) {
      document.body.classList.add("is-moving");
      setTimeout(() => document.body.classList.remove("is-moving"), 240);
    }
    render();
  }

  /* ── Small helpers ──────────────────────────────────────────────── */

  function sign(v) {
    if (v == null) return " is-plain";
    if (Math.round(Math.abs(v) * 10) === 0) return " is-flat";
    return v > 0 ? " is-up" : " is-down";
  }

  // The sign follows the figure as printed, so a change that rounds to
  // nothing reads ±0.0 and never −0.0.
  function fmtDelta(v) {
    if (v == null) return "·";
    const r = Math.round(Math.abs(v) * 10) / 10;
    return (r === 0 ? "±" : v > 0 ? "+" : "−") + SPL.num(r, 1);
  }

  // "4 October 2026" / "4 de octubre de 2026".
  function longDate(iso) {
    return SPL.date(iso, { day: "numeric", month: "long", year: "numeric" });
  }

  // "22 Nov" / "22 nov".
  function shortDate(iso) {
    if (!iso) return "·";
    return SPL.date(iso, { day: "numeric", month: "short" });
  }

  function esc(s) {
    const d = document.createElement("div");
    d.textContent = s == null ? "" : s;
    return d.innerHTML;
  }
})();
