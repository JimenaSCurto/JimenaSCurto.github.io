/* ──────────────────────────────────────────────────────────────────
   The vote, month by month.

   Reads data/argentina/voto.json (build/voto_snapshot.py, in the Reading
   Argentine Politics folder) and draws the whole page.

   The spine is chronology, from the October 2025 midterm to the last
   poll of November 2026. The stage holds the race: La Libertad Avanza
   and Peronism as shares of the decided, each poll a dot on the middle
   day of its fieldwork, a trend through each with its 80% band, the
   midterm result as a reference, and the news as numbered pins. Under
   it, on the same time axis and a scale of its own, the margin between
   them. The months scroll past; the one being read lights its window.

   Shares of the DECIDED: a bloc's figure over the sum of every party
   option. Houses keep from 3% to over a third of respondents undecided,
   so raw figures cannot be compared across them. Raw figures are kept
   in the tooltips and the tables.

   Headings and decks are written from the snapshot.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const DATA = "../data/argentina/voto.json";
  const SPL = window.SPL;
  const T = (en, es) => SPL.t(en, es);
  const L = (v) => SPL.L(v);
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];

  const DOMAIN = ["2025-10-12", "2026-11-25"];
  const YDOM = [25, 57];
  const PARTY = {
    lla: { hex: "#7a4fc0", sw: "sw-lla", name: () => "La Libertad Avanza", short: () => "LLA" },
    per: { hex: "#1f8fd0", sw: "sw-per", name: () => T("Peronism", "Peronismo"), short: () => T("Peronism", "Peronismo") },
  };
  const BLOC = {
    lla: () => "La Libertad Avanza", per: () => T("Peronism", "Peronismo"), pro: () => "PRO",
    izq: () => T("Left", "Izquierda"), pu: () => "Provincias Unidas", ucr: () => "UCR", otros: () => T("Others", "Otros"),
  };

  let D = null;
  let chapterOn = 0;

  fetch(DATA)
    .then((r) => { if (!r.ok) throw new Error(r.status + " " + DATA); return r.json(); })
    .then((d) => { D = prepare(d); paint(); })
    .catch((e) => {
      console.error("ar-voto:", e);
      $("#am").insertAdjacentHTML("beforeend",
        `<p class="am-fail">${T("This reading could not load its data", "Esta lectura no ha podido cargar sus datos")} (<code>data/argentina/voto.json</code>).</p>`);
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
    d.polls.forEach((p) => { if (p.date) { p.t = ts(p.date); p.t0 = ts(p.start); p.t1 = ts(p.end); } });
    d.tp = d.polls.filter((p) => p.inTrend);
    d.byId = new Map(d.polls.map((p) => [p.id, p]));
    Object.values(d.trend).forEach((tr) => tr.forEach((x) => { x.t = ts(x.date); }));
    d.events = (d.events || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    let n = 0;
    d.events.forEach((e) => { e.t = ts(e.date); e.n = e.pin !== false && e.t >= ts(DOMAIN[0]) && e.t <= ts(DOMAIN[1]) ? ++n : 0; });
    d.pins = d.events.filter((e) => e.n);
    d.ref = (d.refs || [])[0];
    if (d.ref) d.ref.t = ts(d.ref.date);
    return d;
  }

  function at(k, t) {
    const tr = D.trend[k];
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
  const t0 = () => D.trend.gap[0].t;
  const t1 = () => D.trend.gap[D.trend.gap.length - 1].t;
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
  const sw = (k, dot) => `<span class="sw ${dot ? "sw-dot " : ""}${PARTY[k] ? PARTY[k].sw : "sw-ink"}" aria-hidden="true"></span>`;
  const house = (h) => h.replace("Observatorio de Psicología Social Aplicada (UBA)", "OPSA (UBA)").replace("Consultora ", "")
    .replace("D'Alessio IROL y Berensztein", "D'Alessio-Berensztein").replace("Hugo Haime & Asociados", "Haime");
  const fieldTxt = (p) => !p.start ? T("undated", "sin fecha") : p.approx ? T(`${mon(p.start)} (month only)`, `${mon(p.start)} (solo el mes)`)
    : (p.start === p.end ? day(p.start) : `${day(p.start)} – ${day(p.end)}`);
  const lead = (g, d) => (Math.abs(g) < 0.05 ? T("level", "empate")
    : g > 0 ? T(`LLA +${SPL.num(g, d == null ? 1 : d)}`, `LLA +${SPL.num(g, d == null ? 1 : d)}`)
      : T(`Peronism +${SPL.num(-g, d == null ? 1 : d)}`, `Peronismo +${SPL.num(-g, d == null ? 1 : d)}`));

  /* ── Chapters ───────────────────────────────────────────────────── */

  const CHAPTERS = [
    { key: "summer", from: "2025-10-12", to: "2026-02-28",
      when: () => T("The midterm and the summer", "Las legislativas y el verano"),
      head: () => T("The year opened with the lead the midterm gave him", "El año arrancó con la ventaja que le dieron las legislativas"),
      body: (s) => {
        const r = D.ref;
        return [
          T(`On 26 October 2025 La Libertad Avanza took <b>${pct(r.lla)}</b> of the national vote to Peronism's <b>${pct(r.per)}</b>: a lead of <b>${SPL.num(r.lla - r.per, 1)}</b> points.`,
            `El 26 de octubre de 2025 La Libertad Avanza obtuvo el <b>${pct(r.lla)}</b> del voto nacional frente al <b>${pct(r.per)}</b> del peronismo: una ventaja de <b>${SPL.num(r.lla - r.per, 1)}</b> puntos.`),
          T(`The record has no national polls until February, and only <b>${s.n}</b> that month. It puts the lead among the decided at about <b>${SPL.num(s.gapStart, 0)}</b> points, about where the election left it. One poll is one house's view; the band around it is wide, and the trend only steadies once March brings more.`,
            `El registro no tiene encuestas nacionales hasta febrero, y solo <b>${s.n}</b> ese mes. Sitúa la ventaja entre los que se definen en unos <b>${SPL.num(s.gapStart, 0)}</b> puntos, más o menos donde la dejó la elección. Una encuesta es la mirada de una consultora; la banda que la rodea es ancha, y la tendencia solo se asienta cuando marzo trae más.`),
        ];
      } },
    { key: "april", from: "2026-03-01", to: "2026-05-15",
      when: () => T("March to mid-May", "De marzo a mediados de mayo"),
      head: () => T("In ten weeks of spring scandal, the lead evaporated", "En diez semanas de escándalo primaveral, la ventaja se evaporó"),
      body: (s) => [
        T(`The margin fell from <b>${pts(s.gapStart)}</b> to <b>${pts(s.gapEnd)}</b>. Look at which line moved: La Libertad Avanza went from <b>${pct(s.llaStart)}</b> to <b>${pct(s.llaEnd)}</b> of the decided, while Peronism went from <b>${pct(s.perStart)}</b> to <b>${pct(s.perEnd)}</b>. The lead was not taken; it was lost.`,
          `El margen cayó de <b>${pts(s.gapStart)}</b> a <b>${pts(s.gapEnd)}</b>. Basta ver qué línea se movió: La Libertad Avanza pasó del <b>${pct(s.llaStart)}</b> al <b>${pct(s.llaEnd)}</b> de los que se definen, mientras el peronismo pasó del <b>${pct(s.perStart)}</b> al <b>${pct(s.perEnd)}</b>. La ventaja no se la quitaron; la perdió.`),
        T(`Where did those votes go? Not to Peronism. The Left rose from <b>${pct(s.izqStart)}</b> to <b>${pct(s.izqEnd)}</b> and PRO from <b>${pct(s.proStart)}</b> to <b>${pct(s.proEnd)}</b> in the same weeks.`,
          `¿Adónde fueron esos votos? No al peronismo. La izquierda subió del <b>${pct(s.izqStart)}</b> al <b>${pct(s.izqEnd)}</b> y el PRO del <b>${pct(s.proStart)}</b> al <b>${pct(s.proEnd)}</b> en esas mismas semanas.`),
      ] },
    { key: "winter", from: "2026-05-16", to: "2026-08-15",
      when: () => T("Mid-May to mid-August", "De mediados de mayo a mediados de agosto"),
      head: () => T("Then a dead heat, with a thin edge that never left the margin", "Después, un empate técnico, con una ventaja mínima que nunca salió del margen"),
      body: (s) => [
        T(`The densest stretch of the record: <b>${s.n}</b> polls from <b>${s.houses}</b> houses. The margin stayed between <b>${pts(s.gapMin)}</b> and <b>${pts(s.gapMax)}</b> for three months, and its band touched zero at the start.`,
          `El tramo más denso del registro: <b>${s.n}</b> encuestas de <b>${s.houses}</b> consultoras. El margen se mantuvo entre <b>${pts(s.gapMin)}</b> y <b>${pts(s.gapMax)}</b> durante tres meses, y su banda tocó el cero al principio.`),
        T(`Nothing the news threw at it moved it: not a Cabinet Chief's resignation, not a lost World Cup final. The one thing growing was PRO, which reached <b>${pct(s.proMax)}</b> of the decided in July, its best of the year.`,
          `Nada de lo que trajeron las noticias lo movió: ni la dimisión de un jefe de Gabinete ni una final del Mundial perdida. Lo único que crecía era el PRO, que llegó al <b>${pct(s.proMax)}</b> de los que se definen en julio, su mejor nivel del año.`),
      ] },
    { key: "spring", from: "2026-08-16", to: "2026-10-20",
      when: () => T("Late August to October", "De fines de agosto a octubre"),
      head: () => T("PRO slid, and its voters did not go where the pact pointed", "El PRO cayó, y sus votantes no fueron adonde apuntaba el pacto"),
      body: (s) => [
        T(`After its July peak PRO fell from <b>${pct(s.proStart)}</b> to <b>${pct(s.proEnd)}</b> of the decided, and a pact with La Libertad Avanza was reported on 28 August. Yet La Libertad Avanza ended the window at <b>${pct(s.llaEnd)}</b>, against <b>${pct(s.llaStart)}</b> at its start. Peronism rose, from <b>${pct(s.perStart)}</b> to <b>${pct(s.perEnd)}</b>.`,
          `Tras su pico de julio, el PRO cayó del <b>${pct(s.proStart)}</b> al <b>${pct(s.proEnd)}</b> de los que se definen, y el 28 de agosto se conoció un pacto con La Libertad Avanza. Aun así, La Libertad Avanza cerró el periodo en el <b>${pct(s.llaEnd)}</b>, frente al <b>${pct(s.llaStart)}</b> del principio. El peronismo subió, del <b>${pct(s.perStart)}</b> al <b>${pct(s.perEnd)}</b>.`),
        T(`September also brought the worst unemployment and poverty figures of the term. If they left a mark, it is that slow Peronist climb.`,
          `Septiembre trajo además las peores cifras de desempleo y pobreza del mandato. Si dejaron huella, es esa lenta subida peronista.`),
      ] },
    { key: "november", from: "2026-10-21", to: "2026-11-25",
      when: () => T("Late October to November", "De fines de octubre a noviembre"),
      head: () => T("The record closes with the race inside the margin", "El registro cierra con la carrera dentro del margen"),
      body: (s) => [
        T(`The last polls in the record were in the field in mid-November. The margin ends at <b>${pts(s.gapEnd)}</b>, and its 80% band runs from <b>${pts(s.gapLo)}</b> to <b>${pts(s.gapHi)}</b>: on this record, nobody can say who is ahead.`,
          `Las últimas encuestas del registro se hicieron a mediados de noviembre. El margen termina en <b>${pts(s.gapEnd)}</b>, y su banda al 80 % va de <b>${pts(s.gapLo)}</b> a <b>${pts(s.gapHi)}</b>: con este registro, nadie puede decir quién va delante.`),
        T(`A year earlier the midterm had given La Libertad Avanza <b>${SPL.num(D.ref.lla - D.ref.per, 1)}</b> points. Read against that, the year's story is not a Peronist recovery; Peronism is about where it was. It is a lead that went in one spring and never came back.`,
          `Un año antes, las legislativas habían dado a La Libertad Avanza <b>${SPL.num(D.ref.lla - D.ref.per, 1)}</b> puntos. Leída frente a eso, la historia del año no es una recuperación peronista; el peronismo está más o menos donde estaba. Es una ventaja que se fue en una primavera y no volvió.`),
      ] },
  ];

  function chapterStats(ch) {
    const a = ts(ch.from), b = ts(ch.to);
    const ps = D.tp.filter((p) => p.t >= a && p.t <= b);
    const A = clampT(a), B = clampT(b);
    const s = { n: ps.length, houses: new Set(ps.map((p) => p.house)).size };
    ["lla", "per", "pro", "izq", "pu", "gap"].forEach((k) => {
      s[k + "Start"] = at(k, A).v;
      s[k + "End"] = at(k, B).v;
    });
    const inWin = D.trend.gap.filter((x) => x.t >= A && x.t <= B);
    s.gapMin = Math.min(...inWin.map((x) => x.v));
    s.gapMax = Math.max(...inWin.map((x) => x.v));
    s.gapLo = at("gap", B).lo;
    s.gapHi = at("gap", B).hi;
    s.proMax = Math.max(...D.trend.pro.filter((x) => x.t >= A && x.t <= B).map((x) => x.v));
    s.events = D.events.filter((e) => e.chapter === ch.key);
    return s;
  }

  /* ── Paint ──────────────────────────────────────────────────────── */

  function paint() {
    const c = D.meta.counts;
    const r = D.ref;
    $("#am-lede").innerHTML = T(
      `At the October 2025 midterms La Libertad Avanza beat Peronism by <b>${SPL.num(r.lla - r.per, 0)}</b> points. The polls of 2026 show that lead carried into the summer, gone within ten weeks of spring scandal, and never recovered: from May to November the race sat inside the margin, a thin edge for Milei's party that the polls cannot tell from a tie. The record: <b>${c.polls}</b> national polls from <b>${c.houses}</b> houses, as compiled by encuestas-argentinas.com, read in the order they were taken and set against the news.`,
      `En las legislativas de octubre de 2025, La Libertad Avanza ganó al peronismo por <b>${SPL.num(r.lla - r.per, 0)}</b> puntos. Las encuestas de 2026 muestran esa ventaja sostenida en el verano, perdida en diez semanas de escándalo primaveral y nunca recuperada: de mayo a noviembre la carrera estuvo dentro del margen, con una ventaja mínima para el partido de Milei que las encuestas no pueden distinguir de un empate. El registro: <b>${c.polls}</b> encuestas nacionales de <b>${c.houses}</b> consultoras, según la recopilación de encuestas-argentinas.com, leídas en el orden en que se hicieron y contrastadas con las noticias.`);

    $("#am-key").innerHTML = ["lla", "per"].map((k) => `<li>${sw(k)}<b>${esc(PARTY[k].name())}</b></li>`).join("") +
      `<li><span>${T("Every other bloc in ink, in its own panel further down", "Los demás bloques en tinta, cada uno en su panel, más abajo")}</span></li>`;

    $("#am-stage-h").textContent = T("A midterm lead lost in spring, and a race inside the margin since", "Una ventaja de las legislativas perdida en primavera, y una carrera dentro del margen desde entonces");
    $("#am-stage-scope").textContent = T(
      "Share of the decided · each dot a poll, each line the trend, its band 80% · diamonds: the October 2025 result · numbered pins: the news · below: the margin",
      "Proporción de los que se definen · cada punto una encuesta, cada línea la tendencia, su banda al 80 % · rombos: el resultado de octubre de 2025 · chinchetas numeradas: las noticias · abajo: el margen");

    $("#am-months").innerHTML = CHAPTERS.map((ch, i) => {
      const s = chapterStats(ch);
      return `
        <article class="am-month${i === chapterOn ? " is-on" : ""}" data-ch="${i}">
          <p class="am-when">${esc(ch.when())} · ${SPL.num(s.n, 0)} ${s.n === 1 ? T("poll", "encuesta") : T("polls", "encuestas")}</p>
          <h3>${esc(ch.head(s))}</h3>
          ${ch.body(s).map((p) => `<p>${p}</p>`).join("")}
          ${monthFacts(s)}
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
    const item = (k, label, v, sub) => `<li><i>${k ? sw(k) : ""}${esc(label)}</i><b>${v}</b><small>${sub}</small></li>`;
    return `<ul class="am-facts">
      ${item("lla", "LLA", pct(s.llaEnd), `${T("end of window", "al cierre")} · ${pts(s.llaEnd - s.llaStart)}`)}
      ${item("per", PARTY.per.short(), pct(s.perEnd), `${T("end of window", "al cierre")} · ${pts(s.perEnd - s.perStart)}`)}
      ${item("", T("Margin", "Margen"), esc(lead(s.gapEnd)), `${T("was", "era")} ${esc(lead(s.gapStart))}`)}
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
    const c = D.meta.counts;
    $("#am-close-h").textContent = T("Why the margin, and not any one poll, is the finding", "Por qué el hallazgo es el margen y no una encuesta concreta");
    $("#am-close-p").textContent = T(
      "Eighteen houses, asking the same question in different ways, reach different answers. Four checks follow: how far each house leans, what the same house found as the months went by, how many people each one leaves undecided, and what the smaller blocs did while the two big ones stood still.",
      "Dieciocho consultoras, con la misma pregunta hecha de maneras distintas, llegan a respuestas distintas. Siguen cuatro comprobaciones: cuánto se inclina cada consultora, qué encontró la misma consultora con el paso de los meses, cuántos indecisos deja cada una y qué hicieron los bloques menores mientras los dos grandes no se movían.");

    // Lean.
    const gl = D.gapLean;
    const hs = Object.keys(gl).sort((a, b) => gl[a] - gl[b]);
    const sinceMay = D.trend.gap.filter((x) => x.date >= "2026-05-01").map((x) => x.v);
    const movedMay = Math.max(...sinceMay) - Math.min(...sinceMay);
    $("#lean-h").textContent = T(
      `Which house you read moves the margin by up to ${SPL.num(c.gapLeanSpread, 0)} points`,
      `Según qué consultora se lea, el margen se mueve hasta ${SPL.num(c.gapLeanSpread, 0)} puntos`);
    $("#lean-scope").textContent = T("Each house's estimated lean on the margin, against the trend · points, LLA minus Peronism", "Inclinación estimada de cada consultora sobre el margen, frente a la tendencia · puntos, LLA menos peronismo");
    $("#lean-text").innerHTML = `
      <p>${T(`${esc(house(hs[hs.length - 1]))} and ${esc(house(hs[hs.length - 2]))} put La Libertad Avanza <b>${SPL.num(gl[hs[hs.length - 1]], 0)}</b> and <b>${SPL.num(gl[hs[hs.length - 2]], 0)}</b> points further ahead than the trend; ${esc(house(hs[0]))} and ${esc(house(hs[1]))} put Peronism <b>${SPL.num(-gl[hs[0]], 0)}</b> and <b>${SPL.num(-gl[hs[1]], 0)}</b> further ahead. Since May, the trend itself has moved <b>${SPL.num(movedMay, 0)}</b>.`,
        `${esc(house(hs[hs.length - 1]))} y ${esc(house(hs[hs.length - 2]))} sitúan a La Libertad Avanza <b>${SPL.num(gl[hs[hs.length - 1]], 0)}</b> y <b>${SPL.num(gl[hs[hs.length - 2]], 0)}</b> puntos más adelante que la tendencia; ${esc(house(hs[0]))} y ${esc(house(hs[1]))} sitúan al peronismo <b>${SPL.num(-gl[hs[0]], 0)}</b> y <b>${SPL.num(-gl[hs[1]], 0)}</b> más adelante. Desde mayo, la propia tendencia se ha movido <b>${SPL.num(movedMay, 0)}</b>.`)}</p>
      <p>${T("So a headline saying one party leads usually says which house was polled. The trend takes each house's lean out before it draws the line; a house that published once is shrunk toward the middle, because one poll cannot tell a lean from a bad week. A lean is relative to the average house, not to the truth: no election has been held since to say which house was right.",
        "Así que un titular que dice que un partido va delante suele estar diciendo qué consultora se publicó. La tendencia descuenta la inclinación de cada consultora antes de trazar la línea; la de una consultora con una sola publicación se encoge hacia el centro, porque una encuesta no basta para distinguir una inclinación de una mala semana. Una inclinación es relativa a la consultora media, no a la verdad: no ha habido elecciones desde entonces que digan cuál acertó.")}</p>`;

    // The same house, asked again.
    const wh = D.withinHouse;
    const early = wh.filter((r) => r.first < "2026-04-15"), late = wh.filter((r) => r.first >= "2026-04-15");
    const avg = (xs) => xs.reduce((n, x) => n + x, 0) / (xs.length || 1);
    $("#again-h").textContent = T(
      `Houses that polled before April watched the lead fall; houses that started later found a flat race`,
      `Las consultoras que encuestaron antes de abril vieron caer la ventaja; las que empezaron después encontraron una carrera plana`);
    $("#again-scope").textContent = T(`The ${wh.length} houses with three or more polls · the margin, each house against itself`, `Las ${wh.length} consultoras con tres o más encuestas · el margen, cada una frente a sí misma`);
    $("#again-text").innerHTML = `
      <p>${T(`A house compared with itself carries no lean, so this is the cleanest evidence of movement in the record. The <b>${early.length}</b> houses whose first poll came before mid-April saw the margin move <b>${pts(avg(early.map((r) => r.dGap)))}</b> on average by their last; the <b>${late.length}</b> that started later, <b>${pts(avg(late.map((r) => r.dGap)))}</b>.`,
        `Una consultora comparada consigo misma no arrastra inclinación, así que esta es la prueba de movimiento más limpia del registro. Las <b>${early.length}</b> consultoras cuya primera encuesta fue antes de mediados de abril vieron moverse el margen <b>${pts(avg(early.map((r) => r.dGap)))}</b> de media hasta la última; las <b>${late.length}</b> que empezaron después, <b>${pts(avg(late.map((r) => r.dGap)))}</b>.`)}</p>
      <p>${T("Isasi-Burdman, which leans furthest towards Milei's party, shows it plainest: a lead of nearly thirty points in March, about fifteen by August. Its level is its own; its fall is everyone's.",
        "Isasi-Burdman, la que más se inclina hacia el partido de Milei, lo muestra con más claridad: una ventaja de casi treinta puntos en marzo, unos quince en agosto. Su nivel es suyo; su caída es la de todos.")}</p>`;

    // Undecided.
    const byH = {};
    D.tp.forEach((p) => { (byH[p.house] = byH[p.house] || []).push(p.und); });
    const meds = Object.entries(byH).map(([h, v]) => [h, median(v)]).sort((a, b) => a[1] - b[1]);
    $("#undecided-h").textContent = T(
      `Between ${SPL.num(c.undMin, 0)}% and ${SPL.num(c.undMax, 0)}% of respondents name no party, and the house decides most of it`,
      `Entre el ${SPL.num(c.undMin, 0)} % y el ${SPL.num(c.undMax, 0)} % de los encuestados no nombra ningún partido, y lo decide sobre todo la consultora`);
    $("#undecided-scope").textContent = T("Don't know, blank, won't vote, prefer not to say · every poll, by house", "No sabe, en blanco, no votará, prefiere no responder · cada encuesta, por consultora");
    $("#undecided-text").innerHTML = `
      <p>${T(`${esc(house(meds[0][0]))} keeps a median <b>${pct(meds[0][1], 0)}</b> undecided; ${esc(house(meds[meds.length - 1][0]))}, <b>${pct(meds[meds.length - 1][1], 0)}</b>. That is a choice of method (how hard the house pushes for an answer, whether it offers a blank vote), not a fact about Argentina.`,
        `${esc(house(meds[0][0]))} mantiene una mediana del <b>${pct(meds[0][1], 0)}</b> de indecisos; ${esc(house(meds[meds.length - 1][0]))}, del <b>${pct(meds[meds.length - 1][1], 0)}</b>. Es una decisión de método (cuánto insiste la consultora en obtener una respuesta, si ofrece el voto en blanco), no un dato sobre Argentina.`)}</p>
      <p>${T("Read raw, a house with many undecided shows both big parties low. That is why every figure on this page is a share of the decided: the part of the answer every house measures the same way.",
        "Leída en bruto, una consultora con muchos indecisos muestra bajos a los dos grandes partidos. Por eso cada cifra de esta página es una proporción de los que se definen: la parte de la respuesta que todas las consultoras miden igual.")}</p>`;

    // The rest of the field.
    const proPeak = D.trend.pro.reduce((m, x) => (x.v > m.v ? x : m), D.trend.pro[0]);
    const proEnd = D.trend.pro[D.trend.pro.length - 1];
    const izqPeak = D.trend.izq.reduce((m, x) => (x.v > m.v ? x : m), D.trend.izq[0]);
    const sc = (D.scenarios || []).find((x) => x.house === "Isasi-Burdman");
    const proStart = D.trend.pro[0].v;
    const grew = proPeak.v / proStart, lost = Math.round(100 * (proPeak.v - proEnd.v) / proPeak.v);
    const grewEn = grew >= 2.5 ? "nearly tripled" : grew >= 1.8 ? "doubled" : "grew";
    const grewEs = grew >= 2.5 ? "casi se triplicó" : grew >= 1.8 ? "se duplicó" : "creció";
    $("#field-h").textContent = T(
      `PRO ${grewEn} into ${mon(proPeak.date)}, then lost ${lost}% of it`,
      `El PRO ${grewEs} hasta ${mon(proPeak.date)} y luego perdió el ${lost} % de lo ganado`);
    $("#field-scope").textContent = T("The smaller blocs, share of the decided · each panel its own bloc, the same time axis", "Los bloques menores, proporción de los que se definen · cada panel un bloque, el mismo eje temporal");
    $("#field-text").innerHTML = `
      <p>${T(`PRO peaked at <b>${pct(proPeak.v)}</b> in ${esc(mon(proPeak.date))} and ended at <b>${pct(proEnd.v)}</b>. The Left peaked at <b>${pct(izqPeak.v)}</b> in ${esc(mon(izqPeak.date))}, right after the spring scandal, and has held most of it. Provincias Unidas never left the 2–4% band.`,
        `El PRO tocó techo en el <b>${pct(proPeak.v)}</b> en ${esc(mon(proPeak.date))} y terminó en el <b>${pct(proEnd.v)}</b>. La izquierda tocó techo en el <b>${pct(izqPeak.v)}</b> en ${esc(mon(izqPeak.date))}, justo después del escándalo de primavera, y ha conservado la mayor parte. Provincias Unidas nunca salió de la franja del 2–4 %.`)}</p>
      ${sc ? `<p>${T(`One house tested a ballot without PRO. In Isasi-Burdman's July poll, PRO's <b>${SPL.num(sc.proRaw, 0)}</b> points split: <b>${SPL.num(sc.delta.lla || 0, 0)}</b> to La Libertad Avanza, <b>${SPL.num(sc.delta.izq || 0, 0)}</b> to the Left, <b>${SPL.num(sc.delta.otros || 0, 0)}</b> to others, <b>${SPL.num(sc.undDelta || 0, 0)}</b> to the undecided, and <b>${SPL.num(Math.max(0, sc.delta.per || 0), 0)}</b> to Peronism. One poll, but it says a pact could not deliver PRO's voters whole.`,
        `Una consultora probó una papeleta sin el PRO. En la encuesta de julio de Isasi-Burdman, los <b>${SPL.num(sc.proRaw, 0)}</b> puntos del PRO se repartieron así: <b>${SPL.num(sc.delta.lla || 0, 0)}</b> para La Libertad Avanza, <b>${SPL.num(sc.delta.izq || 0, 0)}</b> para la izquierda, <b>${SPL.num(sc.delta.otros || 0, 0)}</b> para otros, <b>${SPL.num(sc.undDelta || 0, 0)}</b> para los indecisos y <b>${SPL.num(Math.max(0, sc.delta.per || 0), 0)}</b> para el peronismo. Es una sola encuesta, pero dice que un pacto no podría entregar enteros a los votantes del PRO.`)}</p>` : ""}`;
  }

  /* ── Method, tables, sources ────────────────────────────────────── */

  function paintMethod() {
    const m = D.meta.method;
    const items = [
      [T("The source", "La fuente"), T(
        `Every poll comes from the national survey table of <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a>, scraped into a local database (data as of ${dayY(D.meta.datosAl)}). The two polls the source leaves undated are listed in the table but kept out of the trend; so are the two «without PRO» scenarios.`,
        `Cada encuesta sale de la tabla nacional de <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a>, volcada a una base de datos local (datos al ${dayY(D.meta.datosAl)}). Las dos encuestas que la fuente deja sin fecha figuran en la tabla pero quedan fuera de la tendencia; también los dos escenarios «sin el PRO».`)],
      [T("The blocs", "Los bloques"), T(
        "As the source names them. Where a house splits Peronism into «Peronismo» and «Kirchnerismo», the two are summed into one bloc. «UCR y partidos de centro» counts as UCR; every other named force is Others. Don't know, blank, won't vote, prefer not to say and «none» are the undecided.",
        "Tal como los nombra la fuente. Donde una consultora divide el peronismo en «Peronismo» y «Kirchnerismo», se suman en un solo bloque. «UCR y partidos de centro» cuenta como UCR; cualquier otra fuerza nombrada va a Otros. No sabe, en blanco, no votará, prefiere no responder y «ninguna» son los indecisos.")],
      [T("Share of the decided", "Proporción de los que se definen"), T(
        "A bloc's figure over the sum of every party option in that poll. It is what the election result measures too (a share of valid votes), which is why the midterm can be drawn on the same scale.",
        "La cifra de un bloque sobre la suma de todas las opciones de partido de esa encuesta. Es también lo que mide un resultado electoral (una proporción de votos válidos), por eso las legislativas pueden dibujarse en la misma escala.")],
      [T("The trend", "La tendencia"), T(
        `A Gaussian kernel average over time (σ = ${m.bandwidthDays} days), each poll weighted by its sample (capped at ${SPL.num(m.nCap, 0)}; month-only polls count half). Each house's lean is estimated and removed before smoothing, shrunk toward zero by ${SPL.num(m.shrink, 0)} pseudo-polls.`,
        `Una media con núcleo gaussiano en el tiempo (σ = ${m.bandwidthDays} días), cada encuesta ponderada por su muestra (con tope de ${SPL.num(m.nCap, 0)}; las fechadas solo por mes pesan la mitad). La inclinación de cada consultora se estima y se descuenta antes de suavizar, encogida hacia cero con ${SPL.num(m.shrink, 0)} pseudoencuestas.`)],
      [T("The bands", "Las bandas"), T(
        `The middle 80% of ${SPL.num(m.bootstrap, 0)} fits to resamples of the polls. The margin's band comes from the same resamples as its two parties, so it is the uncertainty of the difference itself. Where it crosses zero, the record cannot say who leads.`,
        `El 80 % central de ${SPL.num(m.bootstrap, 0)} ajustes sobre remuestreos de las encuestas. La banda del margen sale de los mismos remuestreos que sus dos partidos, así que es la incertidumbre de la propia diferencia. Donde cruza el cero, el registro no puede decir quién va delante.`)],
      [T("The news", "Las noticias"), T(
        "Chosen for being big enough to plausibly move a national vote, each with its source, then read against the polls around it. The same events are read again on the Milei reading, sometimes with a different verdict: an event can move a president's approval and leave the vote alone. A pin is a date, not a cause.",
        "Elegidas por ser lo bastante grandes como para mover un voto nacional, cada una con su fuente, y contrastadas con las encuestas de alrededor. Los mismos acontecimientos se leen también en la lectura sobre Milei, a veces con otro veredicto: un hecho puede mover la aprobación de un presidente y dejar el voto quieto. Una chincheta es una fecha, no una causa.")],
    ];
    $("#method-body").innerHTML = items.map(([h, p]) => `<div><h4>${h}</h4><p>${p}</p></div>`).join("");
  }

  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  function paintTables() {
    const rows = D.polls.filter((p) => !p.scenario).slice().sort((a, b) => (a.t || Infinity) - (b.t || Infinity));
    const v = (x) => (x == null ? `<span class="miss">–</span>` : SPL.num(x, 1));
    const polls = `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: every poll", "Los números: cada encuesta")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr>
            <th>${T("House", "Consultora")}</th><th class="l">${T("Fieldwork", "Campo")}</th><th>n</th>
            <th>LLA</th><th>${T("Peronism", "Peronismo")}</th><th>PRO</th><th>${T("Left", "Izq.")}</th><th>PU</th><th>UCR</th><th>${T("Others", "Otros")}</th>
            <th>${T("Undecided", "Indecisos")}</th><th>${T("Margin, decided", "Margen, definidos")}</th><th class="l">${T("Source", "Fuente")}</th>
          </tr></thead>
          <tbody>${rows.map((p) => `<tr>
            <td>${esc(house(p.house))}${p.inTrend ? "" : ` <span class="miss">(${T("not in trend", "fuera de la tendencia")})</span>`}</td>
            <td class="l">${esc(fieldTxt(p))}</td><td>${p.n ? SPL.num(p.n, 0) : `<span class="miss">–</span>`}</td>
            <td>${v(p.blocs.lla)}</td><td>${v(p.blocs.per)}</td><td>${v(p.blocs.pro)}</td><td>${v(p.blocs.izq)}</td><td>${v(p.blocs.pu)}</td><td>${v(p.blocs.ucr)}</td><td>${v(p.blocs.otros)}</td>
            <td>${v(p.und)}</td><td><b>${esc(lead(p.gap))}</b></td>
            <td class="l">${p.source.url ? `<a href="${esc(p.source.url)}" target="_blank" rel="noopener noreferrer">${esc(p.source.outlet || p.source.type)}</a>` : "–"}</td>
          </tr>`).join("")}</tbody>
        </table></div>
      </details>`;
    const months = ["2026-02-15", "2026-03-15", "2026-04-15", "2026-05-15", "2026-06-15", "2026-07-15", "2026-08-15", "2026-09-15", "2026-10-15", "2026-11-15"];
    const cell = (k, iso) => { const x = at(k, clampT(ts(iso))); return `${SPL.num(x.v, 1)} <span class="miss">(${SPL.num(x.lo, 1)}–${SPL.num(x.hi, 1)})</span>`; };
    const trend = `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: the trend, mid-month", "Los números: la tendencia, a mitad de mes")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr><th>${T("Date", "Fecha")}</th><th>LLA (80%)</th><th>${T("Peronism", "Peronismo")} (80%)</th><th>${T("Margin", "Margen")} (80%)</th><th>PRO</th><th>${T("Left", "Izq.")}</th><th>PU</th></tr></thead>
          <tbody>${months.map((m) => `<tr><td>${esc(dayY(m))}</td><td>${cell("lla", m)}</td><td>${cell("per", m)}</td><td>${cell("gap", m)}</td>
            <td>${SPL.num(at("pro", ts(m)).v, 1)}</td><td>${SPL.num(at("izq", ts(m)).v, 1)}</td><td>${SPL.num(at("pu", ts(m)).v, 1)}</td></tr>`).join("")}</tbody>
        </table></div>
      </details>`;
    const leans = `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: each house's lean", "Los números: la inclinación de cada consultora")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr><th>${T("House", "Consultora")}</th><th>${T("Polls", "Encuestas")}</th><th>LLA</th><th>${T("Peronism", "Peronismo")}</th><th>${T("Margin", "Margen")}</th></tr></thead>
          <tbody>${Object.keys(D.gapLean).sort((a, b) => D.gapLean[b] - D.gapLean[a]).map((h) => `<tr><td>${esc(house(h))}</td>
            <td>${D.tp.filter((p) => p.house === h).length}</td><td>${SPL.signed(D.leans.lla[h], 1)}</td><td>${SPL.signed(D.leans.per[h], 1)}</td><td><b>${SPL.signed(D.gapLean[h], 1)}</b></td></tr>`).join("")}</tbody>
        </table></div>
      </details>`;
    const events = `
      <details class="am-numbers">
        <summary>${CHEV}${T("The numbers: the news", "Los números: las noticias")}</summary>
        <div class="am-table-wrap"><table class="am-table">
          <thead><tr><th>#</th><th class="l">${T("Date", "Fecha")}</th><th class="l">${T("Event", "Acontecimiento")}</th><th class="l">${T("Against the polls", "Frente a las encuestas")}</th><th class="l">${T("Source", "Fuente")}</th></tr></thead>
          <tbody>${D.events.map((e) => `<tr><td>${e.n || "–"}</td><td class="l">${esc(e.end ? `${day(e.date)} – ${dayY(e.end)}` : dayY(e.date))}</td><td class="l">${esc(L(e.title))}</td>
            <td class="l">${e.verdict ? esc(verdictLabel(e.verdict)) : "–"}</td>
            <td class="l">${(e.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`).join(" · ")}</td></tr>`).join("")}</tbody>
        </table></div>
      </details>`;
    $("#am-tables").innerHTML = polls + trend + leans + events;
  }

  function paintFoot() {
    const r = D.ref;
    $("#am-foot").innerHTML = `
      <p>${T(`Polls: the pollsters named in each row, as aggregated by <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a> (@_EncuestAR_), cited and reproduced with attribution as its licence allows. The 2025 result: ${(r.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`).join(", ")}. The trend, the leans and every reading of them are this page's own.`,
        `Encuestas: las consultoras que figuran en cada fila, según la agregación de <a href="${esc(D.meta.sourceUrl)}" target="_blank" rel="noopener noreferrer">encuestas-argentinas.com</a> (@_EncuestAR_), citada y reproducida con atribución como permite su licencia. El resultado de 2025: ${(r.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`).join(", ")}. La tendencia, las inclinaciones y toda lectura de ellas son de esta página.`)}</p>
      <p>${T(`Data as of ${dayY(D.meta.datosAl)}.`, `Datos al ${dayY(D.meta.datosAl)}.`)}</p>`;
  }

  /* ── Charts ─────────────────────────────────────────────────────── */

  const lin = (d0, d1, r0, r1) => { const f = (x) => r0 + ((x - d0) / (d1 - d0)) * (r1 - r0); f.inv = (y) => d0 + ((y - r0) / (r1 - r0)) * (d1 - d0); return f; };
  const width = (el) => Math.max(260, Math.round(el.getBoundingClientRect().width));
  const f1 = (x) => (Math.round(x * 10) / 10).toString();

  function drawCharts() {
    drawStrip();
    drawStage();
    drawLean();
    drawAgain();
    drawUndecided();
    drawField();
  }

  function monthTicks(x, y0, y1, short, from, to) {
    const out = [];
    const a = new Date(from || DOMAIN[0]), b = ts(to || DOMAIN[1]);
    for (let i = 0; i < 16; i++) {
      const dt = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1 + i, 1));
      const t = dt.getTime() + 12 * 3600e3;
      if (t > b) break;
      const iso = isoOf(t);
      out.push(`<line x1="${f1(x(t))}" x2="${f1(x(t))}" y1="${y0}" y2="${y1}"/>`);
      const mid = Math.min(t + 15 * DAY, b - 5 * DAY);
      const jan = dt.getUTCMonth() === 0 && !short;
      out.push(`<text x="${f1(x(mid))}" y="${y1 + 14}" text-anchor="middle"${jan ? ' style="font-weight:700;fill:var(--ink-2)"' : ""}>${esc(jan ? String(dt.getUTCFullYear()) : SPL.date(iso, { month: short ? "narrow" : "short" }))}</text>`);
    }
    return `<g class="ax">${out.join("")}</g>`;
  }

  function drawStrip() {
    const host = $("#am-strip");
    const W = width(host) - 36, H = 52;
    const x = lin(ts(DOMAIN[0]), ts(DOMAIN[1]), 70, W - 6);
    const ticks = D.tp.map((p) => `<line x1="${f1(x(p.t))}" x2="${f1(x(p.t))}" y1="10" y2="24" stroke="var(--ink)" stroke-width="1.5" stroke-linecap="round" opacity="${p.approx ? 0.35 : 0.85}"/>`).join("");
    const ref = D.ref ? `<path d="M${f1(x(D.ref.t))},9 l5,8 l-5,8 l-5,-8z" fill="var(--ink-2)"/>` : "";
    const evs = D.pins.map((e) => `<circle cx="${f1(x(e.t))}" cy="31" r="2" fill="var(--ink-2)"/>`).join("");
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      ${monthTicks(x, 4, 34, W < 620)}
      <text class="lbl" x="0" y="20">${esc(T("Polls", "Encuestas"))}</text>
      ${ticks}${ref}${evs}
    </svg>`;
  }

  let stage = null;
  function drawStage() {
    const host = $("#am-chart");
    const W = width(host);
    const narrow = W < 560;
    const H = Math.max(220, Math.round(Math.min(narrow ? W * 0.72 : W * 0.6, narrow ? (innerHeight || 800) * 0.36 : 500)));
    const m = { l: 30, r: narrow ? 64 : 92, t: 26, b: 22 };
    const x = lin(ts(DOMAIN[0]), ts(DOMAIN[1]), m.l, W - m.r);
    const y = lin(YDOM[0], YDOM[1], H - m.b, m.t);
    stage = { x, y, W, H, m };

    const grid = [25, 30, 35, 40, 45, 50, 55].map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 6}" y="${f1(y(v) + 3.5)}" text-anchor="end">${v}</text>`).join("");
    // The gap in the record between the election and the first poll.
    const gapA = D.ref ? x(D.ref.t + 6 * DAY) : m.l, gapB = x(t0() - 4 * DAY);
    const noPolls = `<rect x="${f1(gapA)}" y="${m.t}" width="${f1(Math.max(0, gapB - gapA))}" height="${H - m.b - m.t}" fill="url(#am-hatch)"/>
      <text class="lbl" x="${f1((gapA + gapB) / 2)}" y="${f1(H - m.b - 8)}" text-anchor="middle">${esc(T("no polls", "sin encuestas"))}</text>`;
    const band = (k) => {
      const tr = D.trend[k];
      return `<polygon class="band" fill="${PARTY[k].hex}" points="${tr.map((p) => `${f1(x(p.t))},${f1(y(p.hi))}`).join(" ")} ${tr.slice().reverse().map((p) => `${f1(x(p.t))},${f1(y(p.lo))}`).join(" ")}"/>`;
    };
    const line = (k) => `<polyline class="line" stroke="${PARTY[k].hex}" points="${D.trend[k].map((p) => `${f1(x(p.t))},${f1(y(p.v))}`).join(" ")}"/>`;
    const ends = ["lla", "per"].map((k) => { const e = D.trend[k][D.trend[k].length - 1]; return { k, x: x(e.t), y: y(e.v), v: e.v }; }).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 26) ends[i].y = ends[i - 1].y + 26;
    const endLbl = ends.map((e) => `<g transform="translate(${f1(e.x + 8)},${f1(e.y)})"><text class="lbl-strong" y="-1">${esc(PARTY[e.k].short())}</text><text class="lbl" y="11">${esc(pct(e.v))}</text></g>`).join("");
    const dot = (p, k) => `<circle class="dot" data-id="${p.id}" cx="${f1(x(p.t))}" cy="${f1(y(Math.max(YDOM[0], Math.min(YDOM[1], p.dec[k] || 0))))}" r="3.6"
      fill="${p.approx ? "var(--card)" : PARTY[k].hex}" stroke="${p.approx ? PARTY[k].hex : "var(--card)"}" stroke-width="1.6"/>`;
    const dots = D.tp.map((p) => dot(p, "per") + dot(p, "lla")).join("");
    const hits = D.tp.map((p) => ["lla", "per"].map((k) => `<circle class="hit" data-id="${p.id}" cx="${f1(x(p.t))}" cy="${f1(y(Math.max(YDOM[0], Math.min(YDOM[1], p.dec[k] || 0))))}" r="8"/>`).join("")).join("");
    const r = D.ref;
    const ref = r ? ["lla", "per"].map((k) => `<path class="ref-mark" d="M${f1(x(r.t))},${f1(y(r[k]) - 7)} l7,7 l-7,7 l-7,-7z" fill="${PARTY[k].hex}"/>`).join("") +
      `<text class="ref-lbl" x="${f1(x(r.t) + 10)}" y="${f1(y(r.lla) + 3.5)}">${esc(SPL.num(r.lla, 1))}</text>
       <text class="ref-lbl" x="${f1(x(r.t) + 10)}" y="${f1(y(r.per) + 3.5)}">${esc(SPL.num(r.per, 1))}</text>
       <g data-tip="h${encodeURIComponent(`<span class="k">${esc(L(r.label))}</span><h5>${esc(dayY(r.date))}</h5><table><tr><td>${sw("lla")}LLA</td><td>${pct(r.lla)}</td></tr><tr><td>${sw("per")}${esc(PARTY.per.short())}</td><td>${pct(r.per)}</td></tr></table><p>${esc(L(r.note))}</p>`)}"><rect x="${f1(x(r.t) - 10)}" y="${f1(y(r.lla) - 10)}" width="20" height="${f1(y(r.per) - y(r.lla) + 20)}" fill="transparent"/></g>` : "";
    const evs = D.pins.map((e) => `<g class="ev" data-ev="${e.n}" tabindex="0" role="button" aria-label="${esc(L(e.title))}">
        <line class="ev-line" x1="${f1(x(e.t))}" x2="${f1(x(e.t))}" y1="${m.t - 4}" y2="${H - m.b}"/>
        <g class="ev-pin" transform="translate(${f1(x(e.t))},${m.t - 13})"><circle r="8.5"/><text>${e.n}</text></g>
        <line class="hit-line" x1="${f1(x(e.t))}" x2="${f1(x(e.t))}" y1="${m.t - 20}" y2="${H - m.b}"/></g>`).join("");

    host.innerHTML = `<svg viewBox="0 0 ${W} ${H + 18}" width="${W}" height="${H + 18}" role="img"
        aria-label="${esc(T("La Libertad Avanza and Peronism as shares of the decided, October 2025 to November 2026", "La Libertad Avanza y el peronismo como proporción de los que se definen, de octubre de 2025 a noviembre de 2026"))}">
      <defs><pattern id="am-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="var(--edge)" stroke-width="2"/></pattern></defs>
      <rect class="win" id="am-win" x="${m.l}" y="${m.t - 4}" width="0" height="${H - m.b - m.t + 4}"/>
      <g class="ax">${grid}</g>
      ${noPolls}
      ${monthTicks(x, H - m.b, H - m.b, narrow)}
      ${band("per")}${band("lla")}${line("per")}${line("lla")}
      ${dots}${ref}${endLbl}${evs}
      <line class="cross" id="am-cross" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}"/>
      <rect id="am-hover" x="${f1(x(t0()))}" y="${m.t}" width="${f1(x(t1()) - x(t0()))}" height="${H - m.b - m.t}" fill="transparent"/>
      ${hits}
    </svg>`;
    drawGap();
    wireStage();
    setChapter(chapterOn, true);
  }

  // The margin, under the race, on the same time axis.
  let gapStage = null;
  function drawGap() {
    const host = $("#am-gap");
    const W = stage.W, m = stage.m, x = stage.x;
    const H = Math.round(Math.max(90, stage.H * 0.3));
    const tr = D.trend.gap;
    const lo = Math.min(-4, Math.floor(Math.min(...tr.map((p) => p.lo)) / 2) * 2), hi = Math.max(12, Math.ceil(Math.max(...tr.map((p) => p.hi)) / 2) * 2);
    const y = lin(lo, hi, H - 6, 8);
    gapStage = { y, H };
    const grid = [lo, 0, hi].map((v) => `<line class="${v === 0 ? "zero" : ""}" x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 6}" y="${f1(y(v) + 3.5)}" text-anchor="end">${v > 0 ? "+" : ""}${v}</text>`).join("");
    const band = `<polygon fill="var(--ink)" opacity="0.1" points="${tr.map((p) => `${f1(x(p.t))},${f1(y(p.hi))}`).join(" ")} ${tr.slice().reverse().map((p) => `${f1(x(p.t))},${f1(y(p.lo))}`).join(" ")}"/>`;
    const line = `<polyline class="line" stroke="var(--ink)" points="${tr.map((p) => `${f1(x(p.t))},${f1(y(p.v))}`).join(" ")}"/>`;
    const r = D.ref;
    const ref = r ? `<path class="ref-mark" d="M${f1(x(r.t))},${f1(y(r.lla - r.per) - 6)} l6,6 l-6,6 l-6,-6z" fill="var(--ink)"/>` : "";
    const last = tr[tr.length - 1];
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H + 4}" width="${W}" height="${H + 4}" role="img" aria-label="${esc(T("The margin, La Libertad Avanza minus Peronism", "El margen, La Libertad Avanza menos peronismo"))}">
      <rect class="win" id="am-win2" x="${m.l}" y="4" width="0" height="${H - 6}"/>
      <g class="ax">${grid}</g>
      <text class="gap-side" x="${m.l + 4}" y="${f1(y(hi) + 10)}">${esc(T("LLA ahead", "Delante LLA"))}</text>
      <text class="gap-side" x="${m.l + 4}" y="${f1(y(lo) - 4)}">${esc(T("Peronism ahead", "Delante el peronismo"))}</text>
      ${band}${line}${ref}
      <g transform="translate(${f1(x(last.t) + 8)},${f1(y(last.v))})"><text class="lbl-strong" y="-1">${esc(T("Margin", "Margen"))}</text><text class="lbl" y="11">${esc(SPL.signed(last.v, 1))}</text></g>
    </svg>`;
  }

  function setChapter(i, instant) {
    chapterOn = i;
    $$(".am-month").forEach((el) => el.classList.toggle("is-on", Number(el.dataset.ch) === i));
    if (!stage) return;
    const ch = CHAPTERS[i];
    const a = Math.max(ts(ch.from), ts(DOMAIN[0])), b = Math.min(ts(ch.to) + DAY, ts(DOMAIN[1]));
    ["#am-win", "#am-win2"].forEach((id) => {
      const win = $(id);
      if (!win) return;
      if (instant) win.style.transition = "none";
      win.setAttribute("x", f1(stage.x(a)));
      win.setAttribute("width", f1(Math.max(0, stage.x(b) - stage.x(a))));
      if (instant) requestAnimationFrame(() => { win.style.transition = ""; });
    });
    $$("#am-chart .dot").forEach((el) => {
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
    const g = at("gap", t);
    $("#am-readout").innerHTML = ["lla", "per"].map((k) => `<div><i>${sw(k)}${esc(PARTY[k].short())}</i><b>${pct(at(k, t).v)}</b><small>${esc(day(isoOf(t)))}</small></div>`).join("") +
      `<div><i>${T("Margin", "Margen")}</i><b>${esc(SPL.signed(g.v, 1))}</b><small>${esc(SPL.num(g.lo, 1))} ${T("to", "a")} ${esc(SPL.num(g.hi, 1))}</small></div>`;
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
    const order = ["lla", "per", "pro", "izq", "pu", "ucr", "otros"].filter((b) => p.blocs[b] != null);
    return `
      <span class="k">${esc(fieldTxt(p))}${p.n ? ` · n ${SPL.num(p.n, 0)}` : ""}</span>
      <h5>${esc(p.house)}</h5>
      <table>
        ${order.map((b) => `<tr><td>${PARTY[b] ? sw(b) : ""}${esc(BLOC[b]())}</td><td>${pct(p.blocs[b])} <span style="color:var(--muted);font-weight:500">${SPL.num(p.dec[b], 1)}</span></td></tr>`).join("")}
        <tr><td>${T("Undecided", "Indecisos")}</td><td>${pct(p.und)}</td></tr>
        <tr><td><b>${T("Margin among the decided", "Margen entre los que se definen")}</b></td><td>${esc(lead(p.gap))}</td></tr>
      </table>
      <p>${T("As published · in grey, share of the decided", "Tal como se publicó · en gris, proporción de los que se definen")}${p.split ? T(" · Peronism and Kirchnerism summed", " · peronismo y kirchnerismo sumados") : ""} · ${T("published", "publicada")} ${esc(day(p.pub))}${p.source.outlet ? ` · ${esc(p.source.outlet)}` : ""}</p>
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
    $("#am-hover").addEventListener("pointermove", (e) => {
      const r = svg.getBoundingClientRect();
      const px = (e.clientX - r.left) * (stage.W / r.width);
      const t = clampT(stage.x.inv(px));
      cross.setAttribute("x1", f1(stage.x(t))); cross.setAttribute("x2", f1(stage.x(t)));
      cross.classList.add("is-on");
      const g = at("gap", t);
      showTip(`<span class="k">${T("Trend", "Tendencia")}</span><h5>${esc(dayY(isoOf(t)))}</h5><table>
        ${["lla", "per"].map((k) => { const v = at(k, t); return `<tr><td>${sw(k)}${esc(PARTY[k].short())}</td><td>${pct(v.v)} <span style="color:var(--muted);font-weight:500">${SPL.num(v.lo, 1)}–${SPL.num(v.hi, 1)}</span></td></tr>`; }).join("")}
        <tr><td><b>${T("Margin", "Margen")}</b></td><td>${esc(lead(g.v))} <span style="color:var(--muted);font-weight:500">${SPL.num(g.lo, 1)} ${T("to", "a")} ${SPL.num(g.hi, 1)}</span></td></tr></table>
        <p>${T("Share of the decided, with 80% bands", "Proporción de los que se definen, con bandas al 80 %")}</p>`, e);
    });
    $("#am-hover").addEventListener("pointerleave", () => { cross.classList.remove("is-on"); hideTip(); });
    wireTips($("#am-chart"));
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

  /* ── Lean ───────────────────────────────────────────────────────── */

  function drawLean() {
    const host = $("#lean-fig");
    const W = width(host) - 36;
    const gl = D.gapLean;
    const hs = Object.keys(gl).sort((a, b) => gl[b] - gl[a]);
    const labW = Math.min(150, W * 0.34);
    const lo = Math.floor(Math.min(...Object.values(gl)) / 2) * 2 - 2, hi = Math.ceil(Math.max(...Object.values(gl)) / 2) * 2 + 2;
    const x = lin(lo, hi, labW, W - 40);
    const rowH = 21, top = 18, H = top + hs.length * rowH + 60;
    const grid = [];
    for (let v = Math.ceil(lo / 4) * 4; v <= hi; v += 4) grid.push(`<line class="${v === 0 ? "zero" : ""}" x1="${f1(x(v))}" x2="${f1(x(v))}" y1="${top - 6}" y2="${top + hs.length * rowH}"/><text x="${f1(x(v))}" y="${top + hs.length * rowH + 14}" text-anchor="middle">${v > 0 ? "+" : ""}${v}</text>`);
    const rows = hs.map((h, i) => {
      const yy = top + i * rowH + rowH / 2, v = gl[h], n = D.tp.filter((p) => p.house === h).length;
      return `<g data-tip="h${encodeURIComponent(`<span class="k">${T("Lean on the margin", "Inclinación sobre el margen")}</span><h5>${esc(h)}</h5><table><tr><td>${sw("lla")}LLA</td><td>${SPL.signed(D.leans.lla[h], 1)}</td></tr><tr><td>${sw("per")}${esc(PARTY.per.short())}</td><td>${SPL.signed(D.leans.per[h], 1)}</td></tr><tr><td><b>${T("Margin", "Margen")}</b></td><td>${SPL.signed(v, 1)}</td></tr></table><p>${n} ${n === 1 ? T("poll", "encuesta") : T("polls", "encuestas")}${n === 1 ? T(" · shrunk toward zero", " · encogida hacia cero") : ""}</p>`)}">
        <text class="lbl lbl-ink" x="0" y="${yy + 3.5}">${esc(house(h))} <tspan class="lbl">· ${n}</tspan></text>
        <line x1="${f1(x(0))}" x2="${f1(x(v))}" y1="${yy}" y2="${yy}" stroke="${v > 0 ? "var(--lla)" : "var(--per)"}" stroke-width="2" opacity="0.5"/>
        <circle cx="${f1(x(v))}" cy="${yy}" r="${n > 1 ? 5 : 3.5}" fill="${v > 0 ? "var(--lla)" : "var(--per)"}" stroke="var(--card)" stroke-width="1.5"/>
        <text class="val" x="${f1(x(v) + (v >= 0 ? 9 : -9))}" y="${yy + 3.5}" text-anchor="${v >= 0 ? "start" : "end"}">${SPL.signed(v, 1)}</text>
        <rect x="0" y="${yy - rowH / 2}" width="${W}" height="${rowH}" fill="transparent"/></g>`;
    }).join("");
    // The year's movement, on the same scale, for comparison.
    const sinceMay = D.trend.gap.filter((p) => p.date >= "2026-05-01");
    const mn = Math.min(...sinceMay.map((p) => p.v)), mx = Math.max(...sinceMay.map((p) => p.v));
    const yb = top + hs.length * rowH + 40;
    const moved = `<text class="lbl-strong" x="0" y="${yb + 4}">${esc(T("The trend since May", "La tendencia desde mayo"))}</text>
      <line x1="${f1(x(mn))}" x2="${f1(x(mx))}" y1="${yb}" y2="${yb}" stroke="var(--ink)" stroke-width="6" stroke-linecap="round"/>
      <text class="val" x="${f1(x(mx) + 10)}" y="${yb + 3.5}">${SPL.num(mn, 1)} ${T("to", "a")} ${SPL.signed(mx, 1)}</text>`;
    host.innerHTML = `<ul class="am-fig-key"><li>${sw("lla", true)}${T("leans towards LLA", "se inclina hacia LLA")}</li><li>${sw("per", true)}${T("leans towards Peronism", "se inclina hacia el peronismo")}</li><li>${T("the figure after each name: polls", "la cifra tras cada nombre: encuestas")}</li></ul>
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="ax">${grid.join("")}</g>${rows}${moved}</svg>`;
    wireTips(host);
  }

  /* ── The same house, asked again ────────────────────────────────── */

  function drawAgain() {
    const host = $("#again-fig");
    const wh = D.withinHouse;
    host.innerHTML = `<div class="am-multiples is-three">${wh.map((r, i) =>
      `<div class="am-multiple"><h4>${esc(house(r.house))}</h4><p class="am-scope">${r.polls.length} ${T("polls", "encuestas")} · ${pts(r.dGap)}</p><div data-mult="${i}"></div></div>`).join("")}</div>
      <ul class="am-fig-key" style="margin:12px 0 0">
        <li><svg width="22" height="6" aria-hidden="true"><line x1="0" x2="22" y1="3" y2="3" stroke="var(--ink)" stroke-width="2"/></svg>${T("The house's margin, poll to poll", "El margen de la consultora, encuesta a encuesta")}</li>
        <li><svg width="22" height="6" aria-hidden="true"><line x1="0" x2="22" y1="3" y2="3" stroke="var(--ink-2)" stroke-width="1.25" stroke-dasharray="3 3"/></svg>${T("The trend, all houses", "La tendencia, todas las consultoras")}</li>
        <li>${T("above zero: LLA ahead", "sobre cero: delante LLA")}</li></ul>`;
    const allV = wh.flatMap((r) => r.polls.map((id) => D.byId.get(id).gap));
    const lo = Math.min(-16, Math.floor(Math.min(...allV) / 4) * 4), hi = Math.max(32, Math.ceil(Math.max(...allV) / 4) * 4);
    wh.forEach((r, i) => {
      const el = $(`[data-mult="${i}"]`, host);
      const W = width(el), H = 132;
      const m = { l: 26, r: 8, t: 10, b: 20 };
      const x = lin(ts("2026-01-20"), ts(DOMAIN[1]), m.l, W - m.r);
      const y = lin(lo, hi, H - m.b, m.t);
      const ps = r.polls.map((id) => D.byId.get(id));
      const grid = [lo, 0, hi / 2, hi].map((v) => `<line class="${v === 0 ? "zero" : ""}" x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 4}" y="${f1(y(v) + 3.5)}" text-anchor="end">${v > 0 ? "+" : ""}${v}</text>`).join("");
      const ghost = `<polyline points="${D.trend.gap.map((p) => `${f1(x(p.t))},${f1(y(p.v))}`).join(" ")}" fill="none" stroke="var(--ink-2)" stroke-width="1.25" stroke-dasharray="3 3" opacity="0.6"/>`;
      const path = `<polyline points="${ps.map((p) => `${f1(x(p.t))},${f1(y(p.gap))}`).join(" ")}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
      const dots = ps.map((p) => `<g data-tip="p${p.id}"><circle cx="${f1(x(p.t))}" cy="${f1(y(p.gap))}" r="3.8" fill="${p.gap >= 0 ? "var(--lla)" : "var(--per)"}" stroke="var(--card)" stroke-width="1.5"/><circle cx="${f1(x(p.t))}" cy="${f1(y(p.gap))}" r="10" fill="transparent"/></g>`).join("");
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="ax">${grid}</g>${monthTicks(x, H - m.b, H - m.b, true, "2026-01-01")}${ghost}${path}${dots}</svg>`;
    });
    wireTips(host);
  }

  /* ── Undecided ──────────────────────────────────────────────────── */

  function drawUndecided() {
    const host = $("#undecided-fig");
    const W = width(host) - 36;
    const byH = {};
    D.tp.forEach((p) => { (byH[p.house] = byH[p.house] || []).push(p); });
    const hs = Object.keys(byH).sort((a, b) => median(byH[a].map((p) => p.und)) - median(byH[b].map((p) => p.und)));
    const labW = Math.min(150, W * 0.34);
    const x = lin(0, 40, labW, W - 16);
    const rowH = 21, top = 8, H = top + hs.length * rowH + 22;
    const grid = [0, 10, 20, 30, 40].map((v) => `<line x1="${f1(x(v))}" x2="${f1(x(v))}" y1="${top}" y2="${top + hs.length * rowH}"/><text x="${f1(x(v))}" y="${top + hs.length * rowH + 14}" text-anchor="middle">${v}%</text>`).join("");
    const rows = hs.map((h, i) => {
      const yy = top + i * rowH + rowH / 2, ps = byH[h], md = median(ps.map((p) => p.und));
      return `<text class="lbl lbl-ink" x="0" y="${yy + 3.5}">${esc(house(h))}</text>
        <line x1="${f1(x(Math.min(...ps.map((p) => p.und))))}" x2="${f1(x(Math.max(...ps.map((p) => p.und))))}" y1="${yy}" y2="${yy}" stroke="var(--edge-2)" stroke-width="3" stroke-linecap="round"/>
        ${ps.map((p) => `<g data-tip="p${p.id}"><circle cx="${f1(x(p.und))}" cy="${yy}" r="3.6" fill="var(--ink)" stroke="var(--card)" stroke-width="1.5" opacity="0.85"/><circle cx="${f1(x(p.und))}" cy="${yy}" r="9" fill="transparent"/></g>`).join("")}
        <line x1="${f1(x(md))}" x2="${f1(x(md))}" y1="${yy - 7}" y2="${yy + 7}" stroke="var(--ink)" stroke-width="2"/>`;
    }).join("");
    host.innerHTML = `<ul class="am-fig-key"><li><span class="sw sw-dot sw-ink"></span>${T("a poll", "una encuesta")}</li><li><svg width="4" height="14" aria-hidden="true"><line x1="2" x2="2" y1="0" y2="14" stroke="var(--ink)" stroke-width="2"/></svg>${T("the house's median", "la mediana de la consultora")}</li></ul>
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="ax">${grid}</g>${rows}</svg>`;
    wireTips(host);
  }

  /* ── The rest of the field ──────────────────────────────────────── */

  function drawField() {
    const host = $("#field-fig");
    const blocs = ["pro", "izq", "pu"];
    host.innerHTML = `<div class="am-multiples is-three">${blocs.map((b) => `<div class="am-multiple"><h4>${esc(BLOC[b]())}</h4><p class="am-scope">${T("share of the decided", "proporción de los que se definen")}</p><div data-field="${b}"></div></div>`).join("")}</div>`;
    const pact = D.events.find((e) => e.id === "pro-pact");
    blocs.forEach((b) => {
      const el = $(`[data-field="${b}"]`, host);
      const W = width(el), H = 170;
      const m = { l: 24, r: 34, t: 14, b: 20 };
      const x = lin(ts("2026-01-20"), ts(DOMAIN[1]), m.l, W - m.r);
      const y = lin(0, 14, H - m.b, m.t);
      const tr = D.trend[b];
      const grid = [0, 5, 10].map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${m.l - 4}" y="${f1(y(v) + 3.5)}" text-anchor="end">${v}</text>`).join("");
      const band = `<polygon fill="var(--ink)" opacity="0.1" points="${tr.map((p) => `${f1(x(p.t))},${f1(y(p.hi))}`).join(" ")} ${tr.slice().reverse().map((p) => `${f1(x(p.t))},${f1(y(p.lo))}`).join(" ")}"/>`;
      const line = `<polyline class="line" stroke="var(--ink)" points="${tr.map((p) => `${f1(x(p.t))},${f1(y(p.v))}`).join(" ")}"/>`;
      const dots = D.tp.filter((p) => p.dec[b] != null).map((p) => `<g data-tip="p${p.id}"><circle cx="${f1(x(p.t))}" cy="${f1(y(Math.min(14, p.dec[b])))}" r="2.6" fill="var(--ink)" opacity="0.35"/><circle cx="${f1(x(p.t))}" cy="${f1(y(Math.min(14, p.dec[b])))}" r="8" fill="transparent"/></g>`).join("");
      const last = tr[tr.length - 1];
      const pin = b === "pro" && pact ? `<line x1="${f1(x(pact.t))}" x2="${f1(x(pact.t))}" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink-2)" stroke-dasharray="2 3" opacity="0.7"/>
        <text class="lbl" x="${f1(x(pact.t) + 4)}" y="${m.t + 6}">${esc(T("the pact", "el pacto"))}</text>` : "";
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="ax">${grid}</g>${monthTicks(x, H - m.b, H - m.b, true, "2026-01-01")}
        ${pin}${band}${dots}${line}<text class="lbl-strong" x="${f1(x(last.t) + 5)}" y="${f1(y(last.v) + 4)}">${SPL.num(last.v, 1)}</text></svg>`;
    });
    wireTips(host);
  }
})();
