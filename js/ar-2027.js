/* ──────────────────────────────────────────────────────────────────
   The 2027 race, month by month.

   Reads data/argentina/r2027.json (build/r2027_snapshot.py, in the
   Reading Argentine Politics folder) and draws the whole page.

   The spine is a hypothetical runoff, Javier Milei against Axel
   Kicillof, the only head-to-head the 2026 polls asked often enough to
   read over time. The stage plots MILEI'S TWO-WAY SHARE, Milei / (Milei
   + Kicillof), which is what a runoff counts: above 50 Milei wins, below
   it Kicillof does. Each poll is a dot on the middle day of its
   fieldwork, the line is the house-adjusted trend with its 80% band,
   and the news are numbered pins. The months scroll past beside it.

   Below, the first round: who leads it, whether the leader clears the
   constitution's bar for winning without a runoff, which Peronist the
   opposition runs, and how the houses lean.

   Headings and decks are written from the snapshot.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const DATA = "../data/argentina/r2027.json";
  const SPL = window.SPL;
  const T = (en, es) => SPL.t(en, es);
  const L = (v) => SPL.L(v);
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];

  const DOMAIN = ["2026-02-20", "2026-11-10"];
  const YDOM = [42, 64];
  const MILEI = "#7a4fc0", KIC = "#1f8fd0";

  let D = null;
  let chapterOn = 0;

  fetch(DATA)
    .then((r) => { if (!r.ok) throw new Error(r.status + " " + DATA); return r.json(); })
    .then((d) => { D = prepare(d); paint(); })
    .catch((e) => {
      console.error("ar-2027:", e);
      $("#am").insertAdjacentHTML("beforeend",
        `<p class="am-fail">${T("This reading could not load its data", "Esta lectura no ha podido cargar sus datos")} (<code>data/argentina/r2027.json</code>).</p>`);
    });

  SPL.on(() => { if (D) paint(); });

  let resizeT = null, lastW = 0;
  const redraw = () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      const w = Math.round($("#am").getBoundingClientRect().width);
      if (D && w && w !== lastW) { lastW = w; drawCharts(); }
    }, 120);
  };
  if ("ResizeObserver" in window) new ResizeObserver(redraw).observe($("#am"));
  else addEventListener("resize", redraw, { passive: true });

  /* ── Data ───────────────────────────────────────────────────────── */

  const DAY = 864e5;
  const ts = (iso) => Date.parse(iso + "T12:00:00Z");

  function prepare(d) {
    [...d.runoff, ...d.first].forEach((p) => { if (p.date) { p.t = ts(p.date); p.t0 = ts(p.start); p.t1 = ts(p.end); } });
    d.tp = d.runoff.filter((p) => p.inTrend);
    d.byId = new Map([...d.runoff, ...d.first].map((p) => [p.id, p]));
    d.trend.forEach((x) => { x.t = ts(x.date); });
    d.main = d.first.filter((p) => p.kind === "main");
    d.events = (d.events || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    let n = 0;
    d.events.forEach((e) => { e.t = ts(e.date); e.n = e.pin !== false && e.t >= ts(DOMAIN[0]) && e.t <= ts(DOMAIN[1]) ? ++n : 0; });
    d.pins = d.events.filter((e) => e.n);
    return d;
  }

  function at(t) {
    const tr = D.trend;
    if (t <= tr[0].t) return tr[0];
    if (t >= tr[tr.length - 1].t) return tr[tr.length - 1];
    for (let i = 1; i < tr.length; i++) {
      if (tr[i].t >= t) {
        const a = tr[i - 1], b = tr[i], f = (t - a.t) / (b.t - a.t);
        return { t, v: a.v + f * (b.v - a.v), lo: a.lo + f * (b.lo - a.lo), hi: a.hi + f * (b.hi - a.hi) };
      }
    }
    return tr[tr.length - 1];
  }
  const t0 = () => D.trend[0].t, t1 = () => D.trend[D.trend.length - 1].t;
  const clampT = (t) => Math.min(Math.max(t, t0()), t1());
  const median = (xs) => {
    const s = xs.slice().sort((a, b) => a - b);
    return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN;
  };

  /* ── Formatting ─────────────────────────────────────────────────── */

  const pct = (x, d) => SPL.pct(x, d == null ? 1 : d);
  const pts = (x, d) => SPL.signed(x, d == null ? 1 : d) + T(" pts", " pts");
  const day = (iso) => SPL.date(iso, { day: "numeric", month: "short" });
  const dayY = (iso) => SPL.date(iso, { day: "numeric", month: "short", year: "numeric" });
  const mon = (iso) => SPL.date(iso, { month: "long" });
  const isoOf = (t) => new Date(t).toISOString().slice(0, 10);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const swM = (dot) => `<span class="sw ${dot ? "sw-dot " : ""}sw-lla" aria-hidden="true"></span>`;
  const swK = (dot) => `<span class="sw ${dot ? "sw-dot " : ""}sw-per" aria-hidden="true"></span>`;
  const house = (h) => h.replace("Observatorio de Psicología Social Aplicada (UBA)", "OPSA (UBA)").replace("Consultora ", "")
    .replace(" Consultores", "").replace("Tendencias", "Tendencias");
  const fieldTxt = (p) => !p.start ? T("undated", "sin fecha") : p.approx ? T(`${mon(p.start)} (month only)`, `${mon(p.start)} (solo el mes)`)
    : (p.start === p.end ? day(p.start) : `${day(p.start)} – ${day(p.end)}`);
  const who = (s, d) => (Math.abs(s - 50) < 0.05 ? T("level", "empate")
    : s > 50 ? `Milei ${SPL.num(s, d == null ? 1 : d)}` : `Kicillof ${SPL.num(100 - s, d == null ? 1 : d)}`);
  const cand = (n) => ({ "Javier Milei": "Milei", "Axel Kicillof": "Kicillof", "Myriam Bregman": "Bregman", "Juan Schiaretti": "Schiaretti",
    "Victoria Villarruel": "Villarruel", "Mauricio Macri": "Macri", "Sergio Massa": "Massa", "Cristina Fernández de Kirchner": T("C. Kirchner", "C. Kirchner"),
    "Candidato de un espacio nuevo": T("A new space", "Un espacio nuevo"), "Otro": T("Other", "Otro"), "Izquierda": T("Left", "Izquierda"),
    "Juan Grabois": "Grabois", "Guillermo Moreno": "Moreno", "Martín Llaryora": "Llaryora", "Maximiliano Pullaro": "Pullaro", "Dante Gebel": "Gebel",
    "Jorge Brito": "Brito", "Rogelio Frigerio": "Frigerio", "Máximo Kirchner": "M. Kirchner", "Sergio Uñac": "Uñac", "Carlos Melconian": "Melconian",
    "Horacio Rodríguez Larreta": "Larreta", "Martín Lousteau": "Lousteau" }[n] || n);

  /* ── Chapters ───────────────────────────────────────────────────── */

  const CHAPTERS = [
    { key: "spring", from: "2026-02-20", to: "2026-05-31",
      when: () => T("February to May", "De febrero a mayo"),
      head: () => T("The year opened with Milei ahead in a runoff, and the spring took most of it", "El año arrancó con Milei por delante en un balotaje, y la primavera se llevó casi toda la ventaja"),
      body: (s) => [
        T(`The first runoff polls, in March, gave Milei about <b>${pct(s.start, 0)}</b> of a two-way vote against Kicillof; by the end of May the trend was at <b>${pct(s.end)}</b>. It is the same spring that took La Libertad Avanza's lead in the national vote, the Adorni affair and the year's worst inflation, and the month Kicillof took over his party in the province of Buenos Aires.`,
          `Las primeras encuestas de balotaje, en marzo, daban a Milei alrededor del <b>${pct(s.start, 0)}</b> de un voto a dos contra Kicillof; a fines de mayo la tendencia estaba en el <b>${pct(s.end)}</b>. Es la misma primavera que se llevó la ventaja de La Libertad Avanza en el voto nacional, la del caso Adorni y la peor inflación del año, y el mes en que Kicillof se quedó con su partido en la provincia de Buenos Aires.`),
        T(`The first-round polls of those months show him ahead of every rival, in <b>${s.frLeads}</b> of <b>${s.frN}</b>. Leading a first round is not winning it, though; that comes further down.`,
          `Las encuestas de primera vuelta de esos meses lo muestran por delante de todos sus rivales, en <b>${s.frLeads}</b> de <b>${s.frN}</b>. Liderar una primera vuelta no es ganarla, de todos modos; eso viene más abajo.`),
      ] },
    { key: "winter", from: "2026-06-01", to: "2026-07-31",
      when: () => T("June and July", "Junio y julio"),
      head: () => T("By midwinter the runoff had narrowed to about a point", "A mitad del invierno el balotaje se había estrechado a un punto"),
      body: (s) => [
        T(`<b>${s.n}</b> runoff polls from <b>${s.houses}</b> houses. The trend held at <b>${pct(s.end)}</b> for Milei, and its band no longer cleared 50 by much: a lead of a point or so, which a single poll's sampling error would swallow whole.`,
          `<b>${s.n}</b> encuestas de balotaje de <b>${s.houses}</b> consultoras. La tendencia se mantuvo en el <b>${pct(s.end)}</b> para Milei, y su banda ya apenas superaba el 50: una ventaja de un punto, que el error muestral de una sola encuesta se tragaría entera.`),
        T("A Cabinet Chief resigned, Peronism's civil war peaked with Máximo Kirchner calling for his mother as the candidate, and the national team lost a World Cup final. None of it moved the runoff.",
          "Dimitió un jefe de Gabinete, la guerra civil peronista tocó techo con Máximo Kirchner pidiendo a su madre como candidata y la selección perdió una final del Mundial. Nada de eso movió el balotaje."),
      ] },
    { key: "autumn", from: "2026-08-01", to: "2026-10-31",
      when: () => T("August to October", "De agosto a octubre"),
      head: () => T("Through the autumn, Milei's edge stayed under a point", "Durante el otoño, la ventaja de Milei se quedó por debajo de un punto"),
      body: (s) => [
        T(`The trend moved from <b>${pct(s.start)}</b> to <b>${pct(s.end)}</b> in three months. The houses that had begun far apart closed in on each other: Opinaia, which had Milei above 60% in March, had him at 53% in September; OPSA, which had him below 45% in June, at 51%.`,
          `La tendencia pasó del <b>${pct(s.start)}</b> al <b>${pct(s.end)}</b> en tres meses. Las consultoras que habían empezado lejos se acercaron entre sí: Opinaia, que daba a Milei por encima del 60 % en marzo, lo daba en el 53 % en septiembre; el OPSA, que lo daba por debajo del 45 % en junio, en el 51 %.`),
        T("Neither the worst social data of his term nor a judge dismissing the $LIBRA case shows up as a turn.",
          "Ni los peores datos sociales de su mandato ni el sobreseimiento en la causa $LIBRA aparecen como un giro."),
      ] },
    { key: "november", from: "2026-11-01", to: "2026-11-10",
      when: () => T("November", "Noviembre"),
      head: () => T("The record goes quiet, and the polls that come after it turn towards Kicillof", "El registro se calla, y las encuestas que llegan después se inclinan hacia Kicillof"),
      body: () => [
        T(`The last runoff poll in the record was in the field in late October. It ends with the trend at <b>${pct(D.meta.counts.runoff.trendEnd)}</b> for Milei, its band just clear of 50: an edge, relative to the average house, that no single poll could confirm.`,
          `La última encuesta de balotaje del registro se hizo a fines de octubre. Termina con la tendencia en el <b>${pct(D.meta.counts.runoff.trendEnd)}</b> para Milei, con su banda apenas por encima del 50: una ventaja, relativa a la consultora media, que ninguna encuesta por sí sola podría confirmar.`),
        T("The runoff polls published in November, not yet in the record, mostly put Kicillof ahead, some by ten points. They arrive with the year's worst market stress. Until they are in the record and adjusted for each house's lean, the honest reading is this: the record's narrow Milei edge is the last thing it saw, not where the race is now.",
          "Las encuestas de balotaje publicadas en noviembre, aún fuera del registro, ponen mayoritariamente a Kicillof por delante, algunas por diez puntos. Llegan con la peor tensión de mercado del año. Hasta que estén en el registro y se descuente la inclinación de cada consultora, la lectura honesta es esta: la estrecha ventaja de Milei es lo último que vio el registro, no dónde está hoy la carrera."),
      ] },
  ];

  function chapterStats(ch) {
    const a = ts(ch.from), b = ts(ch.to);
    const ps = D.tp.filter((p) => p.t >= a && p.t <= b);
    const fr = D.main.filter((p) => p.t && p.t >= a && p.t <= b);
    return {
      n: ps.length, houses: new Set(ps.map((p) => p.house)).size,
      start: at(clampT(a)).v, end: at(clampT(b)).v, lo: at(clampT(b)).lo, hi: at(clampT(b)).hi,
      frN: fr.length, frLeads: fr.filter((p) => p.leader === "Javier Milei").length,
      events: D.events.filter((e) => e.chapter === ch.key),
    };
  }

  /* ── Paint ──────────────────────────────────────────────────────── */

  function paint() {
    const c = D.meta.counts;
    $("#am-lede").innerHTML = T(
      `Asked to choose between Javier Milei and Axel Kicillof in a runoff, Argentines in March gave the President a clear edge. By midwinter that edge had shrunk to about a point, and it has stayed there since: a lead the polls can only just tell from a tie. Milei still leads almost every first-round poll; whether he could win without a runoff depends mostly on whether Peronism splits. And the polls published since the record closed point the other way: by November most of them had Kicillof ahead. The record: <b>${c.runoff.polls}</b> runoff polls and <b>${c.first.polls}</b> first-round polls from <b>${c.houses}</b> houses, as compiled by encuestas-argentinas.com, read in the order they were taken and set against the news.`,
      `Ante la opción entre Javier Milei y Axel Kicillof en un balotaje, los argentinos daban en marzo una ventaja clara al Presidente. A mitad del invierno esa ventaja se había reducido a un punto, y ahí se ha quedado: una ventaja que las encuestas apenas distinguen de un empate. Milei sigue liderando casi todas las encuestas de primera vuelta; que pudiera ganar sin balotaje depende sobre todo de que el peronismo se divida. Y las encuestas publicadas desde que se cerró el registro apuntan al revés: en noviembre la mayoría daba a Kicillof por delante. El registro: <b>${c.runoff.polls}</b> encuestas de balotaje y <b>${c.first.polls}</b> de primera vuelta de <b>${c.houses}</b> consultoras, según la recopilación de encuestas-argentinas.com, leídas en el orden en que se hicieron y contrastadas con las noticias.`);

    $("#am-key").innerHTML = `<li>${swM()}<b>Javier Milei</b> · ${T("President, La Libertad Avanza", "Presidente, La Libertad Avanza")}</li>
      <li>${swK()}<b>Axel Kicillof</b> · ${T("Governor of Buenos Aires, Peronism", "Gobernador de Buenos Aires, peronismo")}</li>`;

    $("#am-stage-h").textContent = T("A runoff that went from Milei's to a near tie, and stayed there", "Un balotaje que pasó de ser de Milei a un casi empate, y ahí se quedó");
    $("#am-stage-scope").textContent = T(
      "Milei's share of a two-way runoff vote · each dot a poll, the line the trend, its band 80% · above 50 Milei wins · numbered pins: the news",
      "Proporción de Milei en un voto a dos de balotaje · cada punto una encuesta, la línea la tendencia, su banda al 80 % · por encima de 50 gana Milei · chinchetas numeradas: las noticias");

    $("#am-months").innerHTML = CHAPTERS.map((ch, i) => {
      const s = chapterStats(ch);
      return `
        <article class="am-month${i === chapterOn ? " is-on" : ""}" data-ch="${i}">
          <p class="am-when">${esc(ch.when())} · ${SPL.num(s.n, 0)} ${s.n === 1 ? T("runoff poll", "encuesta de balotaje") : T("runoff polls", "encuestas de balotaje")}</p>
          <h3>${esc(ch.head(s))}</h3>
          ${ch.body(s).map((p) => `<p>${p}</p>`).join("")}
          ${s.n ? monthFacts(s) : ""}
          ${s.events.length ? `<ol class="am-events">${s.events.map(eventCard).join("")}</ol>` : ""}
        </article>`;
    }).join("");

    paintClose();
    paintMethod();
    paintTables();
    paintFoot();
    drawCharts();
    watchChapters();
    wireEvents();
  }

  function monthFacts(s) {
    return `<ul class="am-facts">
      <li><i>${swM()}Milei</i><b>${pct(s.end)}</b><small>${T("trend, end of window", "tendencia, al cierre")} · ${pts(s.end - s.start)}</small></li>
      <li><i>${swK()}Kicillof</i><b>${pct(100 - s.end)}</b><small>${T("its band", "su banda")} ${SPL.num(100 - s.hi, 1)}–${SPL.num(100 - s.lo, 1)}</small></li>
    </ul>`;
  }

  function eventCard(e) {
    const v = e.verdict ? `<span class="am-verdict" data-v="${esc(e.verdict)}">${esc(verdictLabel(e.verdict))}</span>` : "";
    return `
      <li class="am-event"${e.n ? ` data-ev="${e.n}"` : ""}>
        ${e.n ? `<span class="am-pin" aria-hidden="true">${e.n}</span>` : `<span class="am-pin" aria-hidden="true" style="background:var(--edge-2)"></span>`}
        <div>
          <span class="am-event-when">${esc(e.end ? `${day(e.date)} – ${dayY(e.end)}` : dayY(e.date))}</span>
          <h4>${esc(L(e.title))}</h4>
          ${e.note ? `<p>${esc(L(e.note))}</p>` : ""}
          ${e.reading ? `<p>${esc(L(e.reading))}</p>` : ""}
          ${v}
          ${(e.sources || []).length ? `<p class="am-src">${e.sources.map((s) =>
            `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`).join(" · ")}</p>` : ""}
        </div>
      </li>`;
  }

  function verdictLabel(v) {
    return {
      fits: T("The polls bear it out", "Las encuestas lo reflejan"),
      none: T("No trace in the polls", "Sin rastro en las encuestas"),
      against: T("The polls say otherwise", "Las encuestas dicen otra cosa"),
      gap: T("Too few polls to tell", "Muy pocas encuestas para saberlo"),
    }[v] || v;
  }

  /* ── Close reading ──────────────────────────────────────────────── */

  function paintClose() {
    const c = D.meta.counts, f = c.first, R = D.meta.rule;
    $("#am-close-h").textContent = T("The first round, the candidates, and how far to trust the line", "La primera vuelta, los candidatos y cuánto fiarse de la línea");
    $("#am-close-p").textContent = T(
      "A runoff only happens if nobody wins the first round outright, and only between the two candidates the parties choose. Five checks follow: whether Milei clears the bar for an outright win, what changes when the opposition runs someone else, how far each house leans, what the same house found as the months went by, and who else is on the ballot.",
      "Solo hay balotaje si nadie gana la primera vuelta, y solo entre los dos candidatos que elijan los partidos. Siguen cinco comprobaciones: si Milei supera el listón para ganar sin balotaje, qué cambia cuando la oposición presenta a otro candidato, cuánto se inclina cada consultora, qué encontró la misma consultora con el paso de los meses y quién más está en la papeleta.");

    // Outright?
    const one = D.main.filter((p) => !p.split), split = D.main.filter((p) => p.split);
    const outOne = one.filter((p) => p.outright).length, outSplit = split.filter((p) => p.outright).length;
    $("#outright-h").textContent = T(
      `Milei leads ${f.mileiLeads} of ${f.polls} first-round polls, but clears the bar for an outright win in ${f.outright}`,
      `Milei lidera ${f.mileiLeads} de ${f.polls} encuestas de primera vuelta, pero supera el listón para ganar sin balotaje en ${f.outright}`);
    $("#outright-scope").textContent = T(
      `Each first-round poll: Milei's share of the decided against his lead over the runner-up · shaded: an outright win (more than ${R.outright}%, or ${R.withLead}% with a lead of more than ${R.lead} points)`,
      `Cada encuesta de primera vuelta: proporción de Milei entre los que se definen frente a su ventaja sobre el segundo · sombreado: victoria sin balotaje (más del ${R.outright} %, o el ${R.withLead} % con más de ${R.lead} puntos de ventaja)`);
    $("#outright-text").innerHTML = `
      <p>${T(`Argentina's constitution gives the presidency outright to a candidate with more than <b>${R.outright}%</b> of valid votes, or with at least <b>${R.withLead}%</b> and a lead of more than <b>${R.lead}</b> points. Blank votes do not count towards either figure. A poll's share of the decided is the nearest thing to that count.`,
        `La Constitución argentina da la presidencia sin balotaje al candidato que supere el <b>${R.outright} %</b> de los votos válidos, o que obtenga al menos el <b>${R.withLead} %</b> y una ventaja de más de <b>${R.lead}</b> puntos. El voto en blanco no cuenta para ninguna de las dos cifras. La proporción de los que se definen de una encuesta es lo más parecido a ese recuento.`)}</p>
      <p>${T(`Where Kicillof is the only Peronist on the list, Milei clears it in <b>${outOne}</b> of <b>${one.length}</b> polls. Where the list also carries Massa, Cristina Kirchner or Grabois, in <b>${outSplit}</b> of <b>${split.length}</b>: a divided opposition is most of the way to a first-round win. The median lead is <b>${SPL.num(f.leadMedian, 0)}</b> points, short of ten.`,
        `Donde Kicillof es el único peronista de la lista, Milei lo supera en <b>${outOne}</b> de <b>${one.length}</b> encuestas. Donde la lista incluye además a Massa, Cristina Kirchner o Grabois, en <b>${outSplit}</b> de <b>${split.length}</b>: una oposición dividida es buena parte de una victoria en primera vuelta. La ventaja mediana es de <b>${SPL.num(f.leadMedian, 0)}</b> puntos, menos de diez.`)}</p>
      <p>${T(`The first-round polls in the record stop in ${mon(f.lastDate)}, before the runoff settled into its near tie.`,
        `Las encuestas de primera vuelta del registro se detienen en ${mon(f.lastDate)}, antes de que el balotaje se asentara en su casi empate.`)}</p>`;

    // Who the opposition runs.
    const cp = D.pairs.find((x) => x.type === "candidate" && x.date);
    const macri = D.pairs.filter((x) => x.type === "added" && x.added.includes("Mauricio Macri"));
    const dk = cp ? D.byId.get(cp.kicillof) : null, dm = cp ? D.byId.get(cp.massa) : null;
    const macriLoss = macri.map((x) => D.byId.get(x.main).milei - D.byId.get(x.alt).milei);
    $("#who-h").textContent = T("Kicillof is the opposition's strongest name, and Macri would cost Milei most", "Kicillof es el nombre más fuerte de la oposición, y Macri sería el que más le costaría a Milei");
    $("#who-scope").textContent = T("The same house asking the same people about different candidates · share of the decided", "La misma consultora preguntando a las mismas personas por candidatos distintos · proporción de los que se definen");
    $("#who-text").innerHTML = `
      ${dk && dm ? `<p>${T(`In QSocial's July poll, with Kicillof as the Peronist candidate the first round is close: Milei <b>${pct(dk.dec["Javier Milei"])}</b>, Kicillof <b>${pct(dk.dec["Axel Kicillof"])}</b>. With Massa instead, Milei leads by <b>${SPL.num(dm.dec["Javier Milei"] - dm.dec["Sergio Massa"], 0)}</b> points, and the Left's Myriam Bregman rises from <b>${pct(dk.dec["Myriam Bregman"])}</b> to <b>${pct(dm.dec["Myriam Bregman"])}</b>: Massa loses Peronists to the Left.`,
        `En la encuesta de julio de QSocial, con Kicillof como candidato peronista la primera vuelta es reñida: Milei <b>${pct(dk.dec["Javier Milei"])}</b>, Kicillof <b>${pct(dk.dec["Axel Kicillof"])}</b>. Con Massa en su lugar, Milei saca <b>${SPL.num(dm.dec["Javier Milei"] - dm.dec["Sergio Massa"], 0)}</b> puntos de ventaja, y Myriam Bregman, de la izquierda, sube del <b>${pct(dk.dec["Myriam Bregman"])}</b> al <b>${pct(dm.dec["Myriam Bregman"])}</b>: Massa pierde peronistas hacia la izquierda.`)}</p>` : ""}
      ${macri.length ? `<p>${T(`Two houses tested a ballot with Mauricio Macri on it. Milei lost <b>${SPL.num(Math.min(...macriLoss), 1)}</b> and <b>${SPL.num(Math.max(...macriLoss), 1)}</b> points of the decided; Kicillof barely moved. PRO's founder takes his votes from Milei, not from Peronism, which is what the August pact between their parties was for.`,
        `Dos consultoras probaron una papeleta con Mauricio Macri. Milei perdió <b>${SPL.num(Math.min(...macriLoss), 1)}</b> y <b>${SPL.num(Math.max(...macriLoss), 1)}</b> puntos de los que se definen; Kicillof apenas se movió. El fundador del PRO le quita votos a Milei, no al peronismo, y para eso estaba el pacto de agosto entre sus partidos.`)}</p>` : ""}
      <p>${T("Each of these is one house, once. They are tests, not trends.", "Cada una de estas es una consultora, una vez. Son pruebas, no tendencias.")}</p>`;

    // Lean.
    const ln = D.leans, hs = Object.keys(ln).sort((a, b) => ln[a] - ln[b]);
    $("#lean-h").textContent = T(
      `On the runoff, the houses lean less than on anything else: ${SPL.num(c.runoff.leanSpread, 0)} points end to end`,
      `En el balotaje, las consultoras se inclinan menos que en ninguna otra cosa: ${SPL.num(c.runoff.leanSpread, 0)} puntos de un extremo a otro`);
    $("#lean-scope").textContent = T("Each house's estimated lean on Milei's two-way share, against the trend · points", "Inclinación estimada de cada consultora sobre la proporción de Milei en el voto a dos, frente a la tendencia · puntos");
    $("#lean-text").innerHTML = `
      <p>${T(`${esc(house(hs[hs.length - 1]))} leans furthest towards Milei, <b>${SPL.signed(ln[hs[hs.length - 1]], 1)}</b>; ${esc(house(hs[0]))} furthest towards Kicillof, <b>${SPL.signed(ln[hs[0]], 1)}</b>. On the national vote the same spread was twenty points of margin. A two-name question leaves a house less room to differ than a ballot of seven blocs.`,
        `${esc(house(hs[hs.length - 1]))} es la que más se inclina hacia Milei, <b>${SPL.signed(ln[hs[hs.length - 1]], 1)}</b>; ${esc(house(hs[0]))} la que más hacia Kicillof, <b>${SPL.signed(ln[hs[0]], 1)}</b>. En el voto nacional esa misma dispersión era de veinte puntos de margen. Una pregunta con dos nombres deja a una consultora menos margen para discrepar que una papeleta de siete bloques.`)}</p>
      <p>${T("A lean is relative to the average house, not to the truth.", "Una inclinación es relativa a la consultora media, no a la verdad.")}</p>`;

    // The same house, asked again.
    const wh = D.withinHouse;
    const fell = wh.filter((r) => r.dShare < -0.5), rose = wh.filter((r) => r.dShare > 0.5);
    $("#again-h").textContent = T("Houses that started far apart met in the middle", "Las consultoras que empezaron lejos se encontraron en el medio");
    $("#again-scope").textContent = T(`The ${wh.length} houses with three or more runoff polls · Milei's two-way share, each house against itself`, `Las ${wh.length} consultoras con tres o más encuestas de balotaje · proporción de Milei en el voto a dos, cada una frente a sí misma`);
    $("#again-text").innerHTML = `
      <p>${T(`<b>${fell.length}</b> houses found Milei lower at their last poll than at their first, <b>${rose.length}</b> found him higher. The ones that fell had started high; the ones that rose had started low. A house compared with itself carries no lean, so this is the cleanest evidence there is that the race converged on a near tie rather than tipping one way.`,
        `<b>${fell.length}</b> consultoras encontraron a Milei más bajo en su última encuesta que en la primera, <b>${rose.length}</b> más alto. Las que bajaron habían empezado altas; las que subieron, bajas. Una consultora comparada consigo misma no arrastra inclinación, así que esta es la prueba más limpia de que la carrera convergió hacia un casi empate en lugar de inclinarse hacia un lado.`)}</p>`;

    // The field.
    const third = D.main.filter((p) => { const r = Object.entries(p.dec).filter(([k]) => !["Otro", "Izquierda"].includes(k)).sort((a, b) => b[1] - a[1]); return r[2] && r[2][0] === "Myriam Bregman"; }).length;
    const breg = D.main.map((p) => p.dec["Myriam Bregman"]).filter((x) => x != null);
    $("#field-h").textContent = T(`Behind the two, the Left's Myriam Bregman is third in ${third} of ${D.main.length} polls`, `Detrás de los dos, Myriam Bregman, de la izquierda, es tercera en ${third} de ${D.main.length} encuestas`);
    $("#field-scope").textContent = T("Every candidate named in a first-round poll, share of the decided · each dot a poll", "Cada candidato nombrado en una encuesta de primera vuelta, proporción de los que se definen · cada punto una encuesta");
    $("#field-text").innerHTML = `
      <p>${T(`Bregman's median is <b>${pct(median(breg), 0)}</b> of the decided. Nobody else outside the two big names holds a place: Villarruel, Schiaretti and Macri appear in some lists and not others, and RDT's unnamed «new space» polls about 12% wherever it is offered.`,
        `La mediana de Bregman es del <b>${pct(median(breg), 0)}</b> de los que se definen. Nadie más fuera de los dos grandes nombres tiene un lugar fijo: Villarruel, Schiaretti y Macri aparecen en unas listas y no en otras, y el «espacio nuevo» sin nombre de RDT ronda el 12 % allí donde se ofrece.`)}</p>
      <p>${T("Which names a house lists is its own choice, and it changes the answer: that is why the outright-win test above separates single-Peronist lists from split ones.",
        "Qué nombres incluye una consultora es decisión suya, y cambia la respuesta: por eso la prueba de victoria sin balotaje de arriba separa las listas con un solo peronista de las divididas.")}</p>`;
  }

  /* ── Method, tables, sources ────────────────────────────────────── */

  function paintMethod() {
    const m = D.meta.method;
    const items = [
      [T("The source", "La fuente"), T(
        `Every poll comes from the national survey table of <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a>, scraped into a local database (data as of ${dayY(D.meta.datosAl)}). The carrera the source calls «Presidencial 2027» holds four polls from one house; the race is read through the runoff and first-round carreras instead, and those four polls are the candidate test above.`,
        `Cada encuesta sale de la tabla nacional de <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a>, volcada a una base de datos local (datos al ${dayY(D.meta.datosAl)}). La carrera que la fuente llama «Presidencial 2027» tiene cuatro encuestas de una sola consultora; la carrera se lee a través de las de balotaje y primera vuelta, y esas cuatro encuestas son la prueba de candidatos de arriba.`)],
      [T("Two-way share", "Proporción en el voto a dos"), T(
        "Milei's figure over Milei plus Kicillof. A runoff counts only the votes for the two candidates, so this is what decides it. Blank, don't know and «none» drop out, which is also why houses that differ on them agree here.",
        "La cifra de Milei sobre Milei más Kicillof. Un balotaje solo cuenta los votos a los dos candidatos, así que esto es lo que lo decide. En blanco, no sabe y «ninguno» quedan fuera, y por eso las consultoras que difieren en ellos coinciden aquí.")],
      [T("The trend and its band", "La tendencia y su banda"), T(
        `A Gaussian kernel average over time (σ = ${m.bandwidthDays} days), each poll weighted by its sample (capped at ${SPL.num(m.nCap, 0)}; month-only polls count half), each house's lean removed and shrunk toward zero by ${SPL.num(m.shrink, 0)} pseudo-polls. The band is the middle 80% of ${SPL.num(m.bootstrap, 0)} fits to resamples of the polls.`,
        `Una media con núcleo gaussiano en el tiempo (σ = ${m.bandwidthDays} días), cada encuesta ponderada por su muestra (con tope de ${SPL.num(m.nCap, 0)}; las fechadas solo por mes pesan la mitad), descontada la inclinación de cada consultora y encogida hacia cero con ${SPL.num(m.shrink, 0)} pseudoencuestas. La banda es el 80 % central de ${SPL.num(m.bootstrap, 0)} ajustes sobre remuestreos de las encuestas.`)],
      [T("The first round", "La primera vuelta"), T(
        "Every named candidate (and «other» or «left» where a house offers them) as a share of the decided, the way the constitution counts valid affirmative votes. A list «splits Peronism» when it names more than one of Kicillof, Massa, Cristina Kirchner, Grabois, Máximo Kirchner, Uñac or Moreno.",
        "Cada candidato nombrado (y «otro» o «izquierda» donde la consultora los ofrece) como proporción de los que se definen, como cuenta la Constitución los votos afirmativos válidos. Una lista «divide al peronismo» cuando nombra a más de uno entre Kicillof, Massa, Cristina Kirchner, Grabois, Máximo Kirchner, Uñac o Moreno.")],
      [T("The news", "Las noticias"), T(
        "Chosen for being big enough to plausibly move a presidential race, each with its source, then read against the polls around it. A pin is a date, not a cause.",
        "Elegidas por ser lo bastante grandes como para mover una carrera presidencial, cada una con su fuente, y contrastadas con las encuestas de alrededor. Una chincheta es una fecha, no una causa.")],
    ];
    $("#method-body").innerHTML = items.map(([h, p]) => `<div><h4>${h}</h4><p>${p}</p></div>`).join("");
  }

  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  function paintTables() {
    const v = (x) => (x == null ? `<span class="miss">–</span>` : SPL.num(x, 1));
    const src = (p) => p.source.url ? `<a href="${esc(p.source.url)}" target="_blank" rel="noopener noreferrer">${esc(p.source.outlet || p.source.type)}</a>` : "–";
    const ro = D.runoff.slice().sort((a, b) => (a.t || Infinity) - (b.t || Infinity));
    const runoff = `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: every runoff poll", "Los números: cada encuesta de balotaje")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr><th>${T("House", "Consultora")}</th><th class="l">${T("Fieldwork", "Campo")}</th><th>n</th><th>Milei</th><th>Kicillof</th><th>${T("Undecided", "Indecisos")}</th><th>${T("Two-way, Milei", "Voto a dos, Milei")}</th><th class="l">${T("Source", "Fuente")}</th></tr></thead>
          <tbody>${ro.map((p) => `<tr><td>${esc(house(p.house))}${p.inTrend ? "" : ` <span class="miss">(${T("not in trend", "fuera de la tendencia")})</span>`}</td><td class="l">${esc(fieldTxt(p))}</td>
            <td>${p.n ? SPL.num(p.n, 0) : `<span class="miss">–</span>`}</td><td>${v(p.milei)}</td><td>${v(p.kicillof)}</td><td>${v(p.und + p.unpublished)}</td><td><b>${SPL.num(p.share, 1)}</b></td><td class="l">${src(p)}</td></tr>`).join("")}</tbody>
        </table></div>
      </details>`;
    const fr = D.first.slice().sort((a, b) => (a.t || Infinity) - (b.t || Infinity));
    const kind = (p) => (p.kind === "alt" ? T("alternative", "alternativo") : p.kind === "p27" ? T("candidate test", "prueba de candidatos") : "");
    const first = `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: every first-round poll", "Los números: cada encuesta de primera vuelta")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr><th>${T("House", "Consultora")}</th><th class="l">${T("Fieldwork", "Campo")}</th><th class="l">${T("Scenario", "Escenario")}</th><th>Milei</th><th class="l">${T("Runner-up", "Segundo")}</th><th>${T("Lead", "Ventaja")}</th><th>${T("Outright", "Sin balotaje")}</th><th class="l">${T("Peronists listed", "Peronistas en la lista")}</th><th class="l">${T("Source", "Fuente")}</th></tr></thead>
          <tbody>${fr.map((p) => `<tr><td>${esc(house(p.house))}</td><td class="l">${esc(fieldTxt(p))}</td><td class="l">${esc(kind(p))}</td>
            <td><b>${SPL.num(p.milei, 1)}</b></td><td class="l">${esc(cand(p.runnerUp))} ${SPL.num(p.dec[p.runnerUp] || 0, 1)}</td><td>${SPL.signed(p.lead, 1)}</td>
            <td>${p.outright ? T("yes", "sí") : `<span class="miss">${T("no", "no")}</span>`}</td><td class="l">${esc(p.peronists.map(cand).join(", "))}</td><td class="l">${src(p)}</td></tr>`).join("")}</tbody>
        </table></div>
      </details>`;
    const months = ["2026-03-15", "2026-04-15", "2026-05-15", "2026-06-15", "2026-07-15", "2026-08-15", "2026-09-15", "2026-10-15"];
    const trend = `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: the runoff trend, mid-month", "Los números: la tendencia del balotaje, a mitad de mes")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr><th>${T("Date", "Fecha")}</th><th>Milei (80%)</th><th>Kicillof</th></tr></thead>
          <tbody>${months.map((m) => { const x = at(clampT(ts(m))); return `<tr><td>${esc(dayY(m))}</td><td>${SPL.num(x.v, 1)} <span class="miss">(${SPL.num(x.lo, 1)}–${SPL.num(x.hi, 1)})</span></td><td>${SPL.num(100 - x.v, 1)}</td></tr>`; }).join("")}</tbody>
        </table></div>
      </details>`;
    const events = D.events.length ? `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: the news", "Los números: las noticias")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr><th>#</th><th class="l">${T("Date", "Fecha")}</th><th class="l">${T("Event", "Acontecimiento")}</th><th class="l">${T("Against the polls", "Frente a las encuestas")}</th><th class="l">${T("Source", "Fuente")}</th></tr></thead>
          <tbody>${D.events.map((e) => `<tr><td>${e.n || "–"}</td><td class="l">${esc(e.end ? `${day(e.date)} – ${dayY(e.end)}` : dayY(e.date))}</td><td class="l">${esc(L(e.title))}</td>
            <td class="l">${e.verdict ? esc(verdictLabel(e.verdict)) : "–"}</td>
            <td class="l">${(e.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`).join(" · ")}</td></tr>`).join("")}</tbody>
        </table></div>
      </details>` : "";
    $("#am-tables").innerHTML = runoff + first + trend + events;
  }

  function paintFoot() {
    $("#am-foot").innerHTML = `
      <p>${T(`Polls: the pollsters named in each row, as aggregated by <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a> (@_EncuestAR_), cited and reproduced with attribution as its licence allows. The trend, the leans and every reading of them are this page's own.`,
        `Encuestas: las consultoras que figuran en cada fila, según la agregación de <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a> (@_EncuestAR_), citada y reproducida con atribución como permite su licencia. La tendencia, las inclinaciones y toda lectura de ellas son de esta página.`)}</p>
      <p>${T(`Data as of ${dayY(D.meta.datosAl)}.`, `Datos al ${dayY(D.meta.datosAl)}.`)}</p>`;
  }

  /* ── Charts ─────────────────────────────────────────────────────── */

  const lin = (d0, d1, r0, r1) => { const f = (x) => r0 + ((x - d0) / (d1 - d0)) * (r1 - r0); f.inv = (y) => d0 + ((y - r0) / (r1 - r0)) * (d1 - d0); return f; };
  const width = (el) => Math.max(260, Math.round(el.getBoundingClientRect().width));
  const f1 = (x) => (Math.round(x * 10) / 10).toString();

  function drawCharts() {
    drawStrip();
    drawStage();
    drawOutright();
    drawWho();
    drawLean();
    drawAgain();
    drawField();
  }

  function monthTicks(x, y0, y1, short, from, to) {
    const out = [];
    const a = new Date(from || DOMAIN[0]), b = ts(to || DOMAIN[1]);
    for (let i = 0; i < 14; i++) {
      const dt = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1 + i, 1));
      const t = dt.getTime() + 12 * 3600e3;
      if (t > b) break;
      out.push(`<line x1="${f1(x(t))}" x2="${f1(x(t))}" y1="${y0}" y2="${y1}"/>`);
      const mid = Math.min(t + 15 * DAY, b - 5 * DAY);
      out.push(`<text x="${f1(x(mid))}" y="${y1 + 14}" text-anchor="middle">${esc(SPL.date(isoOf(t), { month: short ? "narrow" : "short" }))}</text>`);
    }
    return `<g class="ax">${out.join("")}</g>`;
  }

  function drawStrip() {
    const host = $("#am-strip");
    const W = width(host) - 36, H = 64;
    const x = lin(ts(DOMAIN[0]), ts(DOMAIN[1]), 84, W - 6);
    const row = (ps, y, c) => ps.filter((p) => p.t).map((p) => `<line x1="${f1(x(p.t))}" x2="${f1(x(p.t))}" y1="${y - 6}" y2="${y + 6}" stroke="${c}" stroke-width="1.5" stroke-linecap="round" opacity="${p.approx ? 0.35 : 0.85}"/>`).join("");
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      ${monthTicks(x, 4, 46, W < 620)}
      <text class="lbl" x="0" y="17">${esc(T("Runoff", "Balotaje"))}</text>
      <text class="lbl" x="0" y="37">${esc(T("First round", "Primera vuelta"))}</text>
      ${row(D.tp, 14, "var(--ink)")}${row(D.first.filter((p) => !p.incomplete), 34, "var(--ink-2)")}
      ${D.pins.map((e) => `<circle cx="${f1(x(e.t))}" cy="46" r="2" fill="var(--ink-2)"/>`).join("")}
    </svg>`;
  }

  let stage = null;
  function drawStage() {
    const host = $("#am-chart");
    const W = width(host);
    const narrow = W < 560;
    const H = Math.max(220, Math.round(Math.min(narrow ? W * 0.72 : W * 0.58, narrow ? (innerHeight || 800) * 0.36 : 500)));
    const m = { l: 30, r: narrow ? 64 : 92, t: 26, b: 22 };
    const x = lin(ts(DOMAIN[0]), ts(DOMAIN[1]), m.l, W - m.r);
    const y = lin(YDOM[0], YDOM[1], H - m.b, m.t);
    stage = { x, y, W, H, m };
    const grid = [45, 55, 60].map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 6}" y="${f1(y(v) + 3.5)}" text-anchor="end">${v}</text>`).join("");
    const half = `<rect x="${m.l}" y="${f1(y(50))}" width="${W - m.r - m.l}" height="${f1(y(YDOM[0]) - y(50))}" fill="${KIC}" opacity="0.05"/>
      <rect x="${m.l}" y="${f1(y(YDOM[1]))}" width="${W - m.r - m.l}" height="${f1(y(50) - y(YDOM[1]))}" fill="${MILEI}" opacity="0.04"/>
      <line class="even" x1="${m.l}" x2="${W - m.r}" y1="${f1(y(50))}" y2="${f1(y(50))}"/>
      <text x="${m.l - 6}" y="${f1(y(50) + 3.5)}" text-anchor="end" class="lbl" style="font-weight:700;fill:var(--ink-2)">50</text>
      <text class="gap-side" x="${m.l + 6}" y="${f1(y(YDOM[1]) + 12)}">${esc(T("Milei wins", "Gana Milei"))}</text>
      <text class="gap-side" x="${m.l + 6}" y="${f1(y(YDOM[0]) - 6)}">${esc(T("Kicillof wins", "Gana Kicillof"))}</text>`;
    const tr = D.trend;
    const band = `<polygon class="band" fill="${MILEI}" points="${tr.map((p) => `${f1(x(p.t))},${f1(y(p.hi))}`).join(" ")} ${tr.slice().reverse().map((p) => `${f1(x(p.t))},${f1(y(p.lo))}`).join(" ")}"/>`;
    const line = `<polyline class="line" stroke="${MILEI}" points="${tr.map((p) => `${f1(x(p.t))},${f1(y(p.v))}`).join(" ")}"/>`;
    const spans = D.tp.map((p) => p.approx ? "" : `<line class="span" data-id="${p.id}" x1="${f1(x(p.t0))}" x2="${f1(x(p.t1))}" y1="${f1(y(p.share))}" y2="${f1(y(p.share))}" stroke="${p.share >= 50 ? MILEI : KIC}"/>`).join("");
    const dots = D.tp.map((p) => { const c = p.share >= 50 ? MILEI : KIC; return `<circle class="dot" data-id="${p.id}" cx="${f1(x(p.t))}" cy="${f1(y(p.share))}" r="4.2" fill="${p.approx ? "var(--card)" : c}" stroke="${p.approx ? c : "var(--card)"}" stroke-width="1.8"/>`; }).join("");
    const hits = D.tp.map((p) => `<circle class="hit" data-id="${p.id}" cx="${f1(x(p.t))}" cy="${f1(y(p.share))}" r="10"/>`).join("");
    const last = tr[tr.length - 1];
    const end = `<g transform="translate(${f1(x(last.t) + 8)},${f1(y(last.v))})"><text class="lbl-strong" y="-1">Milei</text><text class="lbl" y="11">${esc(pct(last.v))}</text></g>`;
    const evs = D.pins.map((e) => `<g class="ev" data-ev="${e.n}" tabindex="0" role="button" aria-label="${esc(L(e.title))}">
        <line class="ev-line" x1="${f1(x(e.t))}" x2="${f1(x(e.t))}" y1="${m.t - 4}" y2="${H - m.b}"/>
        <g class="ev-pin" transform="translate(${f1(x(e.t))},${m.t - 13})"><circle r="8.5"/><text>${e.n}</text></g>
        <line class="hit-line" x1="${f1(x(e.t))}" x2="${f1(x(e.t))}" y1="${m.t - 20}" y2="${H - m.b}"/></g>`).join("");
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H + 18}" width="${W}" height="${H + 18}" role="img"
        aria-label="${esc(T("Milei's two-way share in a runoff against Kicillof, March to October 2026", "Proporción de Milei en un balotaje contra Kicillof, de marzo a octubre de 2026"))}">
      <rect class="win" id="am-win" x="${m.l}" y="${m.t - 4}" width="0" height="${H - m.b - m.t + 4}"/>
      ${half}<g class="ax">${grid}</g>${monthTicks(x, H - m.b, H - m.b, narrow)}
      ${band}${line}${spans}${dots}${end}${evs}
      <line class="cross" id="am-cross" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}"/>
      <rect id="am-hover" x="${f1(x(t0()))}" y="${m.t}" width="${f1(x(t1()) - x(t0()))}" height="${H - m.b - m.t}" fill="transparent"/>
      ${hits}
    </svg>`;
    wireStage();
    setChapter(chapterOn, true);
  }

  function setChapter(i, instant) {
    chapterOn = i;
    $$(".am-month").forEach((el) => el.classList.toggle("is-on", Number(el.dataset.ch) === i));
    if (!stage) return;
    const ch = CHAPTERS[i];
    const a = Math.max(ts(ch.from), ts(DOMAIN[0])), b = Math.min(ts(ch.to) + DAY, ts(DOMAIN[1]));
    const win = $("#am-win");
    if (win) {
      if (instant) win.style.transition = "none";
      win.setAttribute("x", f1(stage.x(a)));
      win.setAttribute("width", f1(Math.max(0, stage.x(b) - stage.x(a))));
      if (instant) requestAnimationFrame(() => { win.style.transition = ""; });
    }
    $$("#am-chart .dot, #am-chart .span").forEach((el) => {
      const p = D.byId.get(Number(el.dataset.id));
      el.classList.toggle("is-out", !(p.t >= ts(ch.from) && p.t <= ts(ch.to) + DAY));
    });
    $$("#am-chart .ev").forEach((el) => {
      const e = D.pins[Number(el.dataset.ev) - 1];
      el.classList.toggle("is-in", e.chapter === ch.key);
    });
    readout(clampT(b));
  }

  function readout(t) {
    const x = at(t);
    $("#am-readout").innerHTML = `<div><i>${swM()}Milei</i><b>${pct(x.v)}</b><small>${esc(day(isoOf(t)))}</small></div>
      <div><i>${swK()}Kicillof</i><b>${pct(100 - x.v)}</b><small>${SPL.num(100 - x.hi, 1)}–${SPL.num(100 - x.lo, 1)}</small></div>`;
  }

  function watchChapters() {
    if (!("IntersectionObserver" in window)) return;
    if (watchChapters.io) watchChapters.io.disconnect();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setChapter(Number(en.target.dataset.ch)); });
    }, { rootMargin: matchMedia("(max-width: 980px)").matches ? "-52% 0px -38% 0px" : "-45% 0px -45% 0px" });
    $$(".am-month").forEach((el) => io.observe(el));
    watchChapters.io = io;
  }

  /* ── Hover and the tooltip ──────────────────────────────────────── */

  const tip = $("#am-tip");
  function showTip(html, ev) { tip.innerHTML = html; tip.classList.add("is-on"); placeTip(ev); }
  function placeTip(ev) {
    const r = tip.getBoundingClientRect();
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14;
    tip.style.left = Math.max(8, x) + "px";
    tip.style.top = Math.max(8, y) + "px";
  }
  function hideTip() { tip.classList.remove("is-on"); }

  function pollTip(p) {
    if (p.dec) {
      const rows = Object.entries(p.dec).sort((a, b) => b[1] - a[1]);
      return `<span class="k">${esc(fieldTxt(p))}${p.n ? ` · n ${SPL.num(p.n, 0)}` : ""}</span><h5>${esc(p.house)}</h5>
        <table>${rows.map(([k, v]) => `<tr><td>${k === "Javier Milei" ? swM() : p.peronists.includes(k) ? swK() : ""}${esc(cand(k))}</td><td>${pct(p.raw[k])} <span style="color:var(--muted);font-weight:500">${SPL.num(v, 1)}</span></td></tr>`).join("")}
        <tr><td>${T("Undecided", "Indecisos")}</td><td>${pct(p.und)}</td></tr></table>
        <p>${T("As published · in grey, share of the decided", "Tal como se publicó · en gris, proporción de los que se definen")} · ${p.outright ? T("an outright win", "victoria sin balotaje") : T("a runoff", "habría balotaje")}${p.split ? T(" · Peronism split", " · peronismo dividido") : ""}</p>`;
    }
    return `<span class="k">${esc(fieldTxt(p))}${p.n ? ` · n ${SPL.num(p.n, 0)}` : ""}</span><h5>${esc(p.house)}</h5>
      <table><tr><td>${swM()}Milei</td><td>${pct(p.milei)}</td></tr><tr><td>${swK()}Kicillof</td><td>${pct(p.kicillof)}</td></tr>
      <tr><td>${T("Undecided / blank", "Indecisos / en blanco")}</td><td>${pct(p.und + p.unpublished)}</td></tr>
      <tr><td><b>${T("Two-way", "Voto a dos")}</b></td><td>${esc(who(p.share))}</td></tr></table>
      <p>${T("published", "publicada")} ${esc(day(p.pub))}${p.source.outlet ? ` · ${esc(p.source.outlet)}` : ""}</p>${p.note ? `<p>${esc(p.note)}</p>` : ""}`;
  }

  function wireStage() {
    const svg = $("#am-chart svg");
    const cross = $("#am-cross");
    $$("#am-chart .hit").forEach((h) => {
      const p = D.byId.get(Number(h.dataset.id));
      h.addEventListener("pointerenter", (e) => { showTip(pollTip(p), e); cross.classList.remove("is-on"); });
      h.addEventListener("pointermove", placeTip);
      h.addEventListener("pointerleave", hideTip);
    });
    $("#am-hover").addEventListener("pointermove", (e) => {
      const r = svg.getBoundingClientRect();
      const t = clampT(stage.x.inv((e.clientX - r.left) * (stage.W / r.width)));
      cross.setAttribute("x1", f1(stage.x(t))); cross.setAttribute("x2", f1(stage.x(t)));
      cross.classList.add("is-on");
      const v = at(t);
      showTip(`<span class="k">${T("Trend", "Tendencia")}</span><h5>${esc(dayY(isoOf(t)))}</h5><table>
        <tr><td>${swM()}Milei</td><td>${pct(v.v)} <span style="color:var(--muted);font-weight:500">${SPL.num(v.lo, 1)}–${SPL.num(v.hi, 1)}</span></td></tr>
        <tr><td>${swK()}Kicillof</td><td>${pct(100 - v.v)}</td></tr></table><p>${T("Two-way share, with its 80% band", "Voto a dos, con su banda al 80 %")}</p>`, e);
    });
    $("#am-hover").addEventListener("pointerleave", () => { cross.classList.remove("is-on"); hideTip(); });
  }

  function wireEvents() {
    const hot = (n, on) => $$(`[data-ev="${n}"]`).forEach((el) => el.classList.toggle("is-hot", on));
    $$("#am-chart .ev").forEach((g) => {
      const n = Number(g.dataset.ev), e = D.pins[n - 1];
      g.addEventListener("pointerenter", (ev) => {
        hot(n, true);
        showTip(`<span class="k">${T("News", "Noticia")} · ${e.n}</span><h5>${esc(L(e.title))}</h5><p>${esc(dayY(e.date))}${e.verdict ? ` · ${esc(verdictLabel(e.verdict))}` : ""}</p>`, ev);
      });
      g.addEventListener("pointermove", placeTip);
      g.addEventListener("pointerleave", () => { hot(n, false); hideTip(); });
      const go = () => {
        const card = $(`.am-event[data-ev="${n}"]`);
        if (card) card.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
      };
      g.addEventListener("click", go);
      g.addEventListener("keydown", (k) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); go(); } });
    });
    $$(".am-event[data-ev]").forEach((c) => {
      const n = Number(c.dataset.ev);
      c.addEventListener("pointerenter", () => hot(n, true));
      c.addEventListener("pointerleave", () => hot(n, false));
    });
  }

  function wireTips(host) {
    $$("[data-tip]", host).forEach((el) => {
      el.addEventListener("pointerenter", (e) => {
        const id = el.dataset.tip;
        showTip(id.startsWith("p") ? pollTip(D.byId.get(Number(id.slice(1)))) : decodeURIComponent(id.slice(1)), e);
      });
      el.addEventListener("pointermove", placeTip);
      el.addEventListener("pointerleave", hideTip);
    });
  }

  /* ── Outright? ──────────────────────────────────────────────────── */

  function drawOutright() {
    const host = $("#outright-fig");
    const W = width(host) - 36, H = Math.round(Math.min(420, Math.max(300, W * 0.62)));
    const R = D.meta.rule;
    const m = { l: 40, r: 16, t: 14, b: 34 };
    const x = lin(28, 56, m.l, W - m.r);
    const y = lin(-16, 24, H - m.b, m.t);
    const gridX = [30, 35, 40, 45, 50, 55].map((v) => `<line x1="${f1(x(v))}" x2="${f1(x(v))}" y1="${m.t}" y2="${H - m.b}"/><text x="${f1(x(v))}" y="${H - m.b + 14}" text-anchor="middle">${v}%</text>`).join("");
    const gridY = [-10, 0, 10, 20].map((v) => `<line class="${v === 0 ? "zero" : ""}" x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 6}" y="${f1(y(v) + 3.5)}" text-anchor="end">${v > 0 ? "+" : ""}${v}</text>`).join("");
    // The outright region: x > 45, or x ≥ 40 and lead ≥ 10.
    // The bar is a lead of MORE than ten points; the dashed edge itself is outside it.
    const reg = `<path d="M${f1(x(R.outright))},${f1(y(-16))} L${f1(x(56))},${f1(y(-16))} L${f1(x(56))},${f1(y(24))} L${f1(x(R.withLead))},${f1(y(24))} L${f1(x(R.withLead))},${f1(y(R.lead))} L${f1(x(R.outright))},${f1(y(R.lead))} Z" fill="${MILEI}" opacity="0.08"/>
      <path d="M${f1(x(R.outright))},${f1(y(-16))} L${f1(x(R.outright))},${f1(y(R.lead))} L${f1(x(R.withLead))},${f1(y(R.lead))} L${f1(x(R.withLead))},${f1(y(24))}" fill="none" stroke="${MILEI}" stroke-width="1.25" stroke-dasharray="4 3"/>
      <text class="lbl" x="${f1(x(R.withLead) + 6)}" y="${f1(y(24) + 12)}" style="font-weight:600;fill:var(--ink-2)">${esc(T("Milei wins outright", "Milei gana sin balotaje"))}</text>
      <text class="lbl" x="${f1(x(R.withLead) - 6)}" y="${f1(y(-16) - 6)}" text-anchor="end">${esc(T("a runoff", "balotaje"))}</text>`;
    // Every first-round poll, the undated one included: a share needs no date.
    const ps = D.main;
    const dots = ps.map((p) => `<g data-tip="p${p.id}">
        <circle cx="${f1(x(p.milei))}" cy="${f1(y(p.lead))}" r="6" fill="${p.split ? "var(--card)" : "var(--ink)"}" stroke="var(--ink)" stroke-width="1.75"/>
        <circle cx="${f1(x(p.milei))}" cy="${f1(y(p.lead))}" r="12" fill="transparent"/></g>`).join("");
    host.innerHTML = `<ul class="am-fig-key"><li><span class="sw sw-dot sw-ink"></span>${T("Kicillof the only Peronist listed", "Kicillof, único peronista de la lista")}</li>
        <li><span class="sw sw-dot" style="--c:var(--card);border:1.75px solid var(--ink);width:10px;height:10px"></span>${T("Peronism split across several names", "peronismo repartido en varios nombres")}</li></ul>
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        ${reg}<g class="ax">${gridX}${gridY}</g>
        <text class="lbl" x="${f1((m.l + W - m.r) / 2)}" y="${H - 4}" text-anchor="middle">${esc(T("Milei's share of the decided", "Proporción de Milei entre los que se definen"))}</text>
        <text class="lbl" x="${m.l}" y="${m.t - 4}">${esc(T("his lead over the runner-up, pts", "su ventaja sobre el segundo, pts"))}</text>
        ${dots}
      </svg>`;
    wireTips(host);
  }

  /* ── Who the opposition runs ────────────────────────────────────── */

  function drawWho() {
    const host = $("#who-fig");
    const W = width(host) - 36;
    const groups = [];
    const cp = D.pairs.find((x) => x.type === "candidate" && x.date);
    if (cp) groups.push({ title: T("QSocial, July: which Peronist?", "QSocial, julio: ¿qué peronista?"), rows: [
      { label: T("with Kicillof", "con Kicillof"), p: D.byId.get(cp.kicillof) },
      { label: T("with Massa", "con Massa"), p: D.byId.get(cp.massa) }] });
    D.pairs.filter((x) => x.type === "added" && x.added.includes("Mauricio Macri")).forEach((x) => groups.push({
      title: T(`${house(x.house)}, May: with Macri?`, `${house(x.house)}, mayo: ¿con Macri?`), rows: [
        { label: T("without Macri", "sin Macri"), p: D.byId.get(x.main) },
        { label: T("with Macri", "con Macri"), p: D.byId.get(x.alt) }] }));
    const labW = Math.min(110, W * 0.26);
    const x = lin(0, 50, labW, W - 30);
    let yy = 6;
    const parts = [];
    groups.forEach((g) => {
      parts.push(`<text class="lbl-strong" x="0" y="${yy + 12}">${esc(g.title)}</text>`);
      yy += 22;
      g.rows.forEach((r) => {
        const p = r.p;
        const peron = p.peronists[0];
        const segs = [["Javier Milei", MILEI], [peron, KIC], ["Myriam Bregman", "var(--neg)"], ["Mauricio Macri", "var(--mid)"]].filter(([k]) => k && p.dec[k] != null);
        parts.push(`<text class="lbl lbl-ink" x="0" y="${yy + 12}">${esc(r.label)}</text>`);
        segs.forEach(([k, c], j) => {
          const by = yy + j * 13;
          parts.push(`<g data-tip="p${p.id}"><rect x="${f1(x(0))}" y="${by + 2}" width="${f1(x(p.dec[k]) - x(0))}" height="10" rx="2" fill="${c}"/>
            <text class="val" x="${f1(x(p.dec[k]) + 5)}" y="${by + 10.5}">${esc(cand(k))} ${SPL.num(p.dec[k], 1)}</text>
            <rect x="0" y="${by}" width="${W}" height="13" fill="transparent"/></g>`);
        });
        yy += segs.length * 13 + 10;
      });
      yy += 10;
    });
    const H = yy + 18;
    const grid = [0, 10, 20, 30, 40, 50].map((v) => `<line x1="${f1(x(v))}" x2="${f1(x(v))}" y1="0" y2="${H - 18}"/><text x="${f1(x(v))}" y="${H - 4}" text-anchor="middle">${v}%</text>`).join("");
    host.innerHTML = `<ul class="am-fig-key"><li>${swM(true)}Milei</li><li>${swK(true)}${T("the Peronist candidate", "el candidato peronista")}</li><li><span class="sw sw-dot sw-neg"></span>Bregman</li><li><span class="sw sw-dot sw-mid"></span>Macri</li></ul>
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="ax">${grid}</g>${parts.join("")}</svg>`;
    wireTips(host);
  }

  /* ── Lean ───────────────────────────────────────────────────────── */

  function drawLean() {
    const host = $("#lean-fig");
    const W = width(host) - 36;
    const ln = D.leans;
    const hs = Object.keys(ln).sort((a, b) => ln[b] - ln[a]);
    const labW = Math.min(150, W * 0.34);
    const x = lin(-6, 6, labW, W - 40);
    const rowH = 22, top = 12, H = top + hs.length * rowH + 24;
    const grid = [-6, -3, 0, 3, 6].map((v) => `<line class="${v === 0 ? "zero" : ""}" x1="${f1(x(v))}" x2="${f1(x(v))}" y1="${top - 6}" y2="${top + hs.length * rowH}"/><text x="${f1(x(v))}" y="${top + hs.length * rowH + 14}" text-anchor="middle">${v > 0 ? "+" : ""}${v}</text>`).join("");
    const rows = hs.map((h, i) => {
      const yy = top + i * rowH + rowH / 2, v = ln[h], n = D.tp.filter((p) => p.house === h).length, c = v > 0 ? MILEI : KIC;
      return `<text class="lbl lbl-ink" x="0" y="${yy + 3.5}">${esc(house(h))} <tspan class="lbl">· ${n}</tspan></text>
        <line x1="${f1(x(0))}" x2="${f1(x(v))}" y1="${yy}" y2="${yy}" stroke="${c}" stroke-width="2" opacity="0.5"/>
        <circle cx="${f1(x(v))}" cy="${yy}" r="${n > 1 ? 5 : 3.5}" fill="${c}" stroke="var(--card)" stroke-width="1.5"/>
        <text class="val" x="${f1(x(v) + (v >= 0 ? 9 : -9))}" y="${yy + 3.5}" text-anchor="${v >= 0 ? "start" : "end"}">${SPL.signed(v, 1)}</text>`;
    }).join("");
    host.innerHTML = `<ul class="am-fig-key"><li>${swM(true)}${T("leans towards Milei", "se inclina hacia Milei")}</li><li>${swK(true)}${T("leans towards Kicillof", "se inclina hacia Kicillof")}</li><li>${T("the figure after each name: polls", "la cifra tras cada nombre: encuestas")}</li></ul>
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="ax">${grid}</g>${rows}</svg>`;
  }

  /* ── The same house, asked again ────────────────────────────────── */

  function drawAgain() {
    const host = $("#again-fig");
    const wh = D.withinHouse;
    host.innerHTML = `<div class="am-multiples is-three">${wh.map((r, i) =>
      `<div class="am-multiple"><h4>${esc(house(r.house))}</h4><p class="am-scope">${r.polls.length} ${T("polls", "encuestas")} · ${pts(r.dShare)}</p><div data-mult="${i}"></div></div>`).join("")}</div>
      <ul class="am-fig-key" style="margin:12px 0 0">
        <li><svg width="22" height="6" aria-hidden="true"><line x1="0" x2="22" y1="3" y2="3" stroke="var(--ink)" stroke-width="2"/></svg>${T("The house, poll to poll", "La consultora, encuesta a encuesta")}</li>
        <li><svg width="22" height="6" aria-hidden="true"><line x1="0" x2="22" y1="3" y2="3" stroke="${MILEI}" stroke-width="1.25" stroke-dasharray="3 3"/></svg>${T("The trend, all houses", "La tendencia, todas las consultoras")}</li>
        <li>${T("above 50: Milei wins", "sobre 50: gana Milei")}</li></ul>`;
    wh.forEach((r, i) => {
      const el = $(`[data-mult="${i}"]`, host);
      const W = width(el), H = 132;
      const m = { l: 24, r: 8, t: 10, b: 20 };
      const x = lin(ts(DOMAIN[0]), ts(DOMAIN[1]), m.l, W - m.r);
      const y = lin(42, 64, H - m.b, m.t);
      const ps = r.polls.map((id) => D.byId.get(id));
      const grid = [45, 50, 55, 60].map((v) => `<line class="${v === 50 ? "zero" : ""}" x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 4}" y="${f1(y(v) + 3.5)}" text-anchor="end">${v}</text>`).join("");
      const ghost = `<polyline points="${D.trend.map((p) => `${f1(x(p.t))},${f1(y(p.v))}`).join(" ")}" fill="none" stroke="${MILEI}" stroke-width="1.25" stroke-dasharray="3 3" opacity="0.6"/>`;
      const path = `<polyline points="${ps.map((p) => `${f1(x(p.t))},${f1(y(p.share))}`).join(" ")}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
      const dots = ps.map((p) => `<g data-tip="p${p.id}"><circle cx="${f1(x(p.t))}" cy="${f1(y(p.share))}" r="3.8" fill="${p.share >= 50 ? MILEI : KIC}" stroke="var(--card)" stroke-width="1.5"/><circle cx="${f1(x(p.t))}" cy="${f1(y(p.share))}" r="10" fill="transparent"/></g>`).join("");
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="ax">${grid}</g>${monthTicks(x, H - m.b, H - m.b, true)}${ghost}${path}${dots}</svg>`;
    });
    wireTips(host);
  }

  /* ── The field ──────────────────────────────────────────────────── */

  function drawField() {
    const host = $("#field-fig");
    const W = width(host) - 36;
    const byC = {};
    D.main.forEach((p) => Object.entries(p.dec).forEach(([k, v]) => { (byC[k] = byC[k] || []).push({ p, v }); }));
    const names = Object.keys(byC).filter((k) => byC[k].length >= 2 || ["Cristina Fernández de Kirchner", "Mauricio Macri"].includes(k))
      .sort((a, b) => median(byC[b].map((x) => x.v)) - median(byC[a].map((x) => x.v)));
    const labW = Math.min(130, W * 0.3);
    const x = lin(0, 55, labW, W - 16);
    const rowH = 22, top = 8, H = top + names.length * rowH + 22;
    const grid = [0, 10, 20, 30, 40, 50].map((v) => `<line x1="${f1(x(v))}" x2="${f1(x(v))}" y1="${top}" y2="${top + names.length * rowH}"/><text x="${f1(x(v))}" y="${top + names.length * rowH + 14}" text-anchor="middle">${v}%</text>`).join("");
    const rows = names.map((k, i) => {
      const yy = top + i * rowH + rowH / 2, xs = byC[k], md = median(xs.map((z) => z.v));
      const c = k === "Javier Milei" ? MILEI : k === "Axel Kicillof" ? KIC : "var(--ink)";
      return `<text class="lbl lbl-ink" x="0" y="${yy + 3.5}">${esc(cand(k))} <tspan class="lbl">· ${xs.length}</tspan></text>
        ${xs.map((z) => `<g data-tip="p${z.p.id}"><circle cx="${f1(x(z.v))}" cy="${yy}" r="3.6" fill="${c}" stroke="var(--card)" stroke-width="1.4" opacity="0.85"/><circle cx="${f1(x(z.v))}" cy="${yy}" r="9" fill="transparent"/></g>`).join("")}
        <line x1="${f1(x(md))}" x2="${f1(x(md))}" y1="${yy - 7}" y2="${yy + 7}" stroke="var(--ink)" stroke-width="2"/>`;
    }).join("");
    host.innerHTML = `<ul class="am-fig-key"><li><span class="sw sw-dot sw-ink"></span>${T("a poll", "una encuesta")}</li><li><svg width="4" height="14" aria-hidden="true"><line x1="2" x2="2" y1="0" y2="14" stroke="var(--ink)" stroke-width="2"/></svg>${T("median", "mediana")}</li><li>${T("the figure after each name: polls that list it", "la cifra tras cada nombre: encuestas que lo incluyen")}</li></ul>
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="ax">${grid}</g>${rows}</svg>`;
    wireTips(host);
  }
})();
