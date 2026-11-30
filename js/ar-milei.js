/* ──────────────────────────────────────────────────────────────────
   Milei, month by month.

   Reads data/argentina/milei.json (build/milei_snapshot.py, in the
   Reading Argentine Politics folder) and draws the whole page.

   The spine is chronology. One chart holds the six months: every poll
   as a dot on the day its fieldwork was centred, its fieldwork as a
   thin span, a trend through each question with its 80% band, and the
   news as numbered pins. The months scroll past beside it; the one
   being read lights its own window on the chart and its own events.

   What is plotted is the TWO-WAY SHARE: positive / (positive + negative).
   Houses that offer a middle answer ("regular") print fewer positives
   and fewer negatives than houses that do not, so raw figures cannot be
   compared across houses; the share of the decided who are positive
   can. Every raw figure is still in the tooltips and the tables.

   Headings and decks are written from the snapshot, so a rebuilt
   snapshot cannot leave a stale sentence behind.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const DATA = "../data/argentina/milei.json";
  const SPL = window.SPL;
  const T = (en, es) => SPL.t(en, es);
  const L = (v) => SPL.L(v);
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];

  const DOMAIN = ["2026-05-01", "2026-11-10"];
  const YDOM = [30, 52];
  const KIND = {
    imagen: { c: "var(--img)", hex: "#7a4fc0", sw: "sw-img",
      name: () => T("Image", "Imagen"), long: () => T("Milei's image", "Imagen de Milei"),
      q: () => T("the President himself", "al Presidente") },
    aprobacion: { c: "var(--apr)", hex: "#c27a1a", sw: "sw-apr",
      name: () => T("Approval", "Aprobación"), long: () => T("Approval of his government", "Aprobación de su gestión"),
      q: () => T("his government", "a su gobierno") },
  };

  let D = null;
  let chapterOn = 0;

  fetch(DATA)
    .then((r) => { if (!r.ok) throw new Error(r.status + " " + DATA); return r.json(); })
    .then((d) => { D = prepare(d); paint(); })
    .catch((e) => {
      console.error("ar-milei:", e);
      $("#am").insertAdjacentHTML("beforeend",
        `<p class="am-fail">${T("This reading could not load its data", "Esta lectura no ha podido cargar sus datos")} (<code>data/argentina/milei.json</code>).</p>`);
    });

  SPL.on(() => { if (D) paint(); });

  // Redraw when the column changes width (a resize, a font arriving, a
  // tab that was laid out while hidden), never on height alone.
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

  function prepare(d) {
    d.polls.forEach((p) => { p.t = ts(p.date); p.t0 = ts(p.start); p.t1 = ts(p.end); });
    d.byId = new Map(d.polls.map((p) => [p.id, p]));
    Object.values(d.trend).forEach((tr) => tr.forEach((x) => { x.t = ts(x.date); }));
    d.events = (d.events || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    // Only an event inside the chart's window gets a pin and a number;
    // context from before the record is told in its month, unpinned.
    let n = 0;
    d.events.forEach((e) => {
      e.t = ts(e.date);
      e.n = e.pin !== false && e.t >= ts(DOMAIN[0]) && e.t <= ts(DOMAIN[1]) ? ++n : 0;
    });
    d.pins = d.events.filter((e) => e.n);
    // The floor: the band every trend stayed inside, all six months.
    const vs = Object.values(d.trend).flat().map((x) => x.v);
    d.floor = { lo: Math.min(...vs), hi: Math.max(...vs) };
    return d;
  }

  function ts(iso) { return Date.parse(iso + "T12:00:00Z"); }
  const DAY = 864e5;

  // The trend's value on a given day (linear between grid points).
  function trendAt(kind, t) {
    const tr = D.trend[kind];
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

  function inTrend(kind, t) {
    const tr = D.trend[kind];
    return t >= tr[0].t && t <= tr[tr.length - 1].t;
  }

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
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sw = (kind, dot) => `<span class="sw ${dot ? "sw-dot " : ""}${KIND[kind].sw}" aria-hidden="true"></span>`;
  const house = (h) => h.replace("Observatorio de Psicología Social Aplicada (UBA)", "OPSA (UBA)").replace("Consultora ", "");
  const fieldTxt = (p) => p.approx ? T(`${mon(p.start)} (month only)`, `${mon(p.start)} (solo el mes)`)
    : (p.start === p.end ? day(p.start) : `${day(p.start)} – ${day(p.end)}`);

  /* ── Chapters: the months ───────────────────────────────────────── */

  // The months are cut where the record itself pauses, not at calendar
  // edges, so each one holds a set of polls and the news around them.
  // Prose that interprets is written by hand; every figure in it is
  // read from the snapshot.
  const CHAPTERS = [
    { key: "may", from: "2026-05-01", to: "2026-05-31",
      when: () => T("May", "Mayo"),
      head: (s) => T(`The record opens on the floor: ${s.negWord} in ten against him`, `El registro arranca en el suelo: ${s.negWordEs} de cada diez en contra`),
      body: (s) => [
        T(`The first polls in the record were in the field in mid-May. Asked about ${KIND.imagen.q()}, a median <b>${pct(s.imagen.negMed, 0)}</b> answered negatively; asked about ${KIND.aprobacion.q()}, <b>${pct(s.aprobacion.negMed, 0)}</b> disapproved.`,
          `Las primeras encuestas del registro se hicieron a mediados de mayo. Preguntados por ${KIND.imagen.q()}, una mediana del <b>${pct(s.imagen.negMed, 0)}</b> respondió en negativo; preguntados por ${KIND.aprobacion.q()}, el <b>${pct(s.aprobacion.negMed, 0)}</b> desaprobó.`),
        T(`Among those who took a side, Milei's image starts at <b>${pct(s.imagen.tStart)}</b> positive and his government's approval at <b>${pct(s.aprobacion.tStart)}</b>. Both are a long way under even, and close to the floor other trackers had found in April.`,
          `Entre quienes tomaron partido, la imagen de Milei arranca en un <b>${pct(s.imagen.tStart)}</b> positivo y la aprobación de su gobierno en un <b>${pct(s.aprobacion.tStart)}</b>. Las dos, muy por debajo del empate y cerca del suelo que otros indicadores habían encontrado en abril.`),
      ] },
    { key: "winter", from: "2026-06-01", to: "2026-07-31",
      when: () => T("June and July", "Junio y julio"),
      head: (s) => (s.aprobacion.tEnd - s.aprobacion.tStart >= 1.5
        ? T("Through the winter, the government rose to the top of the band, and stopped there", "Durante el invierno, el gobierno subió hasta el techo de la banda, y ahí se detuvo")
        : T("Through the winter, almost nothing moved", "Durante el invierno, casi nada se movió")),
      body: (s) => [
        T(`The busiest stretch of the record: <b>${s.n}</b> polls from <b>${s.houses}</b> houses. Approval of the government, among the decided, went from <b>${pct(s.aprobacion.tStart)}</b> to <b>${pct(s.aprobacion.tEnd)}</b>; Milei's own image from <b>${pct(s.imagen.tStart)}</b> to <b>${pct(s.imagen.tEnd)}</b>.`,
          `El tramo más denso del registro: <b>${s.n}</b> encuestas de <b>${s.houses}</b> consultoras. La aprobación del gobierno, entre los que se definen, pasó del <b>${pct(s.aprobacion.tStart)}</b> al <b>${pct(s.aprobacion.tEnd)}</b>; la imagen del propio Milei, del <b>${pct(s.imagen.tStart)}</b> al <b>${pct(s.imagen.tEnd)}</b>.`),
        T(`Two things changed in those weeks. Monthly inflation kept easing, from 3.4% in March to 1.9% in June, and on 27 June the Cabinet Chief at the centre of the spring's scandal resigned.`,
          `En esas semanas cambiaron dos cosas. La inflación mensual siguió cediendo, del 3,4 % de marzo al 1,9 % de junio, y el 27 de junio dimitió el jefe de Gabinete en el centro del escándalo de la primavera.`),
        T(`It is also where the houses disagree most. In the last week of July alone, five of them put his image anywhere between <b>${pct(s.julyMin)}</b> and <b>${pct(s.julyMax)}</b>.`,
          `Es también donde más discrepan las consultoras. Solo en la última semana de julio, cinco de ellas situaron su imagen entre el <b>${pct(s.julyMin)}</b> y el <b>${pct(s.julyMax)}</b>.`),
      ] },
    { key: "august", from: "2026-08-01", to: "2026-08-31",
      when: () => T("August", "Agosto"),
      head: () => T("In August, the line held", "En agosto, la línea aguantó"),
      body: (s) => [
        T(`<b>${s.n}</b> polls. The trend for approval sat at <b>${pct(s.aprobacion.tEnd)}</b> at the end of the month and the trend for his image at <b>${pct(s.imagen.tEnd)}</b>: no fall, no breakthrough.`,
          `<b>${s.n}</b> encuestas. La tendencia de la aprobación cerró el mes en el <b>${pct(s.aprobacion.tEnd)}</b> y la de su imagen en el <b>${pct(s.imagen.tEnd)}</b>: ni caída ni despegue.`),
        T("Monthly inflation fell to 1.7%, the lowest of the year. If easing prices were lifting the government, August is where it stopped showing.",
          "La inflación mensual bajó al 1,7 %, la más baja del año. Si la desinflación estaba ayudando al gobierno, agosto es donde dejó de notarse."),
      ] },
    { key: "spring", from: "2026-09-01", to: "2026-10-20",
      when: () => T("September and October", "Septiembre y octubre"),
      head: () => T("The worst social data of his term left no mark on the polls", "Los peores datos sociales de su mandato no dejaron huella en las encuestas"),
      body: (s) => [
        T("In two September weeks, INDEC put unemployment at 7.9%, the highest of his government, and poverty back at 32.3%. If any news in these months should have shown up in the polls, it was this.",
          "En dos semanas de septiembre, el INDEC situó el desempleo en el 7,9 %, el más alto de su gobierno, y la pobreza de nuevo en el 32,3 %. Si alguna noticia de estos meses debía notarse en las encuestas, era esta."),
        T(`Fewer polls (<b>${s.n}</b>), but they point, if anywhere, up. AtlasIntel, asking the same question every month, found approval at <b>${pct(s.atlasLast)}</b> of the decided in early October, up from <b>${pct(s.atlasFirst)}</b> at the start of August.`,
          `Menos encuestas (<b>${s.n}</b>), pero, si apuntan a algún lado, es hacia arriba. AtlasIntel, con la misma pregunta cada mes, midió la aprobación en un <b>${pct(s.atlasLast)}</b> de los que se definen a principios de octubre, frente al <b>${pct(s.atlasFirst)}</b> de principios de agosto.`),
      ] },
    { key: "november", from: "2026-10-21", to: "2026-11-10",
      when: () => T("Late October to November", "De fines de octubre a noviembre"),
      head: () => T("The record closes on one generous poll; the next one puts him back on the floor", "El registro cierra con una encuesta generosa; la siguiente lo devuelve al suelo"),
      body: (s) => [
        T(`The last poll in the record was in the field from 27 October to 1 November. Across the six months, the trend for his image rose <b>${pts(D.meta.counts.imagen.trendEnd - D.meta.counts.imagen.trendStart)}</b> and the trend for approval <b>${pts(D.meta.counts.aprobacion.trendEnd - D.meta.counts.aprobacion.trendStart)}</b>. Neither ever came within ${SPL.num(50 - Math.max(D.meta.counts.imagen.trendMax, D.meta.counts.aprobacion.trendMax), 0)} points of even.`,
          `La última encuesta del registro se hizo del 27 de octubre al 1 de noviembre. En los seis meses, la tendencia de su imagen subió <b>${pts(D.meta.counts.imagen.trendEnd - D.meta.counts.imagen.trendStart)}</b> y la de la aprobación <b>${pts(D.meta.counts.aprobacion.trendEnd - D.meta.counts.aprobacion.trendStart)}</b>. Ninguna se acercó a menos de ${SPL.num(50 - Math.max(D.meta.counts.imagen.trendMax, D.meta.counts.aprobacion.trendMax), 0)} puntos del empate.`),
        T("That rise is the weakest thing on this page. It ends on a single poll, and AtlasIntel, in the field a week later, put him back near his spring low. Read with the independent gauges further down, the safer conclusion is not a recovery but a floor that held.",
          "Esa subida es lo más débil de esta página. Termina en una sola encuesta, y AtlasIntel, en campo una semana después, lo devolvió cerca de su suelo de primavera. Leída junto a los indicadores independientes de más abajo, la conclusión prudente no es una recuperación, sino un suelo que aguantó."),
      ] },
  ];

  function chapterStats(ch) {
    const a = ts(ch.from), b = ts(ch.to);
    const ps = D.polls.filter((p) => p.t >= a && p.t <= b);
    const s = { n: ps.length, houses: new Set(ps.map((p) => p.house)).size };
    Object.keys(KIND).forEach((k) => {
      const kp = ps.filter((p) => p.kind === k);
      const lo = Math.max(a, D.trend[k][0].t), hi = Math.min(b, D.trend[k][D.trend[k].length - 1].t);
      s[k] = {
        n: kp.length,
        negMed: median(kp.map((p) => p.neg)),
        tStart: trendAt(k, lo).v,
        tEnd: trendAt(k, hi).v,
      };
    });
    const neg = Math.round(median(ps.map((p) => p.neg)) / 10);
    const words = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
    const wordsEs = ["", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"];
    s.negWord = words[neg] || String(neg);
    s.negWordEs = wordsEs[neg] || String(neg);
    const july = D.polls.filter((p) => p.kind === "imagen" && p.date >= "2026-07-19" && p.date <= "2026-07-31");
    s.julyMin = Math.min(...july.map((p) => p.share));
    s.julyMax = Math.max(...july.map((p) => p.share));
    const atlas = D.polls.filter((p) => p.kind === "aprobacion" && p.house === "AtlasIntel").sort((x, y) => x.t - y.t);
    s.atlasFirst = atlas.length ? atlas[0].share : NaN;
    s.atlasLast = atlas.length ? atlas[atlas.length - 1].share : NaN;
    s.events = D.events.filter((e) => (e.chapter ? e.chapter === ch.key : e.t >= a && e.t <= b + DAY));
    return s;
  }

  /* ── Paint ──────────────────────────────────────────────────────── */

  function paint() {
    const c = D.meta.counts;
    const F = D.floor;
    $("#am-lede").innerHTML = T(
      `After the worst stretch of his term, in March and April, opinion of Javier Milei found a floor and stayed on it. From mid-May to early November about six in ten Argentines judged him and his government negatively, and among those who took a side, every trend stayed between <b>${pct(F.lo, 0)}</b> and <b>${pct(F.hi, 0)}</b> positive. A lost World Cup final did not break it; nor did the worst social data of his term. The record: <b>${c.polls}</b> polls from <b>${c.houses}</b> houses, as compiled by encuestas-argentinas.com, read in the order it happened and checked against the news and an independent gauge.`,
      `Tras el peor tramo de su mandato, en marzo y abril, la opinión sobre Javier Milei encontró un suelo y se quedó en él. De mediados de mayo a principios de noviembre, unos seis de cada diez argentinos juzgaron en negativo a él y a su gobierno, y entre quienes tomaron partido, todas las tendencias se mantuvieron entre el <b>${pct(F.lo, 0)}</b> y el <b>${pct(F.hi, 0)}</b> de positivas. Una final del Mundial perdida no lo rompió; tampoco los peores datos sociales de su mandato. El registro: <b>${c.polls}</b> encuestas de <b>${c.houses}</b> consultoras, según la recopilación de encuestas-argentinas.com, leídas en el orden en que ocurrieron y contrastadas con las noticias y con un indicador independiente.`);

    $("#am-key").innerHTML = Object.keys(KIND).map((k) =>
      `<li>${sw(k)}<span><b>${KIND[k].long()}</b> · ${SPL.num(c[k].polls, 0)} ${T("polls", "encuestas")}, ${SPL.num(c[k].houses, 0)} ${T("houses", "consultoras")}</span></li>`).join("");

    $("#am-stage-h").textContent = T(
      `Six months inside a ${SPL.num(F.lo, 0)}–${SPL.num(F.hi, 0)}% band: the floor held`,
      `Seis meses dentro de una banda del ${SPL.num(F.lo, 0)} al ${SPL.num(F.hi, 0)} %: el suelo aguantó`);
    $("#am-stage-scope").textContent = T(
      "Positive as a share of positive + negative · each dot a poll, each line the trend, its band 80% · shaded: the floor · numbered pins: the news",
      "Positivas sobre positivas + negativas · cada punto una encuesta, cada línea la tendencia, su banda al 80 % · sombreado: el suelo · chinchetas numeradas: las noticias");

    $("#am-months").innerHTML = CHAPTERS.map((ch, i) => {
      const s = chapterStats(ch);
      ch.stats = s;
      return `
        <article class="am-month${i === chapterOn ? " is-on" : ""}" data-ch="${i}">
          <p class="am-when">${esc(ch.when())} · ${SPL.num(s.n, 0)} ${s.n === 1 ? T("poll", "encuesta") : T("polls", "encuestas")}</p>
          <h3>${esc(ch.head(s))}</h3>
          ${ch.body(s).map((p) => `<p>${p}</p>`).join("")}
          ${monthFacts(ch, s)}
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

  function monthFacts(ch, s) {
    const items = Object.keys(KIND).map((k) => {
      const x = s[k];
      if (!x.n && !inTrend(k, ts(ch.from)) && !inTrend(k, ts(ch.to))) return "";
      const d = x.tEnd - x.tStart;
      return `<li><i>${sw(k)}${esc(KIND[k].name())}</i><b>${pct(x.tEnd)}</b>
        <small>${T("trend, end of window", "tendencia, al cierre")} · ${pts(d)} · ${SPL.num(x.n, 0)} ${x.n === 1 ? T("poll", "encuesta") : T("polls", "encuestas")}</small></li>`;
    }).join("");
    return `<ul class="am-facts">${items}</ul>`;
  }

  function eventCard(e) {
    const v = e.verdict ? `<span class="am-verdict" data-v="${esc(e.verdict)}">${esc(verdictLabel(e.verdict))}</span>` : "";
    return `
      <li class="am-event"${e.n ? ` data-ev="${e.n}"` : ""}>
        ${e.n ? `<span class="am-pin" aria-hidden="true">${e.n}</span>` : `<span class="am-pin" aria-hidden="true" style="background:var(--edge-2)"></span>`}
        <div>
          <span class="am-event-when">${esc(e.end ? `${day(e.date)} – ${day(e.end)}` : dayY(e.date))}</span>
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
      gap: T("No polls to tell", "No hay encuestas para saberlo"),
    }[v] || v;
  }

  /* ── Close reading: headings and decks ──────────────────────────── */

  function paintClose() {
    const c = D.meta.counts;
    $("#am-close-h").textContent = T("Why the floor, not the rise, is the finding", "Por qué el hallazgo es el suelo y no la subida");
    $("#am-close-p").textContent = T(
      "A trend through two dozen polls from fifteen houses is an argument, not a measurement. Five checks follow: what each poll printed, how far the houses disagree, what an independent gauge saw, what the same house found when it asked again, and whether the man and his government part ways. Together they say the level is solid and the movement is not.",
      "Una tendencia trazada sobre dos docenas de encuestas de quince consultoras es un argumento, no una medición. Siguen cinco comprobaciones: qué publicó cada encuesta, cuánto discrepan las consultoras, qué vio un indicador independiente, qué encontró la misma consultora al volver a preguntar y si el hombre y su gobierno se separan. Juntas dicen que el nivel es sólido y el movimiento no.");

    // Every poll as published.
    const all = D.polls;
    const withMid = all.filter((p) => p.middle), noMid = all.filter((p) => !p.middle);
    const gapNeg = median(noMid.map((p) => p.neg)) - median(withMid.map((p) => p.neg));
    const gapPos = median(noMid.map((p) => p.pos)) - median(withMid.map((p) => p.pos));
    const bigPos = gapPos >= gapNeg;
    $("#published-h").textContent = bigPos
      ? T(`Offering a middle answer takes about ${SPL.num(gapPos, 0)} points off his positives`,
          `Ofrecer una respuesta intermedia le resta unos ${SPL.num(gapPos, 0)} puntos de positivas`)
      : T(`Offering a middle answer takes about ${SPL.num(gapNeg, 0)} points off the negatives`,
          `Ofrecer una respuesta intermedia resta unos ${SPL.num(gapNeg, 0)} puntos a las negativas`);
    $("#published-scope").textContent = T("Every poll as it was printed, in the order it was in the field", "Cada encuesta tal como se publicó, en el orden de su trabajo de campo");
    $("#published-text").innerHTML = `
      <p>${T(`<b>${withMid.length}</b> of the ${all.length} polls let people answer «regular». Those print a median <b>${pct(median(withMid.map((p) => p.pos)), 0)}</b> positive and <b>${pct(median(withMid.map((p) => p.neg)), 0)}</b> negative; the polls that force a side, <b>${pct(median(noMid.map((p) => p.pos)), 0)}</b> and <b>${pct(median(noMid.map((p) => p.neg)), 0)}</b>. The middle answer draws more from his side than from the other.`,
        `<b>${withMid.length}</b> de las ${all.length} encuestas permitían responder «regular». Esas publican una mediana del <b>${pct(median(withMid.map((p) => p.pos)), 0)}</b> de positivas y del <b>${pct(median(withMid.map((p) => p.neg)), 0)}</b> de negativas; las que obligan a tomar partido, del <b>${pct(median(noMid.map((p) => p.pos)), 0)}</b> y del <b>${pct(median(noMid.map((p) => p.neg)), 0)}</b>. La respuesta intermedia le quita más a su lado que al otro.`)}</p>
      <p>${T("That is why the chart above reads the decided only. Raw positives would have moved up and down with whichever houses happened to publish that week.",
        "Por eso el gráfico de arriba solo lee a los que se definen. Las positivas en bruto habrían subido y bajado según qué consultoras publicaran esa semana.")}</p>`;

    // How far the houses disagree.
    const july = all.filter((p) => p.kind === "imagen" && p.date >= "2026-07-19" && p.date <= "2026-07-31");
    const jMin = Math.min(...july.map((p) => p.share)), jMax = Math.max(...july.map((p) => p.share));
    const moved = c.imagen.trendEnd - c.imagen.trendStart;
    $("#spread-h").textContent = T(
      `In one week of July, the houses disagreed by ${SPL.num(jMax - jMin, 0)} points. In six months, the trend moved ${SPL.num(moved, 0)}`,
      `En una semana de julio, las consultoras discreparon en ${SPL.num(jMax - jMin, 0)} puntos. En seis meses, la tendencia se movió ${SPL.num(moved, 0)}`);
    $("#spread-scope").textContent = T("Milei's image, positive among the decided · the five polls of 19–31 July against the whole trend", "Imagen de Milei, positivas entre los que se definen · las cinco encuestas del 19 al 31 de julio frente a toda la tendencia");
    $("#spread-text").innerHTML = `
      <p>${T(`Which house you read matters more than which month you read it in. That is why the trend is drawn after taking out each house's estimated lean, and why a lean is shrunk toward zero for a house that published only once: one poll cannot tell a lean from a bad week.`,
        `Importa más qué consultora se lee que en qué mes se lee. Por eso la tendencia se traza tras quitar la inclinación estimada de cada consultora, y por eso esa inclinación se encoge hacia cero cuando una consultora publicó una sola vez: una encuesta no basta para distinguir una inclinación de una mala semana.`)}</p>
      <p>${T(`The largest estimated lean is Isasi-Burdman's: <b>${pts(D.leans.imagen["Isasi-Burdman"])}</b> on image, <b>${pts(D.leans.aprobacion["Isasi-Burdman"])}</b> on approval, above the trend.`,
        `La mayor inclinación estimada es la de Isasi-Burdman: <b>${pts(D.leans.imagen["Isasi-Burdman"])}</b> en imagen y <b>${pts(D.leans.aprobacion["Isasi-Burdman"])}</b> en aprobación, por encima de la tendencia.`)}</p>`;

    // The same house, asked again.
    const wh = D.withinHouse;
    const up = wh.filter((r) => r.dShare > 0.5).length, down = wh.filter((r) => r.dShare < -0.5).length;
    const most = Math.ceil(Math.max(...wh.map((r) => Math.abs(r.dShare))));
    $("#again-h").textContent = T(
      `Asked again, no house found him more than ${most} points from where it left him`,
      `Al volver a preguntar, ninguna consultora lo encontró a más de ${most} puntos de donde lo dejó`);
    $("#again-scope").textContent = T("Houses that published the same question more than once · positive among the decided", "Consultoras que publicaron la misma pregunta más de una vez · positivas entre los que se definen");
    const atlas = wh.find((r) => r.house === "AtlasIntel");
    const ib = wh.find((r) => r.house === "Isasi-Burdman");
    $("#again-text").innerHTML = `
      <p>${T(`A house compared with itself carries no lean at all, so this is the cleanest evidence of movement in the record. It is also thin: ${wh.length} houses, ${wh.reduce((n, r) => n + r.polls.length, 0)} polls.`,
        `Una consultora comparada consigo misma no arrastra ninguna inclinación, así que esta es la prueba de movimiento más limpia del registro. También es escasa: ${wh.length} consultoras, ${wh.reduce((n, r) => n + r.polls.length, 0)} encuestas.`)}</p>
      <p>${T(`AtlasIntel, the steadiest series, has approval <b>${pts(atlas.dShare)}</b> over ${Math.round(atlas.days / 30)} months. Isasi-Burdman went the other way, <b>${pts(ib.dShare)}</b> in a month, ${down ? "the only fall" : ""}. Read together, they support a floor with some give in it, not a turn.`,
        `AtlasIntel, la serie más regular, registra la aprobación <b>${pts(atlas.dShare)}</b> en ${Math.round(atlas.days / 30)} meses. Isasi-Burdman fue en sentido contrario, <b>${pts(ib.dShare)}</b> en un mes${down ? ", la única caída" : ""}. Juntas, sostienen un suelo con algo de holgura, no un giro.`)}</p>`;

    // The man and the government.
    const ss = D.sameSurvey;
    const meanGap = ss.reduce((n, x) => n + x.gap, 0) / (ss.length || 1);
    $("#man-h").textContent = meanGap > 0
      ? T("Where one poll asked both, the government came out slightly ahead of the man", "Donde una misma encuesta preguntó por ambos, el gobierno salió algo por delante del hombre")
      : T("Where one poll asked both, the man came out ahead of his government", "Donde una misma encuesta preguntó por ambos, el hombre salió por delante de su gobierno");
    $("#man-scope").textContent = T("Positive among the decided · the same survey asking both questions, against the two trends", "Positivas entre los que se definen · la misma encuesta con las dos preguntas, frente a las dos tendencias");
    const g0 = trendAt("imagen", ts("2026-05-15")).v - trendAt("aprobacion", ts("2026-05-15")).v;
    const g1 = trendAt("imagen", ts("2026-10-05")).v - trendAt("aprobacion", ts("2026-10-05")).v;
    $("#man-text").innerHTML = `
      <p>${T(`Across all houses, his image runs ahead of his government's approval: <b>${pts(g0)}</b> in mid-May, <b>${pts(g1)}</b> in early October. But that compares different houses asking different questions.`,
        `Sumando todas las consultoras, su imagen va por delante de la aprobación de su gobierno: <b>${pts(g0)}</b> a mediados de mayo, <b>${pts(g1)}</b> a principios de octubre. Pero eso compara consultoras distintas con preguntas distintas.`)}</p>
      <p>${T(`The ${ss.length} surveys that asked both questions of the same people point the other way, approval <b>${pts(meanGap)}</b> above image on average. The fair reading: no daylight between Milei and his government. Argentines judge them as one.`,
        `Las ${ss.length} encuestas que hicieron las dos preguntas a las mismas personas apuntan al revés: la aprobación, <b>${pts(meanGap)}</b> por encima de la imagen de media. La lectura justa: no hay distancia entre Milei y su gobierno. Los argentinos los juzgan como una sola cosa.`)}</p>`;

    // An independent gauge, if the snapshot carries one.
    const ext = (D.external || []).find((x) => x.points && x.points.length);
    $("#gauge").hidden = !ext;
    if (ext) paintGauge(ext);
  }

  function paintGauge(ext) {
    const pts2 = ext.points.filter((p) => p.date >= "2025-10-01");
    const inWin = pts2.filter((p) => p.date >= "2026-05-01");
    const first = inWin[0], last = inWin[inWin.length - 1];
    const dv = last.v - first.v;
    const rel = 100 * dv / first.v;
    $("#gauge-h").textContent = L(ext.headline) || (dv >= 0
      ? T(`An independent gauge also rose, ${SPL.signed(rel, 0)}% over the same months`, `Un indicador independiente también subió, ${SPL.signed(rel, 0)} % en los mismos meses`)
      : T(`An independent gauge fell, ${SPL.signed(rel, 0)}% over the same months`, `Un indicador independiente cayó, ${SPL.signed(rel, 0)} % en los mismos meses`));
    $("#gauge-scope").textContent = L(ext.scope) || L(ext.name);
    $("#gauge-text").innerHTML = (ext.text || []).map((p) => `<p>${L(p)}</p>`).join("");
  }

  /* ── Method, tables, sources ────────────────────────────────────── */

  function paintMethod() {
    const m = D.meta.method;
    const items = [
      [T("The source", "La fuente"), T(
        `Every poll comes from the national survey table of <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a>, scraped into a local database (data as of ${dayY(D.meta.datosAl)}). Each figure is the percentage of all respondents, as the pollster published it; each poll links to its source in the table below.`,
        `Cada encuesta sale de la tabla nacional de <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a>, volcada a una base de datos local (datos al ${dayY(D.meta.datosAl)}). Cada cifra es el porcentaje sobre el total de encuestados, tal como lo publicó la consultora; cada encuesta enlaza a su fuente en la tabla de abajo.`)],
      [T("Two-way share", "Proporción entre los que se definen"), T(
        "Positive divided by positive plus negative. Houses differ in whether they offer a middle answer and in how hard they push the undecided; this share is the part of the answer that every house measures the same way.",
        "Positivas divididas por positivas más negativas. Las consultoras difieren en si ofrecen una respuesta intermedia y en cuánto presionan a los indecisos; esta proporción es la parte de la respuesta que todas miden igual.")],
      [T("The trend", "La tendencia"), T(
        `A Gaussian kernel average over time (σ = ${m.bandwidthDays} days). Each poll counts by its sample, capped at ${SPL.num(m.nCap, 0)}; a poll dated only by month counts half. Each house's lean is estimated from how far it sits from the trend and removed before smoothing, shrunk toward zero by ${SPL.num(m.shrink, 0)} pseudo-polls so a house that published once cannot carry a lean of its own.`,
        `Una media con núcleo gaussiano en el tiempo (σ = ${m.bandwidthDays} días). Cada encuesta pesa por su muestra, con un tope de ${SPL.num(m.nCap, 0)}; una encuesta fechada solo por mes pesa la mitad. La inclinación de cada consultora se estima por su distancia a la tendencia y se descuenta antes de suavizar, encogida hacia cero con ${SPL.num(m.shrink, 0)} pseudoencuestas para que una consultora con una sola publicación no pueda tener inclinación propia.`)],
      [T("The band", "La banda"), T(
        `The middle 80% of ${SPL.num(m.bootstrap, 0)} trends, each fitted to a resample of the polls. It is the uncertainty of drawing a line through this many polls, not the polls' own sampling error, and it widens where polls are scarce.`,
        `El 80 % central de ${SPL.num(m.bootstrap, 0)} tendencias, cada una ajustada a un remuestreo de las encuestas. Es la incertidumbre de trazar una línea con tan pocas encuestas, no el error muestral de cada una, y se ensancha donde escasean.`)],
      [T("What a dot's date means", "Qué fecha lleva cada punto"), T(
        "The middle of its fieldwork. The thin line through a dot is the fieldwork itself. A hollow dot is a poll the source dated only by month; it is placed in that month and weighted less.",
        "La mitad de su trabajo de campo. La línea fina que atraviesa cada punto es el propio trabajo de campo. Un punto hueco es una encuesta que la fuente fechó solo por mes; se sitúa en ese mes y pesa menos.")],
      [T("The news", "Las noticias"), T(
        "The events are chosen for being big enough to plausibly move national opinion, each with its source. Each is then read against the polls around it: whether the record shows a move after it, shows nothing, or shows the opposite. A pin is a date, not a cause.",
        "Los acontecimientos se eligen por ser lo bastante grandes como para mover la opinión nacional, cada uno con su fuente. Luego se contrasta con las encuestas de alrededor: si el registro muestra un movimiento después, no muestra nada o muestra lo contrario. Una chincheta es una fecha, no una causa.")],
    ];
    $("#method-body").innerHTML = items.map(([h, p]) => `<div><h4>${h}</h4><p>${p}</p></div>`).join("");
  }

  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  function paintTables() {
    const rows = D.polls.slice().sort((a, b) => a.t - b.t || a.kind.localeCompare(b.kind));
    const v = (x) => (x == null ? `<span class="miss">–</span>` : SPL.num(x, 1));
    const polls = `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: every poll", "Los números: cada encuesta")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr>
            <th>${T("House", "Consultora")}</th><th class="l">${T("Question", "Pregunta")}</th><th class="l">${T("Fieldwork", "Campo")}</th>
            <th>n</th><th>${T("Positive", "Positiva")}</th><th>${T("Regular", "Regular")}</th><th>${T("Negative", "Negativa")}</th>
            <th>${T("Other", "Otras")}</th><th>${T("Two-way", "Entre definidos")}</th><th class="l">${T("Source", "Fuente")}</th>
          </tr></thead>
          <tbody>${rows.map((p) => `<tr>
            <td>${esc(house(p.house))}</td><td class="l">${esc(KIND[p.kind].name())}</td><td class="l">${esc(fieldTxt(p))}</td>
            <td>${p.n ? SPL.num(p.n, 0) : `<span class="miss">–</span>`}</td><td>${v(p.pos)}</td><td>${v(p.reg)}</td><td>${v(p.neg)}</td>
            <td>${v(p.other)}</td><td><b>${SPL.num(p.share, 1)}</b></td>
            <td class="l">${p.source.url ? `<a href="${esc(p.source.url)}" target="_blank" rel="noopener noreferrer">${esc(p.source.outlet || p.source.type)}</a>` : "–"}</td>
          </tr>`).join("")}</tbody>
        </table></div>
      </details>`;
    const months = ["2026-05-15", "2026-06-15", "2026-07-15", "2026-08-15", "2026-09-15", "2026-10-15"];
    const tcell = (k, iso) => (inTrend(k, ts(iso)) ? (() => { const x = trendAt(k, ts(iso)); return `${SPL.num(x.v, 1)} <span class="miss">(${SPL.num(x.lo, 1)}–${SPL.num(x.hi, 1)})</span>`; })() : `<span class="miss">–</span>`);
    const trend = `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: the trend, mid-month", "Los números: la tendencia, a mitad de mes")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr><th>${T("Date", "Fecha")}</th><th>${T("Image", "Imagen")} (80%)</th><th>${T("Approval", "Aprobación")} (80%)</th></tr></thead>
          <tbody>${months.map((m) => `<tr><td>${esc(dayY(m))}</td><td>${tcell("imagen", m)}</td><td>${tcell("aprobacion", m)}</td></tr>`).join("")}</tbody>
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
    $("#am-tables").innerHTML = polls + trend + events;
  }

  function paintFoot() {
    $("#am-foot").innerHTML = `
      <p>${T(`Polls: the pollsters named in each row, as aggregated by <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a> (@_EncuestAR_), cited and reproduced with attribution as its licence allows. The trend, the leans and every reading of them are this page's own.`,
        `Encuestas: las consultoras que figuran en cada fila, según la agregación de <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a> (@_EncuestAR_), citada y reproducida con atribución como permite su licencia. La tendencia, las inclinaciones y toda lectura de ellas son de esta página.`)}</p>
      <p>${T(`Data as of ${dayY(D.meta.datosAl)}.`, `Datos al ${dayY(D.meta.datosAl)}.`)}</p>`;
  }

  /* ── Charts ─────────────────────────────────────────────────────── */

  function drawCharts() {
    drawStrip();
    drawStage();
    drawPublished();
    drawSpread();
    drawAgain();
    drawMan();
    const ext = (D.external || []).find((x) => x.points && x.points.length);
    if (ext) drawGauge(ext);
  }

  const lin = (d0, d1, r0, r1) => { const f = (x) => r0 + ((x - d0) / (d1 - d0)) * (r1 - r0); f.inv = (y) => d0 + ((y - r0) / (r1 - r0)) * (d1 - d0); return f; };
  const width = (el) => Math.max(260, Math.round(el.getBoundingClientRect().width));
  const f1 = (x) => (Math.round(x * 10) / 10).toString();

  function monthTicks(x, y0, y1, short) {
    const out = [];
    for (let m = 4; m <= 10; m++) {
      const iso = `2026-${String(m + 1).padStart(2, "0")}-01`;
      const t = ts(iso);
      if (t < ts(DOMAIN[0]) || t > ts(DOMAIN[1])) continue;
      out.push(`<line x1="${f1(x(t))}" x2="${f1(x(t))}" y1="${y0}" y2="${y1}"/>`);
      const mid = Math.min(t + 15 * DAY, ts(DOMAIN[1]) - 5 * DAY);
      out.push(`<text x="${f1(x(mid))}" y="${y1 + 14}" text-anchor="middle">${esc(SPL.date(iso, { month: short ? "narrow" : "short" }))}</text>`);
    }
    return `<g class="ax">${out.join("")}</g>`;
  }

  // The evidence strip.
  function drawStrip() {
    const host = $("#am-strip");
    const W = width(host) - 36, H = 64;
    const x = lin(ts(DOMAIN[0]), ts(DOMAIN[1]), 70, W - 6);
    const rowY = { imagen: 14, aprobacion: 34 };
    const ticks = D.polls.map((p) => `<line x1="${f1(x(p.t))}" x2="${f1(x(p.t))}" y1="${rowY[p.kind] - 6}" y2="${rowY[p.kind] + 6}" stroke="${KIND[p.kind].hex}" stroke-width="1.75" stroke-linecap="round" opacity="${p.approx ? 0.45 : 1}"/>`).join("");
    const evs = D.pins.map((e) => `<circle cx="${f1(x(e.t))}" cy="${rowY.aprobacion + 13}" r="2" fill="var(--ink-2)"/>`).join("");
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      ${monthTicks(x, 4, 46, W < 520)}
      <text class="lbl" x="0" y="${rowY.imagen + 3.5}">${esc(KIND.imagen.name())}</text>
      <text class="lbl" x="0" y="${rowY.aprobacion + 3.5}">${esc(KIND.aprobacion.name())}</text>
      ${ticks}${evs}
    </svg>`;
  }

  // The stage: the chronology chart.
  let stage = null;
  function drawStage() {
    const host = $("#am-chart");
    const W = width(host);
    const narrow = W < 560;
    const H = Math.max(220, Math.round(Math.min(narrow ? W * 0.72 : W * 0.6, narrow ? (innerHeight || 800) * 0.36 : 520)));
    const m = { l: 30, r: narrow ? 66 : 84, t: 26, b: 22 };
    const x = lin(ts(DOMAIN[0]), ts(DOMAIN[1]), m.l, W - m.r);
    const y = lin(YDOM[0], YDOM[1], H - m.b, m.t);
    stage = { x, y, W, H, m };

    const grid = [30, 35, 40, 45].map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 6}" y="${f1(y(v) + 3.5)}" text-anchor="end">${v}</text>`).join("");
    const even = `<line class="even" x1="${m.l}" x2="${W - m.r}" y1="${f1(y(50))}" y2="${f1(y(50))}"/>
      <text class="even-lbl" x="${m.l + 4}" y="${f1(y(50) - 5)}">${esc(T("50: as many positive as negative", "50: tantas positivas como negativas"))}</text>
      <text x="${m.l - 6}" y="${f1(y(50) + 3.5)}" text-anchor="end" class="lbl">50</text>`;

    // The floor: drawn once, behind everything, so each month is read
    // against the band the whole record stayed inside.
    const F = D.floor;
    const floor = `<rect x="${m.l}" y="${f1(y(F.hi))}" width="${W - m.r - m.l}" height="${f1(y(F.lo) - y(F.hi))}" fill="rgba(21,24,29,0.04)"/>
      <line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(F.hi))}" y2="${f1(y(F.hi))}" stroke="var(--edge-2)" stroke-dasharray="4 3"/>
      <line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(F.lo))}" y2="${f1(y(F.lo))}" stroke="var(--edge-2)" stroke-dasharray="4 3"/>
      <text class="lbl" x="${W - m.r - 4}" y="${f1(y(F.lo) + 12)}" text-anchor="end">${esc(T(`the floor, every trend: ${SPL.num(F.lo, 0)}–${SPL.num(F.hi, 0)}`, `el suelo, todas las tendencias: ${SPL.num(F.lo, 0)}–${SPL.num(F.hi, 0)}`))}</text>`;

    const band = (k) => {
      const tr = D.trend[k];
      const top = tr.map((p) => `${f1(x(p.t))},${f1(y(p.hi))}`).join(" ");
      const bot = tr.slice().reverse().map((p) => `${f1(x(p.t))},${f1(y(p.lo))}`).join(" ");
      return `<polygon class="band" points="${top} ${bot}" fill="${KIND[k].hex}"/>`;
    };
    const line = (k) => `<polyline class="line" points="${D.trend[k].map((p) => `${f1(x(p.t))},${f1(y(p.v))}`).join(" ")}" stroke="${KIND[k].hex}"/>`;

    // End labels, pushed apart so they never collide.
    const ends = Object.keys(KIND).map((k) => { const tr = D.trend[k]; const e = tr[tr.length - 1]; return { k, x: x(e.t), y: y(e.v), v: e.v }; })
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 26) ends[i].y = ends[i - 1].y + 26;
    const endLbl = ends.map((e) => `<g transform="translate(${f1(e.x + 8)},${f1(e.y)})">
        <text class="lbl-strong" y="-1">${esc(KIND[e.k].name())}</text>
        <text class="lbl" y="11">${esc(pct(e.v))}</text></g>`).join("");

    const spans = D.polls.map((p) => p.approx ? "" : `<line class="span" data-id="${p.id}" x1="${f1(x(p.t0))}" x2="${f1(x(p.t1))}" y1="${f1(y(p.share))}" y2="${f1(y(p.share))}" stroke="${KIND[p.kind].hex}"/>`).join("");
    const dots = D.polls.map((p) => `<circle class="dot" data-id="${p.id}" cx="${f1(x(p.t))}" cy="${f1(y(p.share))}" r="4.5"
      fill="${p.approx ? "var(--card)" : KIND[p.kind].hex}" stroke="${p.approx ? KIND[p.kind].hex : "var(--card)"}" stroke-width="2"/>`).join("");
    const hits = D.polls.map((p) => `<circle class="hit" data-id="${p.id}" cx="${f1(x(p.t))}" cy="${f1(y(p.share))}" r="11"/>`).join("");

    const evs = D.pins.map((e) => `<g class="ev" data-ev="${e.n}" tabindex="0" role="button" aria-label="${esc(L(e.title))}">
        <line class="ev-line" x1="${f1(x(e.t))}" x2="${f1(x(e.t))}" y1="${m.t - 4}" y2="${H - m.b}"/>
        <g class="ev-pin" transform="translate(${f1(x(e.t))},${m.t - 13})"><circle r="8.5"/><text>${e.n}</text></g>
        <line class="hit-line" x1="${f1(x(e.t))}" x2="${f1(x(e.t))}" y1="${m.t - 20}" y2="${H - m.b}"/></g>`).join("");

    host.innerHTML = `<svg viewBox="0 0 ${W} ${H + 18}" width="${W}" height="${H + 18}" role="img"
        aria-label="${esc(T("Positive as a share of the decided, May to November 2026, for Milei's image and for approval of his government", "Positivas sobre los que se definen, de mayo a noviembre de 2026, para la imagen de Milei y la aprobación de su gobierno"))}">
      <rect class="win" id="am-win" x="${m.l}" y="${m.t - 4}" width="0" height="${H - m.b - m.t + 4}"/>
      <g class="ax">${grid}</g>
      ${floor}
      ${monthTicks(x, H - m.b, H - m.b, narrow)}
      ${even}
      ${band("aprobacion")}${band("imagen")}
      ${line("aprobacion")}${line("imagen")}
      ${spans}${dots}
      ${endLbl}
      ${evs}
      <line class="cross" id="am-cross" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}"/>
      <rect id="am-hover" x="${m.l}" y="${m.t}" width="${W - m.r - m.l}" height="${H - m.b - m.t}" fill="transparent"/>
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
      el.classList.toggle("is-in", e.chapter ? e.chapter === ch.key : e.t >= ts(ch.from) && e.t <= ts(ch.to) + DAY);
    });
    readout(Math.min(b, ts("2026-11-01")));
  }

  function readout(t) {
    $("#am-readout").innerHTML = Object.keys(KIND).map((k) => {
      if (!inTrend(k, t) && t > D.trend[k][D.trend[k].length - 1].t) {
        const e = D.trend[k][D.trend[k].length - 1];
        return `<div><i>${sw(k)}${esc(KIND[k].name())}</i><b>${pct(e.v)}</b><small>${T("last", "última")} ${esc(day(e.date))}</small></div>`;
      }
      const x = trendAt(k, t);
      return `<div><i>${sw(k)}${esc(KIND[k].name())}</i><b>${pct(x.v)}</b><small>${esc(day(new Date(t).toISOString().slice(0, 10)))}</small></div>`;
    }).join("");
  }

  function watchChapters() {
    if (!("IntersectionObserver" in window)) return;
    if (watchChapters.io) watchChapters.io.disconnect();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) setChapter(Number(en.target.dataset.ch));
      });
    }, { rootMargin: matchMedia("(max-width: 980px)").matches ? "-52% 0px -38% 0px" : "-45% 0px -45% 0px" });
    $$(".am-month").forEach((el) => io.observe(el));
    watchChapters.io = io;
  }

  /* ── Hover and the tooltip ──────────────────────────────────────── */

  const tip = $("#am-tip");
  function showTip(html, ev) {
    tip.innerHTML = html;
    tip.classList.add("is-on");
    placeTip(ev);
  }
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
    const row = (label, v, swc) => (v == null ? "" : `<tr><td>${swc || ""}${label}</td><td>${pct(v)}</td></tr>`);
    return `
      <span class="k">${sw(p.kind, true)}${esc(KIND[p.kind].long())}</span>
      <h5>${esc(p.house)}</h5>
      <table>
        ${row(T("Positive", "Positiva"), p.pos)}
        ${row(T("Regular", "Regular"), p.reg)}
        ${row(T("Negative", "Negativa"), p.neg)}
        ${p.other ? row(T("Don't know / other", "No sabe / otras"), p.other) : ""}
        <tr><td><b>${T("Positive among the decided", "Positivas entre los que se definen")}</b></td><td>${pct(p.share)}</td></tr>
      </table>
      <p>${T("Fieldwork", "Campo")} ${esc(fieldTxt(p))}${p.n ? ` · n ${SPL.num(p.n, 0)}` : ""}${p.margin ? ` · ±${SPL.num(p.margin, 1)}` : ""} · ${T("published", "publicada")} ${esc(day(p.pub))}${p.source.outlet ? ` · ${esc(p.source.outlet)}` : ""}</p>
      ${p.note ? `<p>${esc(p.note)}</p>` : ""}`;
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
    const hover = $("#am-hover");
    hover.addEventListener("pointermove", (e) => {
      const r = svg.getBoundingClientRect();
      const px = (e.clientX - r.left) * (stage.W / r.width);
      const t = stage.x.inv(px);
      cross.setAttribute("x1", f1(px)); cross.setAttribute("x2", f1(px));
      cross.classList.add("is-on");
      const iso = new Date(t).toISOString().slice(0, 10);
      const rows = Object.keys(KIND).map((k) => inTrend(k, t)
        ? (() => { const v = trendAt(k, t); return `<tr><td>${sw(k)}${esc(KIND[k].name())}</td><td>${pct(v.v)} <span style="color:var(--muted);font-weight:500">${SPL.num(v.lo, 1)}–${SPL.num(v.hi, 1)}</span></td></tr>`; })()
        : `<tr><td>${sw(k)}${esc(KIND[k].name())}</td><td style="color:var(--muted)">${T("no trend", "sin tendencia")}</td></tr>`).join("");
      showTip(`<span class="k">${T("Trend", "Tendencia")}</span><h5>${esc(dayY(iso))}</h5><table>${rows}</table>
        <p>${T("Positive among the decided, with its 80% band", "Positivas entre los que se definen, con su banda al 80 %")}</p>`, e);
    });
    hover.addEventListener("pointerleave", () => { cross.classList.remove("is-on"); hideTip(); });
  }

  function wireEvents() {
    const hot = (n, on) => {
      $$(`[data-ev="${n}"]`).forEach((el) => el.classList.toggle("is-hot", on));
    };
    $$("#am-chart .ev").forEach((g) => {
      const n = Number(g.dataset.ev);
      const e = D.pins[n - 1];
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

  /* ── Every poll as published ────────────────────────────────────── */

  function drawPublished() {
    const host = $("#published-fig");
    const key = `<ul class="am-fig-key">
      <li><span class="sw sw-dot" style="--c:var(--img)"></span><span class="sw sw-dot" style="--c:var(--apr)"></span>${T("Positive", "Positiva")}</li>
      <li><span class="sw sw-dot sw-mid"></span>${T("Regular (middle answer)", "Regular (respuesta intermedia)")}</li>
      <li><span class="sw sw-dot sw-dk"></span>${T("Don't know, other, not published", "No sabe, otras, no publicado")}</li>
      <li><span class="sw sw-dot sw-neg"></span>${T("Negative", "Negativa")}</li></ul>`;
    const panels = Object.keys(KIND).map((k) => `<div class="am-panel"><h4>${sw(k)}${esc(KIND[k].long())}</h4><div data-panel="${k}"></div></div>`).join("");
    host.innerHTML = key + `<div class="am-panels">${panels}</div>`;
    Object.keys(KIND).forEach((k) => {
      const el = $(`[data-panel="${k}"]`, host);
      const W = width(el);
      const ps = D.polls.filter((p) => p.kind === k).sort((a, b) => a.t - b.t);
      const rowH = 24, top = 4, labW = Math.min(118, W * 0.38);
      const H = top + ps.length * rowH + 18;
      const x = lin(0, 100, labW, W - 2);
      const bars = ps.map((p, i) => {
        const y0 = top + i * rowH;
        const segs = [
          [p.pos, KIND[k].hex], [p.reg || 0, "var(--mid)"], [(p.other || 0) + (p.unpublished || 0), "var(--dk)"], [p.neg, "var(--neg)"],
        ];
        let acc = 0;
        const rects = segs.map(([v, c], j) => {
          if (!v) return "";
          const x0 = x(acc), x1 = x(acc + v);
          acc += v;
          const gap = j < 3 ? 1 : 0;
          return `<rect x="${f1(x0)}" y="${y0 + 5}" width="${f1(Math.max(0.5, x1 - x0 - gap))}" height="13" fill="${c}"/>`;
        }).join("");
        // White clears 4.5:1 on the violet and on the ink, not on the
        // amber, which takes Ink instead.
        const posLbl = `<text class="val" x="${f1(x(0) + 5)}" y="${y0 + 15.5}" style="fill:${k === "aprobacion" ? "var(--ink)" : "#fff"}">${SPL.num(p.pos, 0)}</text>`;
        const negLbl = `<text class="val" x="${f1(x(100) - 5)}" y="${y0 + 15.5}" text-anchor="end" style="fill:#fff">${SPL.num(p.neg, 0)}</text>`;
        return `<g data-tip="p${p.id}" style="cursor:default">
          <text class="lbl lbl-ink" x="0" y="${y0 + 11}">${esc(house(p.house).slice(0, 18))}</text>
          <text class="lbl" x="0" y="${y0 + 21}" style="font-size:9px">${esc(p.approx ? SPL.date(p.start, { month: "short" }) : day(p.date))}</text>
          ${rects}${posLbl}${negLbl}
          <rect x="0" y="${y0}" width="${W}" height="${rowH}" fill="transparent"/></g>`;
      }).join("");
      const half = `<line x1="${f1(x(50))}" x2="${f1(x(50))}" y1="${top}" y2="${H - 16}" stroke="var(--card)" stroke-width="1.5" stroke-dasharray="2 2"/>
        <text class="lbl" x="${f1(x(50))}" y="${H - 4}" text-anchor="middle">50</text>
        <text class="lbl" x="${f1(x(0))}" y="${H - 4}">0</text><text class="lbl" x="${f1(x(100))}" y="${H - 4}" text-anchor="end">100</text>`;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${bars}${half}</svg>`;
    });
    wireTips(host);
  }

  /* ── How far the houses disagree ────────────────────────────────── */

  function drawSpread() {
    const host = $("#spread-fig");
    const W = width(host) - 36;
    const july = D.polls.filter((p) => p.kind === "imagen" && p.date >= "2026-07-19" && p.date <= "2026-07-31").sort((a, b) => a.share - b.share);
    const c = D.meta.counts.imagen;
    const x = lin(30, 52, 20, W - 20);
    const H = 230;
    const yA = 78, yB = 180;
    const grid = [30, 35, 40, 45, 50].map((v) => `<line x1="${f1(x(v))}" x2="${f1(x(v))}" y1="20" y2="${H - 22}"/><text x="${f1(x(v))}" y="${H - 6}" text-anchor="middle">${v}</text>`).join("");
    // Each label takes the nearest free slot (above, below, then a step
    // further out), so no two names ever overlap.
    const LEVELS = [-20, 22, -36, 38];
    const placed = [];
    const dots = july.map((p) => {
      const cx = x(p.share);
      const txt = `${house(p.house)} · ${SPL.num(p.share, 1)}`;
      const w = txt.length * 5.4 + 8;
      let lv = LEVELS.find((L0) => !placed.some((q) => q.lv === L0 && Math.abs(q.cx - cx) < (q.w + w) / 2)) ?? LEVELS[0];
      placed.push({ cx, w, lv });
      const ty = yA + lv + (lv > 0 ? 8 : 0);
      return `<g data-tip="p${p.id}">
        <line x1="${f1(cx)}" x2="${f1(cx)}" y1="${yA}" y2="${yA + lv + (lv > 0 ? -2 : 4)}" stroke="var(--edge-2)"/>
        <circle cx="${f1(cx)}" cy="${yA}" r="6" fill="var(--img)" stroke="var(--card)" stroke-width="2"/>
        <text class="lbl lbl-ink" x="${f1(cx)}" y="${ty}" text-anchor="middle">${esc(house(p.house))} · <tspan class="val">${SPL.num(p.share, 1)}</tspan></text>
        <circle cx="${f1(cx)}" cy="${yA}" r="13" fill="transparent"/></g>`;
    }).join("");
    const spanA = `<line x1="${f1(x(july[0].share))}" x2="${f1(x(july[july.length - 1].share))}" y1="${yA}" y2="${yA}" stroke="var(--img)" stroke-width="2" opacity="0.35"/>`;
    const t0 = c.trendStart, t1 = c.trendEnd;
    const trendBar = `<g data-tip="h${encodeURIComponent(`<span class="k">${T("Trend", "Tendencia")}</span><h5>${T("Milei's image, May to November", "Imagen de Milei, de mayo a noviembre")}</h5><table><tr><td>${T("Start", "Inicio")}</td><td>${pct(t0)}</td></tr><tr><td>${T("End", "Final")}</td><td>${pct(t1)}</td></tr><tr><td>${T("Moved", "Movimiento")}</td><td>${pts(t1 - t0)}</td></tr></table>`)}">
        <line x1="${f1(x(t0))}" x2="${f1(x(t1))}" y1="${yB}" y2="${yB}" stroke="var(--img)" stroke-width="6" stroke-linecap="round"/>
        <circle cx="${f1(x(t0))}" cy="${yB}" r="5" fill="var(--card)" stroke="var(--img)" stroke-width="2"/>
        <text class="lbl" x="${f1(x(t0) - 9)}" y="${yB + 3.5}" text-anchor="end">${T("May", "may")} ${SPL.num(t0, 1)}</text>
        <text class="lbl lbl-ink" x="${f1(x(t1) + 9)}" y="${yB + 3.5}">${T("Nov", "nov")} <tspan class="val">${SPL.num(t1, 1)}</tspan></text>
        <rect x="${f1(x(t0) - 6)}" y="${yB - 12}" width="${f1(x(t1) - x(t0) + 12)}" height="24" fill="transparent"/></g>`;
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <g class="ax">${grid}</g>
      <text class="lbl-strong" x="0" y="14">${esc(T("Five houses, 19–31 July", "Cinco consultoras, 19–31 de julio"))}</text>
      ${spanA}${dots}
      <text class="lbl-strong" x="0" y="${yB - 26}">${esc(T("The trend, six months", "La tendencia, seis meses"))}</text>
      ${trendBar}
    </svg>`;
    wireTips(host);
  }

  /* ── The same house, asked again ────────────────────────────────── */

  function drawAgain() {
    const host = $("#again-fig");
    host.innerHTML = `<div class="am-multiples">${D.withinHouse.map((r, i) =>
      `<div class="am-multiple"><h4>${sw(r.kind)}${esc(house(r.house))}</h4><p class="am-scope">${esc(KIND[r.kind].long())} · ${pts(r.dShare)}</p><div data-mult="${i}"></div></div>`).join("")}</div>`;
    D.withinHouse.forEach((r, i) => {
      const el = $(`[data-mult="${i}"]`, host);
      const W = width(el), H = 150;
      const m = { l: 24, r: 10, t: 18, b: 20 };
      const x = lin(ts(DOMAIN[0]), ts(DOMAIN[1]), m.l, W - m.r);
      const y = lin(30, 52, H - m.b, m.t);
      const ps = r.polls.map((id) => D.byId.get(id));
      const hex = KIND[r.kind].hex;
      const grid = [30, 40, 50].map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 5}" y="${f1(y(v) + 3.5)}" text-anchor="end">${v}</text>`).join("");
      const path = `<polyline points="${ps.map((p) => `${f1(x(p.t))},${f1(y(p.share))}`).join(" ")}" fill="none" stroke="${hex}" stroke-width="2"/>`;
      const dots = ps.map((p, j) => `<g data-tip="p${p.id}">
        <circle cx="${f1(x(p.t))}" cy="${f1(y(p.share))}" r="4.5" fill="${p.approx ? "var(--card)" : hex}" stroke="${p.approx ? hex : "var(--card)"}" stroke-width="2"/>
        <text class="val" x="${f1(x(p.t))}" y="${f1(y(p.share) - 9)}" text-anchor="${j === 0 ? "start" : j === ps.length - 1 ? "end" : "middle"}">${SPL.num(p.share, 1)}</text>
        <circle cx="${f1(x(p.t))}" cy="${f1(y(p.share))}" r="12" fill="transparent"/></g>`).join("");
      // The trend behind, faint, so the house's own line reads against it.
      const tr = D.trend[r.kind];
      const ghost = `<polyline points="${tr.map((p) => `${f1(x(p.t))},${f1(y(p.v))}`).join(" ")}" fill="none" stroke="${hex}" stroke-width="1.25" stroke-dasharray="3 3" opacity="0.45"/>`;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        <g class="ax">${grid}</g>${monthTicks(x, H - m.b, H - m.b, true)}${ghost}${path}${dots}</svg>`;
    });
    host.insertAdjacentHTML("beforeend", `<ul class="am-fig-key" style="margin:12px 0 0">
      <li><svg width="22" height="6" aria-hidden="true"><line x1="0" x2="22" y1="3" y2="3" stroke="var(--ink-2)" stroke-width="2"/></svg>${T("The house, poll to poll", "La consultora, encuesta a encuesta")}</li>
      <li><svg width="22" height="6" aria-hidden="true"><line x1="0" x2="22" y1="3" y2="3" stroke="var(--ink-2)" stroke-width="1.25" stroke-dasharray="3 3"/></svg>${T("The trend, all houses", "La tendencia, todas las consultoras")}</li></ul>`);
    wireTips(host);
  }

  /* ── The man and the government ─────────────────────────────────── */

  function drawMan() {
    const host = $("#man-fig");
    const W = width(host) - 36;
    const rows = [];
    D.sameSurvey.forEach((s) => {
      const a = D.byId.get(s.imagen), b = D.byId.get(s.aprobacion);
      rows.push({ label: `${house(s.house)}`, sub: T("same survey", "misma encuesta") + " · " + (a.approx ? SPL.date(a.start, { month: "long" }) : fieldTxt(a)), img: a.share, apr: b.share, ti: `p${a.id}`, ta: `p${b.id}` });
    });
    ["2026-05-15", "2026-08-15", "2026-10-05"].forEach((iso) => {
      const a = trendAt("imagen", ts(iso)).v, b = trendAt("aprobacion", ts(iso)).v;
      rows.push({ label: T("Trend, all houses", "Tendencia, todas"), sub: dayY(iso), img: a, apr: b, trend: true });
    });
    const labW = Math.min(170, W * 0.36);
    const x = lin(30, 52, labW, W - 16);
    const rowH = 40, top = 10, H = top + rows.length * rowH + 22;
    const grid = [30, 35, 40, 45, 50].map((v) => `<line x1="${f1(x(v))}" x2="${f1(x(v))}" y1="${top}" y2="${H - 20}"/><text x="${f1(x(v))}" y="${H - 6}" text-anchor="middle">${v}</text>`).join("");
    const body = rows.map((r, i) => {
      const yy = top + i * rowH + rowH / 2;
      const sep = i === D.sameSurvey.length ? `<line x1="0" x2="${W}" y1="${top + i * rowH}" y2="${top + i * rowH}" stroke="var(--edge-2)"/>` : "";
      const tipI = r.ti ? `data-tip="${r.ti}"` : "";
      const tipA = r.ta ? `data-tip="${r.ta}"` : "";
      const lo = Math.min(r.img, r.apr), hi = Math.max(r.img, r.apr);
      return `${sep}
        <text class="lbl lbl-ink" x="0" y="${yy - 2}" style="font-weight:${r.trend ? 500 : 650}">${esc(r.label)}</text>
        <text class="lbl" x="0" y="${yy + 11}" style="font-size:9.5px">${esc(r.sub)}</text>
        <line x1="${f1(x(lo))}" x2="${f1(x(hi))}" y1="${yy}" y2="${yy}" stroke="var(--edge-2)" stroke-width="3" stroke-linecap="round"/>
        <g ${tipI}><circle cx="${f1(x(r.img))}" cy="${yy}" r="${r.trend ? 4.5 : 6}" fill="${r.trend ? "var(--card)" : "var(--img)"}" stroke="${r.trend ? "var(--img)" : "var(--card)"}" stroke-width="2"/><circle cx="${f1(x(r.img))}" cy="${yy}" r="12" fill="transparent"/></g>
        <g ${tipA}><circle cx="${f1(x(r.apr))}" cy="${yy}" r="${r.trend ? 4.5 : 6}" fill="${r.trend ? "var(--card)" : "var(--apr)"}" stroke="${r.trend ? "var(--apr)" : "var(--card)"}" stroke-width="2"/><circle cx="${f1(x(r.apr))}" cy="${yy}" r="12" fill="transparent"/></g>
        ${(() => {
          // Right of the pair when it fits, left of it when it does not.
          const txt = `${pts(r.apr - r.img)} ${T("approval vs image", "aprobación vs. imagen")}`;
          const fits = x(hi) + 10 + txt.length * 5.6 < W;
          return `<text class="val" x="${f1(fits ? x(hi) + 10 : x(lo) - 10)}" y="${yy + 3.5}" text-anchor="${fits ? "start" : "end"}">${esc(txt)}</text>`;
        })()}`;
    }).join("");
    host.innerHTML = `<ul class="am-fig-key">
        <li>${sw("imagen", true)}${T("Image", "Imagen")}</li><li>${sw("aprobacion", true)}${T("Approval", "Aprobación")}</li>
        <li><span class="sw sw-dot" style="--c:var(--card);border:2px solid var(--ink-2);width:10px;height:10px"></span>${T("hollow: trend", "hueco: tendencia")}</li></ul>
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="ax">${grid}</g>${body}</svg>`;
    wireTips(host);
  }

  /* ── An independent gauge ───────────────────────────────────────── */

  function drawGauge(ext) {
    const host = $("#gauge-fig");
    const W = width(host) - 36, H = 230;
    const m = { l: 34, r: 60, t: 18, b: 24 };
    const ptsAll = ext.points.filter((p) => p.date >= "2025-10-01");
    const x = lin(ts("2025-10-01"), ts(DOMAIN[1]), m.l, W - m.r);
    const vs = ptsAll.map((p) => p.v);
    const lo = Math.floor(Math.min(...vs) * 4) / 4 - 0.25, hi = Math.ceil(Math.max(...vs) * 4) / 4 + 0.25;
    const y = lin(lo, hi, H - m.b, m.t);
    const ticks = [];
    for (let v = Math.ceil(lo * 4) / 4; v <= hi + 1e-9; v += 0.25) ticks.push(v);
    const grid = ticks.filter((_, i) => i % 2 === 0).map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 6}" y="${f1(y(v) + 3.5)}" text-anchor="end">${SPL.num(v, 2)}</text>`).join("");
    const months = [];
    for (let i = 0; i < 14; i++) {
      const dt = new Date(Date.UTC(2025, 9 + i, 1));
      const iso = dt.toISOString().slice(0, 10);
      if (ts(iso) > ts(DOMAIN[1])) break;
      months.push(`<text x="${f1(x(ts(iso) + 14 * DAY))}" y="${H - 6}" text-anchor="middle">${esc(SPL.date(iso, { month: "narrow" }))}</text>`);
    }
    const winR = `<rect x="${f1(x(ts(DOMAIN[0])))}" y="${m.t}" width="${f1(x(ts("2026-11-01")) - x(ts(DOMAIN[0])))}" height="${H - m.b - m.t}" fill="rgba(21,24,29,0.045)"/>
      <text class="lbl" x="${f1(x(ts(DOMAIN[0])) + 6)}" y="${m.t + 12}">${esc(T("the polls' window", "el periodo de las encuestas"))}</text>`;
    const line = `<polyline points="${ptsAll.map((p) => `${f1(x(ts(p.date)))},${f1(y(p.v))}`).join(" ")}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
    const dots = ptsAll.map((p) => `<g data-tip="h${encodeURIComponent(`<span class="k">${esc(L(ext.name))}</span><h5>${esc(SPL.date(p.date, { month: "long", year: "numeric" }))}</h5><table><tr><td>${T("Value", "Valor")}</td><td>${SPL.num(p.v, 2)}</td></tr>${p.d != null ? `<tr><td>${T("vs previous month", "vs. mes anterior")}</td><td>${SPL.signed(p.d, 1)}%</td></tr>` : ""}</table>`)}">
        <circle cx="${f1(x(ts(p.date)))}" cy="${f1(y(p.v))}" r="4" fill="var(--ink)" stroke="var(--card)" stroke-width="2"/>
        <circle cx="${f1(x(ts(p.date)))}" cy="${f1(y(p.v))}" r="11" fill="transparent"/></g>`).join("");
    const last = ptsAll[ptsAll.length - 1];
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      ${winR}<g class="ax">${grid}${months.join("")}</g>${line}${dots}
      <text class="lbl-strong" x="${f1(x(ts(last.date)) + 8)}" y="${f1(y(last.v) + 4)}">${SPL.num(last.v, 2)}</text>
    </svg>
    ${ext.source ? `<p class="am-scope" style="margin-top:8px">${T("Source", "Fuente")}: <a href="${esc(ext.source.url)}" target="_blank" rel="noopener noreferrer" style="border-bottom:1px solid var(--edge-2)">${esc(ext.source.label)}</a></p>` : ""}`;
    wireTips(host);
  }
})();
