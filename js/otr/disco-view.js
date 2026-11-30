/* ──────────────────────────────────────────────────────────────────
   Off the Record — the discography view.

   The same grammar one level out: each album is a single point and the
   subject is how the work changes across fifteen years.

   This section belongs to no album, so it is drawn in the room's green.
   The only per-album colour here is each dot, which carries its own
   sleeve hex. That keeps the rule clean: the album view is the record's
   colour, the hero and this are the room's.

   Time is real time, not album order. The four-year silence between
   Call Me If You Get Lost and Chromakopia is half the story, and an
   evenly spaced axis would throw it away.
   ────────────────────────────────────────────────────────────────── */

window.OTR = window.OTR || {};

window.OTR.discoView = (function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const el = (t, c, x) => {
    const n = document.createElement(t);
    if (c) n.className = c;
    if (x !== undefined) n.textContent = x;
    return n;
  };
  const sv = (t, a) => {
    const n = document.createElementNS(NS, t);
    Object.keys(a || {}).forEach((k) => n.setAttribute(k, a[k]));
    return n;
  };
  const timeOf = (iso, year) => {
    if (!iso) return year;
    const [y, m, d] = iso.split("-").map(Number);
    return y + ((m - 1) * 30.4 + (d - 1)) / 365;
  };

  const MEASURES = [
    { key: "energy", label: "Energy", dp: 2 },
    { key: "tempo", label: "Tempo", dp: 0 },
    { key: "mtld", label: "Vocabulary", dp: 0 },
    { key: "selfRepeat", label: "Hooks", dp: 2 },
    { key: "valence", label: "Tone", dp: 2 },
  ];

  function rows(data) {
    return Object.keys(data.albums).map((title) => {
      const a = data.albums[title];
      return {
        title,
        year: a.year,
        t: timeOf(a.date, a.year),
        color: a.color,
        mean: a.mean || {},
        tracks: a.tracks || [],
        themeWeights: a.themeWeights || [],
        absent: a.absent,
      };
    }).sort((x, y) => x.t - y.t);
  }

  /* The career plane. Albums placed on real time against one measure and
     joined in order, so a career reads as a path rather than a cloud. An
     album missing the measure is not omitted and not plotted at zero: it
     sits as a hollow ring in a lane below, and the path breaks across it. */
  function drawPlane(host, list, key, onPick, selected) {
    host.textContent = "";
    const W = 1000, H = 300, P = { t: 22, r: 20, b: 48, l: 44 };
    const have = list.filter((r) => r.mean[key] != null);
    if (have.length < 2) {
      const p = el("p", "fig-absent-why",
        "Not enough albums carry this measure to draw a career.");
      host.appendChild(p);
      return;
    }
    const t0 = list[0].t, t1 = list[list.length - 1].t;
    const x = (t) => P.l + ((t - t0) / ((t1 - t0) || 1)) * (W - P.l - P.r);
    const vs = have.map((r) => r.mean[key]);
    const lo = Math.min(...vs), hi = Math.max(...vs);
    const pad = ((hi - lo) || 1) * 0.18;
    const y = (v) => H - P.b - ((v - lo + pad) / ((hi - lo) + pad * 2)) * (H - P.t - P.b);

    const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "dv-svg",
                            preserveAspectRatio: "none", "aria-hidden": "true" });

    [0, 0.5, 1].forEach((f) => {
      const yy = P.t + f * (H - P.t - P.b);
      svg.appendChild(sv("line", { x1: P.l, y1: yy, x2: W - P.r, y2: yy, class: "dv-grid" }));
    });
    // the lane where an album with no measurement sits
    svg.appendChild(sv("line", { x1: P.l, y1: H - P.b + 20, x2: W - P.r,
                                 y2: H - P.b + 20, class: "dv-lane" }));

    // the path, broken wherever a record has nothing to say
    let run = [];
    const segs = [];
    list.forEach((r) => {
      if (r.mean[key] == null) { if (run.length) segs.push(run); run = []; }
      else run.push(r);
    });
    if (run.length) segs.push(run);
    segs.forEach((seg) => {
      if (seg.length < 2) return;
      svg.appendChild(sv("polyline", {
        points: seg.map((r) => `${x(r.t)},${y(r.mean[key])}`).join(" "),
        class: "dv-path" }));
    });
    if (segs.length > 1) {
      for (let i = 0; i < segs.length - 1; i += 1) {
        const a = segs[i][segs[i].length - 1], b = segs[i + 1][0];
        svg.appendChild(sv("line", { x1: x(a.t), y1: y(a.mean[key]),
                                     x2: x(b.t), y2: y(b.mean[key]), class: "dv-gap" }));
      }
    }

    list.forEach((r) => {
      const missing = r.mean[key] == null;
      const cy = missing ? H - P.b + 20 : y(r.mean[key]);
      const g = sv("g", { class: "dv-pt" + (r.title === selected ? " is-sel" : "") });
      const dot = sv("circle", { cx: x(r.t), cy, r: missing ? 5 : 7 });
      dot.setAttribute("class", missing ? "dv-dot is-missing" : "dv-dot");
      if (!missing) dot.style.fill = r.color;
      else dot.style.stroke = r.color;
      g.appendChild(dot);
      // a fat invisible target: a 7px dot is not a hit area
      const hit = sv("circle", { cx: x(r.t), cy, r: 18, class: "dv-hit" });
      g.appendChild(hit);
      g.addEventListener("click", () => onPick(r.title));
      svg.appendChild(g);
    });
    host.appendChild(svg);

    // Labels are HTML over the figure: an SVG that scales scales its type,
    // and the 11px floor cannot survive that.
    const marks = el("div", "dv-marks");
    list.forEach((r) => {
      const m = el("button", "dv-mark" + (r.title === selected ? " is-sel" : ""));
      m.type = "button";
      m.style.left = (x(r.t) / W * 100).toFixed(2) + "%";
      m.appendChild(el("span", "dv-mark-year", String(r.year)));
      m.appendChild(el("span", "dv-mark-title", r.title));
      m.addEventListener("click", () => onPick(r.title));
      marks.appendChild(m);
    });
    host.appendChild(marks);
  }

  /* Nine shapes at one scale. The plane says where a record sits; it
     cannot say what shape it is. This grid is also the navigation. */
  function drawShapes(host, list, onPick, selected) {
    host.textContent = "";
    const all = list.flatMap((r) => r.tracks.map((t) => t.energy)).filter((v) => v != null);
    const hi = all.length ? Math.max(...all) : 1;
    const grid = el("div", "dv-shapes");
    list.forEach((r) => {
      const card = el("button", "dv-shape" + (r.title === selected ? " is-sel" : ""));
      card.type = "button";
      card.style.setProperty("--tone", r.color);
      const vals = r.tracks.map((t) => t.energy).filter((v) => v != null);
      if (vals.length > 2) {
        const W = 160, H = 46;
        const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "ds-svg",
                                preserveAspectRatio: "none", "aria-hidden": "true" });
        const xs = (i) => (i / (vals.length - 1)) * W;
        const ys = (v) => H - 4 - (v / hi) * (H - 10);
        svg.appendChild(sv("polygon", {
          points: `0,${H} ${vals.map((v, i) => `${xs(i)},${ys(v)}`).join(" ")} ${W},${H}`,
          class: "ds-area" }));
        card.appendChild(svg);
      } else {
        card.appendChild(el("span", "ds-none", "no audio"));
      }
      card.appendChild(el("span", "ds-year", String(r.year)));
      card.appendChild(el("span", "ds-title", r.title));
      card.addEventListener("click", () => onPick(r.title));
      grid.appendChild(card);
    });
    host.appendChild(grid);
  }

  /* The theme river: what he writes about now that he did not in 2011.
     Same form as the album view's bands, one level out, so the reader
     has already learned to read it. */
  function drawRiver(host, list, themes) {
    host.textContent = "";
    const have = list.filter((r) => (r.themeWeights || []).length);
    if (!themes.length || have.length < 3) {
      host.appendChild(el("p", "fig-absent-why", "Not enough lyrics to read a drift."));
      return;
    }
    const W = 1000, H = 120, P = { t: 6, r: 20, b: 6, l: 44 };
    const t0 = have[0].t, t1 = have[have.length - 1].t;
    const x = (t) => P.l + ((t - t0) / ((t1 - t0) || 1)) * (W - P.l - P.r);
    const inner = H - P.t - P.b;
    const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "dv-river",
                            preserveAspectRatio: "none", "aria-hidden": "true" });
    const base = have.map(() => H - P.b);
    themes.forEach((th, b) => {
      const top = have.map((r, i) => base[i] - (r.themeWeights[b] || 0) * inner);
      const fwd = have.map((r, i) => `${x(r.t)},${top[i]}`).join(" ");
      const back = have.map((r, i) => {
        const j = have.length - 1 - i;
        return `${x(have[j].t)},${base[j]}`;
      }).join(" ");
      const band = sv("polygon", { points: `${fwd} ${back}`, class: "dv-band" });
      band.style.opacity = String(0.8 - b * 0.13);
      svg.appendChild(band);
      have.forEach((r, i) => { base[i] = top[i]; });
    });
    host.appendChild(svg);
  }

  function mount(data, onPick) {
    const list = rows(data);
    const sec = el("section", "disco-view");
    sec.id = "disco-view";
    sec.setAttribute("aria-label", "The whole discography");

    const head = el("div", "dv-head");
    const h2 = el("h2", "dv-title", "Fifteen years");
    const blurb = el("p", "dv-blurb",
      "Every record as one point, placed on the year it arrived. The gaps are "
      + "real: the four years between Call Me If You Get Lost and Chromakopia "
      + "are as much a fact about the work as the records either side of them.");
    head.appendChild(h2);
    head.appendChild(blurb);

    const picker = el("div", "dv-picker");
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-label", "Measure");
    head.appendChild(picker);
    sec.appendChild(head);

    const plane = el("figure", "dv-fig");
    const planeBody = el("div", "dv-plane");
    plane.appendChild(planeBody);
    sec.appendChild(plane);

    const river = el("figure", "dv-fig");
    river.appendChild(el("figcaption", "fig-cap", "What he writes about, over time"));
    const riverBody = el("div", "fig-body");
    river.appendChild(riverBody);
    sec.appendChild(river);

    const shapes = el("figure", "dv-fig");
    shapes.appendChild(el("figcaption", "fig-cap",
      "The shape of each record, at one scale"));
    const shapesBody = el("div", "fig-body");
    shapes.appendChild(shapesBody);
    sec.appendChild(shapes);

    sec.appendChild(el("p", "av-foot",
      "Audio is measured from 30-second previews, so it describes the excerpt "
      + "rather than the whole song. Bastard was never released to streaming "
      + "and carries no audio at all."));

    let measure = "energy";
    let selected = null;

    MEASURES.forEach((m) => {
      const b = el("button", "dv-opt" + (m.key === measure ? " is-on" : ""));
      b.type = "button";
      b.textContent = m.label;
      const usable = list.filter((r) => r.mean[m.key] != null).length;
      if (usable < 2) {
        b.disabled = true;
        b.title = "Too few records carry this measure";
      }
      b.addEventListener("click", () => {
        measure = m.key;
        [...picker.children].forEach((c) => c.classList.toggle("is-on", c === b));
        drawPlane(planeBody, list, measure, onPick, selected);
      });
      picker.appendChild(b);
    });

    drawPlane(planeBody, list, measure, onPick, selected);
    drawRiver(riverBody, list, data.themes || []);
    drawShapes(shapesBody, list, onPick, selected);

    return {
      node: sec,
      select(title) {
        selected = title;
        drawPlane(planeBody, list, measure, onPick, selected);
        drawShapes(shapesBody, list, onPick, selected);
      },
    };
  }

  return { mount };
})();
