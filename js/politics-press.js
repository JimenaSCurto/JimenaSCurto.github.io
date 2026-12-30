/* ──────────────────────────────────────────────────────────────────
   Reading Politics on the home page: one newspaper per country, with
   its lead chart printed on the paper and running off the edge of it
   into the dark page.

     · The words (names, headlines, decks) are in
       data/politics-press.json, in English and Spanish.
     · The lines, the big figure and the small facts are read from the
       readings' own data and from the hubs' manifests, so they move
       when the data does. THE HEADLINES DO NOT: when a snapshot is
       updated, check they are still true.

   A click anywhere on an edition opens the country's hub; each story
   at the foot of the paper opens its own reading. With a mouse, the
   sheet under the pointer straightens, lifts and leans after it, and
   a label at the cursor says what a click would open.

   gallery.js calls politicsPress.render(el, projects). The chart is
   drawn twice at the same place: once in light on the page, once in
   ink, clipped to the exact outline of the tilted paper.
   ────────────────────────────────────────────────────────────────── */

(function () {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cache = new Map();
  const load = (url) => {
    if (!cache.has(url)) cache.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    return cache.get(url);
  };
  const lang = () => (window.i18n && window.i18n.lang === "es" ? "es" : "en");
  const T = (en, es) => (lang() === "es" ? es : en);
  const say = (o) => o[lang()] || o.en;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const num = (v, d) => v.toFixed(d).replace(".", T(".", ","));
  const page = (slug) => `projects/${encodeURIComponent(slug)}.html`;
  const NUMBERS = {
    en: ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"],
    es: ["Cero", "Una", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho", "Nueve"],
  };
  const readings = (n) => `${NUMBERS[lang()][n] || n} ${n === 1 ? T("reading", "lectura") : T("readings", "lecturas")}`;

  // ── Geometry ─────────────────────────────────────────────────────
  const pt = (p) => p.map((n) => n.toFixed(1)).join(",");
  const straight = (ps) => "M" + ps.map(pt).join(" L");
  const smooth = (ps) => ps.map((p, i) => {
    if (!i) return "M" + pt(p);
    const q = ps[i - 1], m = (p[0] + q[0]) / 2;
    return `C${pt([m, q[1]])} ${pt([m, p[1]])} ${pt(p)}`;
  }).join(" ");
  const timeScale = (dates, w) => {
    const t = dates.map((d) => +new Date(d)), a = t[0], b = t[t.length - 1];
    return t.map((x) => ((x - a) / (b - a)) * w);
  };
  const stroke = (d, color, width, cls = "") =>
    `<path class="pp-line ${cls}" pathLength="1" d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;

  // Spain: every worry is a line, the largest one lifted out of the rest.
  function worries(D, vw, small) {
    const last = D.series.length - 1;
    const rows = D.worries.map((w) => ({ w, v: D.series.map((s) => s.v[w.k]) })).sort((a, b) => b.v[last] - a.v[last]);
    const gap = small ? 13 : 14, k = small ? 2.5 : 2.2;
    const W = small ? vw : vw - 250;
    const top = Math.max(...rows[0].v) * k + 14, H = top + rows.length * gap;
    const xs = timeScale(D.series.map((s) => s.date), W);
    const y = (i, v) => top + i * gap - v * k;
    const draw = (ink) => rows.map((r, i) => i && stroke(smooth(xs.map((x, j) => [x, y(i, r.v[j])])),
      ink ? "#7c3327" : `hsl(${8 + i * 1.5} ${74 - i * 2}% ${60 - i * 1.8}%)`, ink ? 1.3 : 1.5)).filter(Boolean).join("") +
      stroke(smooth(xs.map((x, j) => [x, y(0, rows[0].v[j])])), ink ? "#c2200f" : "#ffcf4d", ink ? 5 : 4.5);
    const name = (w) => lang() === "es" ? (w.es && (w.es.short || w.es.name)) || w.name
      : w.name.replace(/^The Government.*/, "The Government");
    const ends = small ? "" : `<div class="pp-ends" style="left:${W + 12}px">${rows.map((r, i) =>
      `<span class="${i ? "" : "is-lead"}" style="top:${y(i, r.v[last]).toFixed(0)}px">${esc(name(r.w))}${i ? ` <b>${Math.round(r.v[last])}%</b>` : ""}</span>`).join("")}</div>`;
    const lead = name(rows[0].w).toLowerCase(), now = Math.round(rows[0].v[last]), then = Math.round(rows[0].v[0]);
    return {
      H, W, light: draw(false), ink: draw(true), ends,
      big: `<b>${now}%</b>${T(`name ${esc(lead)} today.<br>Three years ago it was ${then}%.`,
        `señala hoy la ${esc(lead)}.<br>Hace tres años era el ${then}%.`)}`,
    };
  }

  // Argentina: two lines and the distance between them, one thread at a time.
  function gapChart(D, vw, small) {
    const A = D.trend.lla, B = D.trend.per, H = small ? 210 : 200, step = small ? 6 : 10;
    const all = A.concat(B).map((r) => r.v), lo = Math.min(...all) - 0.7, hi = Math.max(...all) + 1;
    const y = (v) => H - ((v - lo) / (hi - lo)) * H;
    const xs = timeScale(A.map((r) => r.date), vw);
    const pa = A.map((r, i) => [xs[i], y(r.v)]), pb = B.map((r, i) => [xs[i], y(r.v)]);
    let threads = "";
    for (let x = 0, i = 1; x <= vw; x += step) {
      while (i < xs.length - 1 && xs[i] < x) i++;
      const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
      const at = (p) => (p[i - 1][1] + t * (p[i][1] - p[i - 1][1])).toFixed(1);
      threads += `M${x},${at(pa)}V${at(pb)}`;
    }
    const draw = (ink) =>
      (ink ? "" : `<defs><linearGradient id="pp-thread" gradientUnits="userSpaceOnUse" x1="0" y1="${H * 0.1}" x2="0" y2="${H * 0.9}"><stop stop-color="#a77bea"/><stop offset="1" stop-color="#74c0f5"/></linearGradient></defs>`) +
      `<path class="pp-threads" d="${threads}" fill="none" stroke="${ink ? "#7f8fa3" : "url(#pp-thread)"}" stroke-width="1.3"/>` +
      stroke(straight(pa), ink ? "#6b3fa0" : "#b48cf2", 4.5) + stroke(straight(pb), ink ? "#1f6fae" : "#7cc6fa", 4.5);
    const g0 = A[0].v - B[0].v, g1 = A[A.length - 1].v - B[B.length - 1].v;
    return {
      H, W: vw, light: draw(false), ink: draw(true), ends: "",
      big: `<b>${num(g0, 1)} ${T("points", "puntos")}</b>${T(`is where the year began.<br>By November it was ${num(g1, 1)}.`,
        `al empezar el año.<br>En noviembre, ${num(g1, 1)}.`)}`,
    };
  }
  const CHARTS = { worries, gap: gapChart };

  // ── One edition ──────────────────────────────────────────────────
  function edition(project, E, topic, D, live, vw, small) {
    const secs = (topic && topic.sections) || [];
    const sec = (slug) => secs.find((s) => s.page === slug) || {};
    const label = (s) => (lang() === "es" && s.es && s.es.label) || s.label || "";
    const fact = (st) => {
      const s = sec(st.page), f = (s.facts || [])[st.fact];
      if (!f) return "";
      const k = lang() === "es" ? ES_FACT[f.k] || f.k : f.k;
      // A poll count is read from the reading's own snapshot, as the hub does.
      const v = live[st.page] == null ? f.v : live[st.page];
      return `${T(v, String(v).replace(/,(?=\d{3})/g, "."))} ${k.toLowerCase()}`;
    };
    const chart = D && CHARTS[E.chart] ? CHARTS[E.chart](D, vw, small) : null;
    const hub = page(project.slug);
    const open = `${T("Open", "Abrir")} ${project.flag === "ar" ? T("the Argentine edition", "la edición argentina") : T("the Spanish edition", "la edición española")}`;
    const layer = (kind, inner, extra = "") => `<div class="pp-layer pp-${kind}" aria-hidden="true" style="height:${chart.H}px"><svg width="${chart.W}" height="${chart.H}">${inner}</svg>${extra}</div>`;
    return `<article class="pp-run pp-run-${project.flag}" data-open="${esc(open)}">
      <a class="pp-area" href="${hub}" tabindex="-1" aria-hidden="true"></a>
      <div class="pp-paper">
        <h4 class="pp-title"><a href="${hub}"><small>${esc(say(E.kicker))}</small> <span>${esc(say(E.name))}</span></a></h4>
        <p class="pp-top"><span>${esc(E.place)}</span><span>${readings(secs.length)}</span><span>2026</span></p>
        <p class="pp-headline">${esc(say(E.lead.headline))}</p>
        <p class="pp-deck">${esc(say(E.lead.deck))}</p>
        <div class="pp-slot" style="height:${chart ? chart.H : 0}px"></div>
        <div class="pp-stories">${E.stories.map((st) => `<a class="pp-story" href="${page(st.page)}">
          <span class="pp-kicker">${esc(label(sec(st.page)))}<i class="pp-go" aria-hidden="true">→</i></span>
          <span class="pp-story-head">${esc(say(st.headline))}</span>
          <span class="pp-fact">${esc(fact(st))}</span></a>`).join("")}</div>
        <a class="pp-more" href="${hub}">${esc(open)} <span class="arrow">→</span></a>
      </div>
      ${chart ? layer("light", chart.light, chart.ends) + layer("ink", chart.ink) + `<p class="pp-big">${chart.big}</p>` : ""}
    </article>`;
  }
  const ES_FACT = { Polls: "encuestas", Speeches: "discursos", Interviews: "entrevistas", Studies: "estudios", Countries: "países" };

  // Lay both drawings over the gap left for them, and cut the ink one
  // to the four corners of the tilted sheet.
  const sheets = new WeakMap();
  function fit(root) {
    root.querySelectorAll(".pp-run").forEach((run) => {
      const paper = run.querySelector(".pp-paper"), slot = run.querySelector(".pp-slot"), ink = run.querySelector(".pp-ink");
      const top = paper.offsetTop + slot.offsetTop;
      run.querySelectorAll(".pp-layer").forEach((l) => { l.style.top = top + "px"; });
      const w = paper.offsetWidth / 2, h = paper.offsetHeight / 2;
      const old = sheets.get(run) || { turn: 0, lift: 0 };
      sheets.set(run, Object.assign(old, {
        paper, ink, w, h, cx: paper.offsetLeft + w, cy: paper.offsetTop + h - top,
        tilt: parseFloat(getComputedStyle(paper).getPropertyValue("--tilt")) || 0,
      }));
      pose(old);
    });
  }

  // Turn and lift one sheet. The cut of the ink drawing goes with it, so
  // the lines keep changing colour exactly at the edge of the paper.
  function pose(s) {
    s.paper.style.setProperty("--turn", s.turn.toFixed(3) + "deg");
    s.paper.style.setProperty("--lift", s.lift.toFixed(2) + "px");
    if (!s.ink) return;
    const a = (s.tilt + s.turn) * Math.PI / 180, { w, h, cx } = s, cy = s.cy + s.lift;
    s.ink.style.clipPath = `polygon(${[[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) =>
      `${(cx + x * Math.cos(a) - y * Math.sin(a)).toFixed(1)}px ${(cy + x * Math.sin(a) + y * Math.cos(a)).toFixed(1)}px`).join(",")})`;
  }

  // ── Under the mouse ──────────────────────────────────────────────
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  let tag = null;
  function hover(root) {
    if (tag) tag.classList.remove("is-on");
    if (still || !mouse.matches) return;
    if (!tag) {
      tag = document.createElement("div");
      tag.className = "pp-tag";
      tag.setAttribute("aria-hidden", "true");
      document.body.appendChild(tag);
    }
    root.querySelectorAll(".pp-run").forEach((run) => {
      let turn = 0, lift = 0, frame = 0;
      const step = () => {
        const s = sheets.get(run);
        frame = 0;
        if (!s || !run.isConnected) return;
        s.turn += (turn - s.turn) * 0.14;
        s.lift += (lift - s.lift) * 0.14;
        const done = Math.abs(turn - s.turn) < 0.004 && Math.abs(lift - s.lift) < 0.05;
        if (done) { s.turn = turn; s.lift = lift; }
        pose(s);
        if (!done) frame = requestAnimationFrame(step);
      };
      const go = () => { if (!frame) frame = requestAnimationFrame(step); };
      run.addEventListener("pointermove", (e) => {
        const s = sheets.get(run);
        if (e.pointerType !== "mouse" || !s) return;
        const story = e.target.closest(".pp-story");
        const x = Math.max(-1, Math.min(1, (e.clientX - run.getBoundingClientRect().left - s.cx) / s.w));
        turn = -s.tilt + x * 0.7;
        lift = -12;
        run.classList.add("is-over");
        run.classList.toggle("on-story", !!story);
        tag.textContent = (story ? T("Read this one", "Leer esta") : run.dataset.open) + " →";
        tag.classList.toggle("is-ar", run.classList.contains("pp-run-ar"));
        // Beside the pointer, and on its other side near the right edge.
        const wide = tag.offsetWidth, flip = e.clientX + 22 + wide > document.documentElement.clientWidth;
        tag.style.translate = `${e.clientX + (flip ? -wide - 16 : 22)}px ${e.clientY + 20}px`;
        tag.classList.add("is-on");
        go();
      });
      run.addEventListener("pointerleave", () => {
        turn = lift = 0;
        run.classList.remove("is-over", "on-story");
        tag.classList.remove("is-on");
        go();
      });
    });
  }

  // The lines draw themselves once, the first time each paper is seen.
  const drawn = new Set();
  function animate(root) {
    if (still || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.closest(".pp-run").classList.add("is-drawn");
    }), { threshold: 0.25 });
    root.querySelectorAll(".pp-run").forEach((run) => {
      if (drawn.has(run.className)) return;
      drawn.add(run.className);
      run.classList.add("will-draw");
      const slot = run.querySelector(".pp-light");
      if (slot) io.observe(slot);
    });
  }

  let mount = null, shown = [], stamp = "", turn = 0;
  async function paint(force) {
    if (!mount) return;
    const vw = document.documentElement.clientWidth, small = vw <= 900;
    const key = [lang(), vw, shown.map((p) => p.slug)].join("|");
    if (!force && key === stamp) return;
    stamp = key;
    const mine = ++turn;
    const copy = await load("data/politics-press.json");
    const parts = await Promise.all(shown.filter((p) => copy && copy[p.flag]).map(async (p) => {
      const E = copy[p.flag];
      const [topic, D] = await Promise.all([load(`data/topics/${encodeURIComponent(p.slug)}.json`), load(E.data)]);
      const live = {};
      await Promise.all(E.stories.filter((st) => st.count).map(async (st) => {
        const d = await load(st.count);
        if (d && d.meta && d.meta.counts) live[st.page] = d.meta.counts.polls;
      }));
      return edition(p, E, topic, D, live, vw, small);
    }));
    if (mine !== turn) return;           // a newer language or width took over
    mount.style.setProperty("--pp-vw", vw + "px");
    mount.innerHTML = parts.join("");
    fit(mount);
    hover(mount);
    animate(mount);
    if (document.fonts) document.fonts.ready.then(() => fit(mount));
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => fit(mount));
      mount.querySelectorAll(".pp-paper").forEach((el) => ro.observe(el));
    }
  }

  window.politicsPress = {
    render(el, projects) {
      const group = el.closest(".work-group");
      group.hidden = projects.length === 0;
      group.classList.add("has-press");
      group.querySelector(".group-count").textContent = "";
      el.className = "politics-press";
      mount = el;
      shown = projects;
      paint(false);
    },
  };

  let wait = 0;
  addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(() => paint(false), 120); }, { passive: true });
})();
