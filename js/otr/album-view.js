/* ──────────────────────────────────────────────────────────────────
   Off the Record — the album view.

   One layout, whichever record is selected, entirely in that record's
   own colour. The data points are its songs.

   Two rules run through the drawing:

     Labels are HTML, never SVG <text>. An SVG that scales scales its
     type with it, and the 11px floor cannot be honoured by arithmetic
     against a render width nobody knows in advance.

     A missing measurement is a stated absence of the same height as the
     figure it replaces. A chart drawn at zero is a lie, an empty box is
     an accident; only a sentence saying what is missing and why is
     honest. Bastard has no audio at all, and this is how it says so.
   ────────────────────────────────────────────────────────────────── */

window.OTR = window.OTR || {};

window.OTR.albumView = (function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const el = (t, c, x) => {
    const n = document.createElement(t);
    if (c) n.className = c;
    if (x !== undefined) n.textContent = x;
    return n;
  };
  const svgEl = (t, attrs) => {
    const n = document.createElementNS(NS, t);
    Object.keys(attrs || {}).forEach((k) => n.setAttribute(k, attrs[k]));
    return n;
  };
  const mmss = (s) => (s == null ? "–"
    : Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0"));

  /** A figure that could not be drawn, at the height of the one it replaces. */
  function absence(reason) {
    const box = el("div", "fig-absent");
    box.appendChild(el("p", "fig-absent-why", reason));
    return box;
  }

  // ── the section shell ───────────────────────────────────────────
  function build(data) {
    const sec = el("section", "album-view");
    sec.id = "album-view";
    sec.setAttribute("aria-label", "The record in detail");

    const head = el("div", "av-head");
    const left = el("div", "av-id");
    const h2 = el("h2", "av-title", "");
    const meta = el("p", "av-meta", "");
    left.appendChild(h2);
    left.appendChild(meta);
    head.appendChild(left);

    const tiles = el("div", "av-tiles");
    head.appendChild(tiles);
    sec.appendChild(head);

    const run = el("figure", "av-run");
    const runCap = el("figcaption", "fig-cap", "");
    run.appendChild(runCap);
    const runBody = el("div", "av-run-body");
    run.appendChild(runBody);
    sec.appendChild(run);

    const grid = el("div", "av-grid");
    const shape = el("figure", "av-fig");
    const shapeCap = el("figcaption", "fig-cap", "The shape of the record");
    shape.appendChild(shapeCap);
    const shapeBody = el("div", "fig-body");
    shape.appendChild(shapeBody);

    const themes = el("figure", "av-fig");
    const themesCap = el("figcaption", "fig-cap", "What it is about, in order");
    themes.appendChild(themesCap);
    const themesBody = el("div", "fig-body");
    themes.appendChild(themesBody);

    const words = el("figure", "av-fig");
    const wordsCap = el("figcaption", "fig-cap", "The words");
    words.appendChild(wordsCap);
    const wordsBody = el("div", "fig-body");
    words.appendChild(wordsBody);

    grid.appendChild(shape);
    grid.appendChild(themes);
    grid.appendChild(words);

    // Built once and hidden. Emptying the grid instead would detach the
    // three figures for good, and every record chosen afterwards would
    // have nothing to draw into.
    const nothing = el("div", "av-nothing");
    nothing.hidden = true;
    nothing.appendChild(el("p", "av-nothing-lead", "Nothing to measure"));
    const nothingWhy = el("p", "av-nothing-why", "");
    nothing.appendChild(nothingWhy);
    grid.appendChild(nothing);
    sec.appendChild(grid);

    const foot = el("p", "av-foot", "");
    sec.appendChild(foot);

    return {
      node: sec,
      parts: { h2, meta, tiles, run, runCap, runBody, grid,
               shape, themes, words, nothing, nothingWhy,
               shapeBody, themesBody, wordsBody, foot },
      data,
    };
  }

  // ── the career baselines every tile compares against ────────────
  function baselines(data) {
    const out = {};
    ["tempo", "energy", "mtld", "selfRepeat", "valence"].forEach((k) => {
      const v = [];
      Object.keys(data.albums).forEach((n) => {
        const m = data.albums[n].mean || {};
        if (m[k] != null) v.push(m[k]);
      });
      out[k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    });
    return out;
  }

  // ── figures ─────────────────────────────────────────────────────

  /* The run of the record: every song to scale, so the two-minute
     interlude and the six-minute closer are visible as shapes rather
     than as numbers. Width is duration, height is energy. */
  function drawRun(host, album, onPick) {
    host.textContent = "";
    const tracks = album.tracks || [];
    if (!tracks.length) {
      host.appendChild(absence("No track listing for this release."));
      return;
    }
    const total = tracks.reduce((s, t) => s + (t.dur || 0), 0) || tracks.length;
    const hasEnergy = tracks.some((t) => t.energy != null);

    const strip = el("div", "run-strip");
    tracks.forEach((t, i) => {
      const b = el("button", "run-seat");
      b.type = "button";
      b.style.flexGrow = String(t.dur || total / tracks.length);
      b.title = `${t.n}. ${t.title} · ${mmss(t.dur)}`;
      b.setAttribute("aria-label", `${t.title}, ${mmss(t.dur)}`);
      const fill = el("span", "run-fill");
      // Energy drives height. Without it every seat is the same height and
      // the caption says the bars are duration only.
      fill.style.height = hasEnergy
        ? Math.round(16 + (t.energy == null ? 0.25 : t.energy) * 84) + "%"
        : "62%";
      // Weight as well as height. One album's colour across a whole section
      // goes flat when every mark is the same tone, and a grey record like
      // Goblin is the worst case; letting energy drive opacity too gives the
      // run a tonal range and makes the loud tracks carry.
      if (hasEnergy && t.energy != null) {
        fill.style.opacity = (0.42 + t.energy * 0.58).toFixed(2);
      }
      if (t.energy == null && hasEnergy) fill.classList.add("is-unmeasured");
      b.appendChild(fill);
      b.appendChild(el("span", "run-no", String(t.n == null ? i + 1 : t.n)));
      b.addEventListener("click", () => onPick(i));
      b.addEventListener("focus", () => onPick(i));
      strip.appendChild(b);
    });
    host.appendChild(strip);
  }

  /* Tempo and energy across the running order. The question is where a
     record lifts and where it sits down, which is a shape over position,
     so the two are co-plotted: the places they diverge are the finding. */
  function drawShape(host, album) {
    host.textContent = "";
    const tracks = (album.tracks || []).filter((t) => t.tempo != null);
    if (tracks.length < 3) {
      host.appendChild(absence(
        album.absent === "not on streaming"
          ? "Bastard was never released to streaming, so there is no audio to measure. Its words are read below."
          : "Too few tracks carry audio for a shape."));
      return;
    }
    const W = 320, H = 132, P = { t: 10, r: 8, b: 16, l: 8 };
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "fig-svg",
                               preserveAspectRatio: "none", "aria-hidden": "true" });
    const xs = (i) => P.l + (i / Math.max(tracks.length - 1, 1)) * (W - P.l - P.r);
    const tlo = Math.min(...tracks.map((t) => t.tempo));
    const thi = Math.max(...tracks.map((t) => t.tempo));
    const yT = (v) => H - P.b - ((v - tlo) / ((thi - tlo) || 1)) * (H - P.t - P.b);
    const yE = (v) => H - P.b - (v || 0) * (H - P.t - P.b);

    svg.appendChild(svgEl("line", { x1: P.l, y1: H - P.b, x2: W - P.r, y2: H - P.b,
                                    class: "fig-axis" }));
    const area = tracks.map((t, i) => `${xs(i)},${yE(t.energy)}`).join(" ");
    svg.appendChild(svgEl("polygon", {
      points: `${P.l},${H - P.b} ${area} ${W - P.r},${H - P.b}`, class: "fig-area" }));
    svg.appendChild(svgEl("polyline", {
      points: tracks.map((t, i) => `${xs(i)},${yT(t.tempo)}`).join(" "),
      class: "fig-line" }));
    tracks.forEach((t, i) => {
      svg.appendChild(svgEl("circle", { cx: xs(i), cy: yT(t.tempo), r: 2.2,
                                        class: "fig-dot" }));
    });
    host.appendChild(svg);

    const key = el("p", "fig-key");
    key.appendChild(el("span", "k-line", `tempo ${Math.round(tlo)}–${Math.round(thi)} BPM`));
    key.appendChild(el("span", "k-area", "energy"));
    host.appendChild(key);
  }

  /* Themes across the running order. A pie of theme totals throws away
     sequence, which is the only thing that makes a record rather than a
     bag of songs: a theme that enters at track four and owns the back
     half is the fact worth seeing. */
  function drawThemes(host, album, themes) {
    host.textContent = "";
    const tracks = (album.tracks || []).filter((t) => t.themeWeights);
    if (!themes.length || tracks.length < 3) {
      host.appendChild(absence("Not enough lyrics on this release to read themes."));
      return;
    }
    const k = themes.length;
    const W = 320, H = 132, P = { t: 8, r: 8, b: 16, l: 8 };
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "fig-svg",
                               preserveAspectRatio: "none", "aria-hidden": "true" });
    const xs = (i) => P.l + (i / Math.max(tracks.length - 1, 1)) * (W - P.l - P.r);
    const inner = H - P.t - P.b;

    const base = tracks.map(() => H - P.b);
    for (let b = 0; b < k; b += 1) {
      const top = tracks.map((t, i) => base[i] - (t.themeWeights[b] || 0) * inner);
      const fwd = tracks.map((t, i) => `${xs(i)},${top[i]}`).join(" ");
      const back = tracks.map((t, i) => `${xs(tracks.length - 1 - i)},${base[tracks.length - 1 - i]}`).join(" ");
      const band = svgEl("polygon", { points: `${fwd} ${back}`, class: "fig-band" });
      // One hue, stepped alphas: the whole section stays the album's colour.
      band.style.opacity = String(0.86 - b * 0.15);
      svg.appendChild(band);
      tracks.forEach((t, i) => { base[i] = top[i]; });
    }
    host.appendChild(svg);

    const legend = el("ul", "fig-themes");
    themes.slice(0, 3).forEach((t, i) => {
      const li = el("li");
      const sw = el("span", "th-sw");
      sw.style.opacity = String(0.86 - i * 0.15);
      li.appendChild(sw);
      li.appendChild(el("span", "th-label", t.terms.slice(0, 3).join(" · ")));
      legend.appendChild(li);
    });
    host.appendChild(legend);
  }

  /* Vocabulary as a comparison with the artist's own baseline, because
     "rich" means nothing on its own but "denser than his average" is a
     claim a reader can check. */
  function drawWords(host, album, base) {
    host.textContent = "";
    const m = album.mean || {};
    if (m.mtld == null && m.selfRepeat == null) {
      host.appendChild(absence("No lyrics were found for this release."));
      return;
    }
    const rows = [
      ["Vocabulary", m.mtld, base.mtld, 0],
      ["Hooks and repeats", m.selfRepeat, base.selfRepeat, 2],
      ["Tone", m.valence, base.valence, 2],
    ];
    const list = el("ul", "word-rows");
    rows.forEach(([label, v, b, dp]) => {
      const li = el("li");
      li.appendChild(el("span", "w-label", label));
      if (v == null || b == null) {
        li.appendChild(el("span", "w-val", "–"));
        list.appendChild(li);
        return;
      }
      const d = v - b;
      const bar = el("span", "w-bar");
      const fill = el("i");
      const span = Math.max(Math.abs(d), 0.0001);
      fill.style.width = Math.min(50, (Math.abs(d) / (Math.abs(b) || span)) * 50) + "%";
      fill.className = d >= 0 ? "is-up" : "is-down";
      bar.appendChild(fill);
      li.appendChild(bar);
      li.appendChild(el("span", "w-val", v.toFixed(dp)));
      li.appendChild(el("span", "w-delta " + (d >= 0 ? "is-up" : "is-down"),
                        (d >= 0 ? "+" : "−") + Math.abs(d).toFixed(dp)));
      list.appendChild(li);
    });
    host.appendChild(list);

    const names = [];
    (album.tracks || []).forEach((t) => (t.names || []).forEach((n) => names.push(n.name)));
    if (names.length) {
      const seen = {};
      names.forEach((n) => { seen[n] = (seen[n] || 0) + 1; });
      const top = Object.keys(seen).sort((a, b) => seen[b] - seen[a]).slice(0, 6);
      const p = el("p", "word-names");
      p.appendChild(el("span", "wn-lead", "Names: "));
      p.appendChild(document.createTextNode(top.join(", ")));
      host.appendChild(p);
    }
  }

  // ── tiles ───────────────────────────────────────────────────────
  function tile(label, value, unit, delta, dp) {
    const d = el("div", "av-tile");
    d.appendChild(el("span", "t-label", label));
    const row = el("span", "t-row");
    row.appendChild(el("b", null, value == null ? "–" : value.toFixed(dp)));
    if (unit) row.appendChild(el("span", "t-unit", unit));
    d.appendChild(row);
    if (delta != null && value != null) {
      d.appendChild(el("span", "t-delta " + (delta >= 0 ? "is-up" : "is-down"),
                       (delta >= 0 ? "+" : "−") + Math.abs(delta).toFixed(dp)
                       + " vs career"));
    }
    return d;
  }

  /* A record with nothing to measure gets one sentence, not four empty
     boxes. Bastard was self-released in 2009 and never licensed to
     streaming, so there is no audio and no track list to hang lyrics on.
     That is a fact about how the music industry treated a free mixtape,
     which is worth saying once, properly. */
  function drawNothing(view, album) {
    const p = view.parts;
    p.run.hidden = true;
    p.tiles.textContent = "";
    p.shape.hidden = p.themes.hidden = p.words.hidden = true;
    p.nothing.hidden = false;
    p.grid.classList.add("is-empty");
    p.nothingWhy.textContent = album.absent === "not on streaming"
      ? "This record was self-released and never licensed to streaming. There "
        + "is no audio to analyse and no track listing to hang lyrics on, so "
        + "every figure on this page is blank for it. The silence is itself "
        + "the finding: the earliest work is the hardest to read, because "
        + "nobody has catalogued it."
      : "This release has not been fetched yet.";
    p.foot.textContent = "";
  }

  // ── update ──────────────────────────────────────────────────────
  function update(view, album, onPick) {
    const p = view.parts;
    const base = view.base;
    window.OTR.ink.apply(view.node, album.color);

    p.h2.textContent = album.title;
    const bits = [String(album.year), album.kind === "mixtape" ? "Mixtape" : "Album",
                  (album.tracks || []).length + " tracks"];
    if ((album.tags || []).length) bits.push(album.tags.slice(0, 3).join(" · "));
    p.meta.textContent = bits.join("  ·  ");

    if (!(album.tracks || []).length) {
      drawNothing(view, album);
      return;
    }
    p.run.hidden = false;
    p.shape.hidden = p.themes.hidden = p.words.hidden = false;
    p.nothing.hidden = true;
    p.grid.classList.remove("is-empty");

    const m = album.mean || {};
    p.tiles.textContent = "";
    p.tiles.appendChild(tile("Tempo", m.tempo, "BPM",
                             m.tempo != null && base.tempo != null ? m.tempo - base.tempo : null, 0));
    p.tiles.appendChild(tile("Energy", m.energy, null,
                             m.energy != null && base.energy != null ? m.energy - base.energy : null, 2));
    p.tiles.appendChild(tile("Vocabulary", m.mtld, "MTLD",
                             m.mtld != null && base.mtld != null ? m.mtld - base.mtld : null, 0));
    p.tiles.appendChild(tile("Hooks", m.selfRepeat, null,
                             m.selfRepeat != null && base.selfRepeat != null
                               ? m.selfRepeat - base.selfRepeat : null, 2));

    const total = (album.tracks || []).reduce((s, t) => s + (t.dur || 0), 0);
    p.runCap.textContent = total
      ? `The run of the record — ${mmss(total)}, each song to scale`
      : "The run of the record";

    drawRun(p.runBody, album, onPick);
    drawShape(p.shapeBody, album);
    drawThemes(p.themesBody, album, view.data.themes || []);
    drawWords(p.wordsBody, album, base);

    const n = album.n || {};
    p.foot.textContent =
      `Audio measured on ${n.audio || 0} of ${(album.tracks || []).length} tracks from `
      + `30-second previews; lyrics read on ${n.lyrics || 0}. `
      + `Energy is scaled against this artist's own range.`;
  }

  function mount(data, onPick) {
    const view = build(data);
    view.base = baselines(data);
    return {
      node: view.node,
      show(album) { update(view, album, onPick); },
    };
  }

  return { mount };
})();
