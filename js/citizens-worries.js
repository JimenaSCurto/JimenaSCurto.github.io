/* ──────────────────────────────────────────────────────────────────
   Citizen's Worries (projects/02-citizens-worries.html).

   Reads two files and draws the page's template from them:
     data/spain/worries-23j-29n.json   build/worries_29n.py
     data/spain/worries-depth.json     build/worries_depth_29n.py

   Every verdict on the page is a rule over those figures, so a rebuilt
   file cannot leave a stale sentence behind. The words are here, each as
   an English and Spanish pair: T('English', 'Español').
   ────────────────────────────────────────────────────────────────── */
(function () {
"use strict";

/* The template: {{name}} is a value, data-each a list, data-if a condition,
   data-click an action. Elements are kept between draws and only what changed
   is written, which is what lets the weights swing instead of jumping. */
function mount(tpl, host, before) {
  const get = (path, s) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), s);
  const fill = (text) => { const p = text.split(/\{\{\s*([\w.]+)\s*\}\}/); return (s) => p.map((x, i) => (i % 2 ? get(x, s) ?? '' : x)).join(''); };
  const jobs = [];
  const text = (src, write) => { const f = fill(src); let was = null; jobs.push((s) => { const v = f(s); if (v !== was) write(was = v); }); };
  const walk = (from, to, ref) => from.childNodes.forEach((n) => {
    if (n.nodeType === 3) {
      const t = to.insertBefore(document.createTextNode(n.data), ref || null);
      if (n.data.includes('{{')) text(n.data, (v) => { t.data = v; });
    } else if (n.nodeName === 'TEMPLATE') {
      const end = to.insertBefore(document.createComment(''), ref || null), rows = [], {each, as} = n.dataset, when = n.dataset.if;
      jobs.push((s) => {
        const list = each ? get(each, s) : get(when, s) ? [0] : [];
        while (rows.length > list.length) rows.pop().remove();
        list.forEach((v, i) => { (rows[i] || (rows[i] = mount(n.content, to, end)))(as ? {...s, [as]: v} : s); });
      });
    } else if (n.nodeType === 1) {
      const el = to.insertBefore(n.cloneNode(false), ref || null);
      [...n.attributes].forEach((a) => {
        if (a.name === 'data-click') { let go; jobs.push((s) => { go = get(a.value, s); }); el.removeAttribute(a.name); el.addEventListener('click', () => go()); }
        else if (a.value.includes('{{')) text(a.value, (v) => el.setAttribute(a.name, v));
      });
      walk(n, el);
    }
  });
  const first = before ? before.previousSibling : host.lastChild;
  walk(tpl, host, before);
  const last = before ? before.previousSibling : host.lastChild, mine = [];
  for (let n = first ? first.nextSibling : host.firstChild; n; n = n.nextSibling) { mine.push(n); if (n === last) break; }
  const draw = (s) => jobs.forEach((f) => f(s));
  draw.remove = () => { for (let a = mine[0], z = mine[mine.length - 1]; a;) { const next = a === z ? null : a.nextSibling; a.remove(); a = next; } };
  return draw;
}

class Worries {
  EN = ["Housing", "The economy", "Immigration", "The Government", "Job quality", "Politics in general", "Corruption", "Healthcare", "Unemployment", "Politicians’ conduct", "Young people’s prospects", "Extremism"];
  ES = ["Vivienda", "Economía", "Inmigración", "El Gobierno", "Calidad del empleo", "Política en general", "Corrupción", "Sanidad", "Paro", "Conducta política", "Futuro de los jóvenes", "Extremismos"];
  state = {lang: SPL.lang, w: 0, year: 2, pick: [0, 1, 2], slot: 0, tab: 0, one: 0, party: 0, mine: false};
  constructor(base, deep, host, view) {
    const W = base.worries, by = (f) => ['P1', 'P2', 'P3'].map((p) => W.map((x) => f(x, p)));
    if (W.map((x) => x.k).join() !== deep.keys.join()) throw new Error('worries-depth.json follows other worries: run build/worries_depth_29n.py');
    this.studies = base.meta.studies; this.asked = deep.interviews;
    this.S = base.series.map((s) => [s.date, s.flagged ? 1 : 0, W.map((x) => s.v[x.k])]);
    this.Y = by((x, p) => x.share[p]); this.L = deep.left; this.R = deep.right;
    this.g3 = ['psoe', 'pp', 'vox', 'sumar', 'podemos', 'salf'].map((g) => W.map((x) => x.concentration.P3.rate[g]));
    this.age3 = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+'].map((a) => W.map((x) => x.age[a]));
    this.first = deep.first; this.pair = deep.pair; this.trio = deep.trio; this.pers = deep.personal; this.both = deep.both;
    this.persAge = deep.personalAge; this.ends = deep.ends; this.ccaa = deep.regions; this.spread = deep.spread; this.loy = deep.loyalty;
    this.state.w = host.clientWidth;
    this.draw = mount(view.content, host);
    this.draw(this.renderVals());
    SPL.on((lang) => this.setState({lang}));
    new ResizeObserver(() => setTimeout(() => { const w = host.clientWidth; if (w && Math.abs(w - this.state.w) > 1) this.setState({w}); })).observe(host);
  }
  setState(s) { Object.assign(this.state, s); this.draw(this.renderVals()); }
  T(en, es) { return this.state.lang === 'es' ? es : en; }
  flip = () => SPL.set(this.state.lang === 'es' ? 'en' : 'es', true);
  name(i) { return (this.state.lang === 'es' ? this.ES : this.EN)[i]; }
  pct(v) { return Math.round(v) + (this.state.lang === 'es' ? '\u00a0%' : '%'); }
  month(d) {
    const m = this.T(['January','February','March','April','May','June','July','August','September','October','November','December'],
      ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']);
    return m[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
  }
  common() {
    const ph = this.state.w < 1260;   // under this, one worry at a time
    return {navL: this.T('Site', 'Sitio'), otherLang: this.T('es', 'en'), flip: this.flip, other: this.T('Español', 'English'), back: this.T('Reading Spanish Politics', 'Leyendo la política española'),
      title: this.T('Citizen’s Worries', 'Preocupaciones ciudadanas'), pad: ph ? '20px' : '72px', ph, wide: !ph,
      source: this.T(`CIS microdata, reweighted by the Observatorio: ${this.studies} studies, October 2023 to October 2026. A worry counts if it is any of a person’s three answers. By electorate, by age and by combination of answers: November 2025 to October 2026, ${this.asked.toLocaleString('en-GB')} interviews.`,
        `Microdatos del CIS, reponderados por el Observatorio: ${this.studies} estudios, de octubre de 2023 a octubre de 2026. Una preocupación cuenta si es cualquiera de las tres respuestas. Por electorado, edad y combinación de respuestas: de noviembre de 2025 a octubre de 2026, ${this.asked.toLocaleString('es-ES')} entrevistas.`)};
  }

  ORD = [11, 7, 0, 4, 10, 9, 8, 5, 6, 1, 2, 3];
  TONE = ['#b8141b','#0b6067','#17181a'];
  G = [['Podemos',4,'#6b2c86'],['Sumar',3,'#b8146a'],['PSOE',0,'#c8141c'],['PP',1,'#1257a8'],['VOX',2,'#35701a'],['SALF',5,'#5f5a52']];
  LAND = [['Andalusia','Andalucía'],['Aragon','Aragón'],['Asturias'],['Balearic Islands','Baleares'],['Canary Islands','Canarias'],['Cantabria'],['Castilla-La Mancha'],['Castile and León','Castilla y León'],['Catalonia','Cataluña'],['Valencia','C. Valenciana'],['Extremadura'],['Galicia'],['Madrid'],['Murcia'],['Navarre','Navarra'],['Basque Country','País Vasco'],['La Rioja']];
  ART = ['la vivienda', 'la economía', 'la inmigración', 'el Gobierno', 'la calidad del empleo', 'la política en general', 'la corrupción', 'la sanidad', 'el paro', 'la conducta política', 'el futuro de los jóvenes', 'los extremismos'];
  choose(i) {
    const p = this.state.pick.slice(), at = p.indexOf(i);
    if (at >= 0) { this.setState({slot: at, one: at}); return; }
    p[this.state.slot] = i; this.setState({pick: p, one: this.state.slot, slot: (this.state.slot + 1) % 3, mine: true});
  }
  trioShare(p) {
    const [a, b, c] = p.slice().sort((x, y) => x - y); let n = 0;
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { if (i === a && j === b && k === c) return this.trio[n]; n++; }
    return 0;
  }
  both2(i, j) { return (this.pair[i][j] * this.Y[2][i] + this.pair[j][i] * this.Y[2][j]) / 200; }
  hang(i, x, k, max, lw, fs) {
    const w = this.state.w, y = this.state.year, l = this.L[y][i], r = this.R[y][i], a = (r - l) / (r + l) * max, len = this.Y[y][i] * k, q = a * Math.PI / 180;
    const at = this.state.pick.indexOf(i), on = at >= 0, sz = this.size(this.Y[y][i], w < 760 ? .68 : 1), far = len - 2, color = on ? this.TONE[at] : '#8b908d', nm = this.num(this.Y[y][i], sz, 30), end = x + Math.sin(q) * far, lx = Math.max(lw / 2 + 4, Math.min(w - lw / 2 - 4, end));
    return {name: this.name(i), v: this.pct(this.Y[y][i]), on, x: x + 'px', len: len.toFixed(1) + 'px', rot: (-a).toFixed(2) + 'deg', ...nm, mark: this.mark(sz, color, nm.vin ? (on ? '#e3e5e1' : '#17181a') : '', this.END === 'wedge' ? (-a).toFixed(2) + 'deg' : '') + `; position: relative; left: ${(end - lx).toFixed(1)}px`, color, ink: on ? this.TONE[at] : '#595d5d',
      thick: on ? '5px' : '2px', half: on ? '-2.5px' : '-1px', wt: on ? 700 : 400,
      lx: lx.toFixed(1) + 'px', ly: (Math.cos(q) * far).toFixed(1) + 'px', lw: lw + 'px', lm: -lw / 2 + 'px', fs: (on ? fs + (w < 760 ? 0 : 2) : fs) + 'px', ns: on ? '30px' : fs + 'px', go: () => this.choose(i)};
  }
  // How a thread ends. The mark is drawn to scale: block and wedge by area, slab by width.
  END = 'block';
  size(v, k) { const q = Math.sqrt(v), n = {block: [q * 17.5 * k, q * 17.5 * k], slab: [v * 2.6 * k, 20 * Math.sqrt(k)], wedge: [q * 12.5 * k, q * 12.5 * k]}[this.END]; return n.map((x) => Math.max(5, Math.round(x))); }
  mark([w, h], color, ink, turn) { return `display: ${ink ? 'flex' : 'block'}; align-items: center; justify-content: center; flex: none; box-sizing: border-box; width: ${w}px; height: ${h}px; margin: 0 auto ${this.END === 'block' ? 6 : 4}px; background: ${color}; ${this.END === 'wedge' ? 'clip-path: polygon(0 0, 100% 0, 50% 100%);' : ''} ${turn ? `transform-origin: 50% 0; transform: rotate(${turn});` : ''} color: ${ink || 'inherit'}; font-size: ${Math.max(13, Math.round(w * .37))}px; line-height: 1; font-weight: 800; letter-spacing: -.045em`; }
  // the number goes inside a block that can hold it
  num(v, s, min) { const t = this.pct(v), inside = this.END === 'block' && s[0] >= (min || 34); return inside ? {vin: t, vout: ''} : {vin: '', vout: t}; }
  shape(x, y, w, h) { return this.END === 'wedge' ? `M${x - w / 2} ${y}h${w}l${-w / 2} ${h}z` : `M${x - w / 2} ${y}h${w}v${h}h${-w}z`; }
  // One thread per person, one coloured length per answer they share with the reader.
  crowd(pick, N, seen, w, ph) {
    const s = pick.map((i) => this.Y[2][i]), t = seen ? 100 / N : 0, d = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => Math.max(0, this.both2(pick[a], pick[b]) - this.trioShare(pick)));
    const one = [s[0] - d[0] - d[1] - t, s[1] - d[0] - d[2] - t, s[2] - d[1] - d[2] - t].map((v) => Math.max(0, v));
    const cells = [[[], 100 - one[0] - one[1] - one[2] - d[0] - d[1] - d[2] - t], [[0], one[0]], [[1], one[1]], [[2], one[2]], [[0, 1], d[0]], [[0, 2], d[1]], [[1, 2], d[2]]];
    const M = seen ? N - 1 : N, sum = cells.reduce((a, c) => a + c[1], 0), n = cells.map((c) => { const e = c[1] / sum * M; return {k: c[0], n: Math.floor(e), r: e % 1}; });
    let left = M - n.reduce((a, c) => a + c.n, 0); n.slice().sort((a, b) => b.r - a.r).slice(0, left).forEach((c) => c.n++);
    if (seen) n.push({k: [0, 1, 2], n: 1});
    const sp = (w - (ph ? 34 : 72)) / N, seg = ph ? 62 : 74, p = ['', '', ''], stairs = [0, 0, 0, 0], end = [0, 0, 0, 0]; let c0 = '', at = 0, bobs = ['', '', ''];
    n.forEach((c) => { for (let i = 0; i < c.n; i++) { const x = ((at + .5) * sp).toFixed(2); if (!c.k.length) c0 += `M${x} 7v${seg * .5}`; c.k.forEach((z, q) => { p[z] += `M${x} ${7 + q * seg}v${seg}`; });
      if (c.k.length === 3) bobs = [0, 28, 56].map((o) => this.shape(+x, 7 + 3 * seg - 2 + o, ...{block: [26, 26], slab: [32, 12], wedge: [26, 26]}[this.END])); at++; } stairs[c.k.length] += c.n; end[c.k.length] = at; });
    const T = (a, b) => this.T(a, b), text = [T('share none', 'no coinciden'), T('share one', 'coinciden en una'), T('share two', 'coinciden en dos'), T('named all three', 'nombró las tres')];
    const list = stairs.map((v, i) => ({n: v, t: text[i], y: (i ? 7 + i * seg : 7 + seg * .5) + (i === 3 ? 34 : 12) + 'px', al: i && (end[i] * sp > 130) ? 'right' : 'left', side: i && (end[i] * sp > 130) ? `right: ${(w - end[i] * sp + (i === 3 ? sp + (ph ? 22 : 26) : i === 2 && !seen ? sp * .5 + 10 : 4)).toFixed(1)}px` : `left: ${i ? 4 : ph ? 20 : 72}px`})).filter((v) => v.n);
    return {c0, p, bobs, stairs: list, h: 7 + (seen ? 3 * seg + 90 : 2 * seg + 66) + (ph ? 110 : 190), last: [(N - .5) * sp, seen ? 7 + 3 * seg + 84 : 7 + 2 * seg + 62], shared: N - stairs[0], S: (sp * .74).toFixed(2), counts: pick.map((_, j) => n.reduce((a, c) => a + (c.k.includes(j) ? c.n : 0), 0)), text: list.map((v) => v.n + ' ' + v.t).join(', ')};
  }
  renderVals() {
    const c = this.common(), {w, pick, slot, tab, year, one, party} = this.state, ph = c.ph, T = (a, b) => this.T(a, b), es = this.state.lang === 'es', P = (v) => this.pct(v);
    const seq = ph ? [one] : [0, 1, 2], inner = w - (ph ? 40 : 144), gapX = ph ? 0 : 64, colW = ph ? inner : (inner - 2 * gapX) / 3, fw = colW - 20, shown = ph ? [one] : [0, 1, 2];
    const each = (f) => shown.map((j) => ({name: this.name(pick[j]), color: this.TONE[j], ...f(pick[j], j)}));
    const side = 132, step = (w - side - 226) / 11;
    const beams = ph
      ? [[T('← Named more on the left', '← Más en la izquierda'), ''], [T('Named by both sides', 'De ambos lados'), ''], ['', T('Named more on the right →', 'Más en la derecha →')]].map(([left, right], n) => ({left, right, h: ['350px', '244px', '280px'][n],
        items: this.ORD.slice(n * 4, n * 4 + 4).map((i, j) => this.hang(i, (n === 0 ? 62 : n === 1 ? 46 : 34) + j * (w - 100) / 3.3, 5.6, 26, 86, 13))}))
      : [{left: T('← Named more by voters of the left', '← La nombran más los votantes de la izquierda'), right: T('Named more by voters of the right →', 'La nombran más los votantes de la derecha →'), h: '836px', items: this.ORD.map((i, j) => this.hang(i, side + j * step, 10, 42, 108, 15))}];
    // how many said the same
    const share = this.trioShare(pick), rare = share < .1, raw = 100 / share, grain = raw < 100 ? 1 : raw < 300 ? 10 : 50, odds = rare ? 1000 : Math.round(raw / grain) * grain, seen = odds <= 200, N = seen ? odds : 100;
    const cr = this.crowd(pick, N, seen, w, ph), from = ph ? 0 : w * .44, span = ph ? w : w * .56 - 72;
    const drops = pick.map((i, j) => ({x: (from + span * (j + .5) / 3).toFixed(1) + 'px', color: this.TONE[j], mark: this.mark(this.size(this.Y[2][i], ph ? .5 : .62), this.TONE[j]), name: this.name(i), a: T(`${cr.counts[j]} of these ${N}`, `${cr.counts[j]} de estas ${N}`), b: T(`${Math.round(this.first[i] / this.Y[2][i] * cr.counts[j])} said it first`, `${Math.round(this.first[i] / this.Y[2][i] * cr.counts[j])} la dijeron primero`)}));
    // Spain's or yours
    const ages = ['18–24', '25–34', '35–44', '45–54', '55–64', T('65 and over', '65 o más')], cx = colW / 2, r = 72;
    const mine_ = each((i, j) => {
      const a = this.Y[2][i], b = this.pers[i], q = a / b, len = (v, o) => Math.max(86, 146 + (v - o) * 4.2);
      const verdict = q > 1.8 ? T('Far more Spain’s problem than their own', 'Mucho más de España que suyo') : q > 1.12 ? T('More Spain’s problem than their own', 'Más de España que suyo') : q < .7 ? T('Far more their own problem than Spain’s', 'Mucho más suyo que de España') : q < .89 ? T('More their own problem than Spain’s', 'Más suyo que de España') : T('As much their own problem as Spain’s', 'Tan suyo como de España');
      const gaps = this.age3.map((s, m) => [s[i] - this.persAge[m][i], m]).sort((x, y) => Math.abs(y[0]) - Math.abs(x[0]))[0], m = gaps[1];
      return {verdict, ends: [[a, b, -1, T('for Spain', 'para España')], [b, a, 1, T('for themselves', 'para sí')]].map(([v, o, d, name]) => { const z = this.size(v, 1), nm = this.num(v, z, 40); return {name, ...nm, mark: this.mark(z, this.TONE[j], nm.vin && '#e3e5e1'), color: this.TONE[j], x: cx + d * r + 'px', cord: len(v, o).toFixed(1) + 'px', th: '5px', vf: '36px', nf: '16px', bot: len(v, o) + z[1] - (nm.vin ? 34 : 0)}; }),
        note: T(`Of those who name it for Spain, ${P(this.both[i])} also name it for themselves. The widest gap is at ages ${ages[m]}: ${P(this.age3[m][i])} for Spain, ${P(this.persAge[m][i])} for themselves.`,
          `De quienes la nombran para España, el ${P(this.both[i])} también la nombra como propia. La mayor distancia está entre los de ${ages[m]}${m < 5 ? ' años' : ''}: ${P(this.age3[m][i])} para España, ${P(this.persAge[m][i])} para sí.`)};
    });
    const pulleyH = Math.ceil(r + 3 + Math.max(...mine_.flatMap((m) => m.ends.map((e) => e.bot))) + 66) + 'px';
    const any = pick.reduce((a, i) => a + this.Y[2][i], 0) - this.both2(pick[0], pick[1]) - this.both2(pick[0], pick[2]) - this.both2(pick[1], pick[2]) + share;
    // since when
    const n = this.S.length, ck = ph ? 4.2 : 5, tw = ph ? fw - 40 : fw, sx = tw / n, reach = Math.ceil(100 / sx), hiAll = Math.max(...shown.map((j) => Math.max(...this.S.map((s) => s[2][pick[j]])))), sg = (v) => (Math.round(v) ? v < 0 ? '−' : '+' : '') + Math.abs(Math.round(v)), the = (x) => (/Islands|Country/.test(x) ? 'the ' : '') + x;
    // Lower lines sit just under each issue's own data, in steps, so two of them are level or clearly apart.
    const snap = (...v) => Math.ceil(Math.max(...v) / 26) * 26 + 'px';
    const times = each((i) => { const s = this.S.map((x) => x[2][i]), dl = this.L[2][i] - this.L[0][i], dr = this.R[2][i] - this.R[0][i]; return {d: s.map((v, m) => `M${((m + .5) * sx).toFixed(1)} 7v${(v * ck).toFixed(1)}`).join(''),
      verdict: T(`Since the first year: ${sg(dl)} points on the left, ${sg(dr)} on the right`, `Desde el primer año: ${sg(dl)} puntos en la izquierda, ${sg(dr)} en la derecha`),
      low: snap(Math.max(...s.slice(0, reach)) * ck + 73, Math.max(...s.slice(-reach)) * ck + 73, Math.max(...s) * ck + 26), v0: P(s[0]), v1: P(s[n - 1]), ...((a, b, q) => ({gapT: 7 + Math.min(a, b) * ck + 'px', gapH: Math.max(4, Math.abs(b - a) * ck) + 'px', gapN: sg(q), gapY: (b >= a ? 7 + b * ck + 6 : 7 + b * ck - 28) + 'px', gapL: T(`${sg(q)} points from first to last`, `${sg(q)} puntos del primero al último`)}))(s[0], s[n - 1], Math.round(s[n - 1]) - Math.round(s[0])), y0: Math.max(...s.slice(0, reach)) * ck + 15 + 'px', y1: Math.max(...s.slice(-reach)) * ck + 15 + 'px'}; });
    // who
    const arm = colW * .34, piv = 26, E = this.ends, two = [
      [this.L[2], this.R[2], T('of left voters', 'de la izquierda'), T('of right voters', 'de la derecha'), T('the left', 'la izquierda'), T('the right', 'la derecha')],
      [this.age3[0], this.age3[5], T('aged 18–24', 'de 18 a 24 años'), T('aged 65 and over', 'de 65 o más'), T('the youngest', 'los más jóvenes'), T('the oldest', 'los mayores')],
      [E.sex[0], E.sex[1], T('of women', 'de las mujeres'), T('of men', 'de los hombres'), T('women', 'las mujeres'), T('men', 'los hombres')],
      [E.income[0], E.income[1], T('in homes under €1,100 a month', 'en hogares de menos de 1.100 € al mes'), T('in homes over €3,900 a month', 'en hogares de más de 3.900 € al mes'), T('low-income homes', 'los hogares de menos renta'), T('high-income homes', 'los hogares de más renta')],
      [E.town[0], E.town[1], T('in towns under 10,000 people', 'en municipios de menos de 10.000 hab.'), T('in cities over 400,000', 'en ciudades de más de 400.000'), T('small towns', 'los pueblos'), T('big cities', 'las grandes ciudades')]];
    const scales = each((i, j) => {
      if (tab === 5) {
        const v = this.G.map(([name, g, color]) => ({name, color, raw: this.g3[g][i]})), hi = v.reduce((a, b) => (b.raw > a.raw ? b : a)), lo = v.reduce((a, b) => (b.raw < a.raw ? b : a));
        return {verdict: T(`Heaviest for ${hi.name}, lightest for ${lo.name}`, `Más para ${hi.name}, menos para ${lo.name}`), ends: v.map((p, m) => ({...p, x: (m + .5) * colW / 6 + 'px', y: '7px', cord: (p.raw * 3.1).toFixed(1) + 'px', th: '7px', bh: this.size(p.raw, ph ? .37 : .42)[1], mark: this.mark(this.size(p.raw, ph ? .37 : .42), p.color), vin: '', vout: P(p.raw), vf: w < 350 ? '18px' : '21px', nf: w < 350 ? '11px' : '13px', pad: 50}))};
      }
      const t = two[tab], l = t[0][i], r = t[1][i], lean = (r - l) / (r + l), a = lean * 24, q = a * Math.PI / 180, who = lean < 0 ? t[4] : t[5];
      const verdict = Math.abs(lean) < .08 ? T('Weighs about the same on both', 'Pesa casi igual en ambos') : Math.abs(lean) > .8 ? T(`Weighs almost only on ${who}`, `Pesa casi solo en ${who}`) : T(`Weighs more on ${who}`, `Pesa más en ${who}`);
      return {verdict, tilt: a.toFixed(2) + 'deg', ends: [l, r].map((v, s) => { const d = s ? 1 : -1, b = this.size(v, 1), nm = this.num(v, b, 40); return {name: t[2 + s], ...nm, mark: this.mark(b, this.TONE[j], nm.vin && '#e3e5e1'), color: this.TONE[j], x: (colW / 2 + d * (arm * Math.cos(q) - 3.5)).toFixed(1) + 'px', y: (piv + d * arm * Math.sin(q)).toFixed(1) + 'px', th: '7px', cord: '46px', bh: b[1] - (nm.vin ? 34 : 0), vf: '36px', nf: '16px', pad: tab > 2 ? 104 : 66}; })};
    });
    const mkTabs = (names, now, key) => names.map((name, i) => ({name, on: i === now, go: () => this.setState({[key]: i}), line: i === now ? '#b8141b' : 'transparent', color: '#17181a'}));
    const mid = (j) => (ph ? w / 2 : 72 + colW / 2 + j * (colW + gapX)), hc = cr.h, [lx, ly] = cr.last, eh = ph ? 230 : 330, endX = ph ? 42 : mid(0);
    // The person with all three hands one thread to each column; at the end the threads meet again.
    const fan = (j, k) => { const x = mid(j), y0 = ly - (seen ? [58, 30, 2][k] : 0), t = ph ? 60 : 46 + (2 - j) * 34, yb = hc - t, d = Math.min(ph ? 50 : 80, Math.abs(lx - x) / 2 || 1); return `M${lx.toFixed(1)} ${y0}V${(yb - d).toFixed(1)}Q${lx.toFixed(1)} ${yb.toFixed(1)} ${(lx - d).toFixed(1)} ${yb.toFixed(1)}H${(x + d).toFixed(1)}Q${x.toFixed(1)} ${yb.toFixed(1)} ${x.toFixed(1)} ${Math.min(hc, yb + d).toFixed(1)}V${hc}`; };
    const join = (j) => { const x = mid(j), m = endX, yb = eh * .42; return x === m ? `M${m} 0V${eh - 128}` : `M${x} 0C${x} ${yb} ${m} ${yb * .7} ${m} ${eh - 128}`; };
    const F = [0, 1, 2].map((j) => (ph ? (j === one ? fan(0, j) : 'M0 0') : fan(j, j))), J3 = [0, 1, 2].map((j) => (ph ? (j === one ? join(0) : 'M0 0') : join(j))), eb = [0, 1, 2].map((k) => this.shape(endX, eh - 130 + k * 42, ...{block: [40, 40], slab: [ph ? 44 : 130, 20], wedge: [40, 38]}[this.END]));
    // where
    const wk = 3.4, whereW = fw / 17, tops = shown.map((j) => Math.max(...this.ccaa.map((x) => x[pick[j]])));
    const wheres = each((i, j) => { const v = this.ccaa.map((x, m) => ({v: x[i], n: es ? this.LAND[m][1] || this.LAND[m][0] : this.LAND[m][0]})).sort((a, b) => b.v - a.v), clear = this.spread[i] > 26.3, a = v[0], b = v[16];
      return {verdict: clear ? T(`From ${P(a.v)} in ${the(a.n)} to ${P(b.v)} in ${the(b.n)}`, `Del ${P(a.v)} en ${a.n} al ${P(b.v)} en ${b.n}`) : T('Much the same everywhere', 'Casi igual en todas partes'), low: snap(...v.map((x, m) => x.v * wk + 23 + x.n.length * (clear && (m < 3 || m > 15) ? 7.4 : 6.7))), items: v.map((x, m) => { const lit = clear && (m < 3 || m > 15); return {name: x.n, x: (m * whereW).toFixed(1) + 'px', len: (x.v * wk + 7).toFixed(1) + 'px', th: lit ? '5px' : '3px', color: lit || !clear ? this.TONE[j] : '#8b908d', ink: lit ? '#17181a' : '#595d5d', wt: lit ? 700 : 400}; })}; });
    // votes
    const lo = this.loy[party], PN = ['PSOE', 'PP'][party], loomW = (fw - 26) / 2, dest = {u: T('undecided', 'indecisos'), o: T('smaller parties', 'partidos menores'), b: T('blank or spoilt', 'blanco o nulo'), p: 'PP', v: 'VOX', s: 'PSOE', m: 'Sumar', d: 'Podemos', f: 'SALF', a: T('would not vote', 'no votaría')};
    const loom = (v) => { const held = Math.round(v / 5); let a = '', b = ''; for (let i = 0; i < 20; i++) { const x = (i + .5) * loomW / 20, cut = Math.floor((i + 1) * (20 - held) / 20) > Math.floor(i * (20 - held) / 20); if (!cut) a += `M${x.toFixed(1)} 7v158`; else { const s = 34 + (i * 37 % 5) * 9, d = i % 2 ? 1 : -1; b += `M${x.toFixed(1)} 7v${s}q0 12 ${4 * d} 17M${x.toFixed(1)} 165v-${14 + (i * 23 % 4) * 5}q0 -8 ${-4 * d} -11`; } } return {held: a, cut: b}; };
    const votes = each((i, j) => { const few = lo.nw[i] < 200, s = lo.sig[i], d = Math.round(Math.abs(lo.with[i] - lo.without[i])), to = lo.to[i].map(([k, v]) => [dest[k], P(v)]);
      return {verdict: few ? T(`Only ${lo.nw[i]} interviews: read with care`, `Solo ${lo.nw[i]} entrevistas: con cautela`) : s < 0 ? T(`The ${PN} loses more of the voters who name it`, `El ${PN} pierde más entre quienes la nombran`) : s > 0 ? T(`The ${PN} keeps more of the voters who name it`, `El ${PN} conserva más entre quienes la nombran`) : T('No clear difference', 'Sin diferencia clara'),
        looms: [[lo.with[i], this.TONE[j], T(`of those who name it would vote ${PN} again`, `de quienes la nombran volvería a votar al ${PN}`)], [lo.without[i], '#7b807e', T('of everyone else would', 'del resto lo haría')]].map(([v, color, t]) => ({...loom(v), color, v: P(v), t})),
        note: T('Of those who name it, today: ', 'De quienes la nombran, hoy: ') + `${to[0][0]} ${to[0][1]}, ${to[1][0]} ${to[1][1]}.`}; });
    // tied: more often than everyone names it, allowing for the limit of three answers
    const tk = 3.4, ties = each((i, j) => { const it = this.pair[i].map((v, k) => ({v, k, q: v / this.Y[2][k]})).filter((x) => x.k !== i).sort((a, b) => b.q - a.q).slice(0, 3), top = it[0], up = top.q > 1.08;
      return {verdict: up ? T(`Tied most to ${this.name(top.k) === 'Young people’s prospects' || !/^(The|[A-Z])/.test(this.name(top.k)) ? this.name(top.k).toLowerCase() : this.name(top.k).replace(/^The /, 'the ').replace(/^[A-Z]/, (x) => x.toLowerCase())}`, `Suele venir con ${this.ART[top.k]}`) : T('Hangs on its own, tied to no other worry', 'Cuelga sola, sin atarse a ninguna otra'),
        items: it.map((x) => ({name: this.name(x.k), v: P(x.v), mark: this.mark(this.size(x.v, .5), this.TONE[j]), len: (x.v * tk + 7).toFixed(1) + 'px', avg: (this.Y[2][x.k] * tk + 5.5).toFixed(1) + 'px', all: T('everyone: ', 'todos: ') + P(this.Y[2][x.k])}))}; });
    const q = [T('What is the main problem in Spain today?', '¿Cuál es el principal problema que existe actualmente en España?'), T('And the second?', '¿Y el segundo?'), T('And the third?', '¿Y el tercero?')];
    return {...c, source: c.source.replace('By electorate, by age and by combination of answers:', 'Everything below the three answers, except the threads over time:').replace('Por electorado, edad y combinación de respuestas:', 'Todo lo que sigue a las tres respuestas, salvo los hilos en el tiempo:')
        + T(' First year: October 2023 to October 2024. Left: Podemos, Sumar and PSOE. Right: PP, VOX and SALF. Spain’s or yours: the same people are also asked which problems affect them most personally, again up to three. Communities: most have about 950 interviews, so differences of under 6 points can be chance. Votes: people who say they voted for the party in July 2023, by whether they would vote for it today; naming a worry goes with leaving or staying, it does not prove the cause.',
            ' Primer año: de octubre de 2023 a octubre de 2024. Izquierda: Podemos, Sumar y PSOE. Derecha: PP, VOX y SALF. De España o suyo: a las mismas personas se les pregunta también qué problemas les afectan más personalmente, de nuevo hasta tres. Comunidades: la mayoría ronda las 950 entrevistas, así que diferencias de menos de 6 puntos pueden ser azar. Voto: personas que dicen haber votado al partido en julio de 2023, según si hoy lo volverían a votar; nombrar una preocupación acompaña a irse o quedarse, no prueba la causa.'),
      headPad: ph ? '6px 20px 20px' : '10px 72px 34px', h1: ph ? (es ? Math.min(42, Math.floor((w - 40) / 7.8)) + 'px' : '56px') : (es ? '76px' : '104px'), h2: ph ? '36px' : '58px', gap: ph ? '46px' : '84px', headGap: ph ? '10px' : '30px', vh: ph ? '0px' : '92px', tabF: ph ? '15px' : '17px',
      years: [[0, T('First year', 'Primer año')], [2, T('Last twelve months', 'Últimos doce meses')]].map(([i, name]) => ({name, on: i === year, go: () => this.setState({year: i}), line: i === year ? '#b8141b' : 'transparent', color: i === year ? '#b8141b' : '#4b4e50'})),
      beams, slipBox: ph ? 'order: -1; padding: 8px 20px 44px' : 'position: absolute; left: 44%; right: 72px; bottom: 74px', slipPad: ph ? '8px 18px 22px' : '12px 36px 32px', answer: ph ? (es ? '26px' : '30px') : (es ? '46px' : '52px'),
      lines: q.map((t, i) => ({q: t, a: this.name(pick[i]), mark: this.mark(ph ? {block: [22, 22], slab: [26, 10], wedge: [24, 22]}[this.END] : {block: [32, 32], slab: [38, 14], wedge: [34, 31]}[this.END], this.TONE[i]).replace(/margin: [^;]+/, 'margin: 0'), color: this.TONE[i], on: i === slot, go: () => this.setState({slot: i, one: i}), rule: i === slot ? '4px solid #a3201a' : '2px solid #1b1714', hint: i === slot ? T('tap a weight', 'toca un peso') : ''})),
      names: pick.map((i, j) => ({name: this.name(i), on: j === one, go: () => this.setState({one: j}), line: j === one ? this.TONE[j] : 'transparent', color: this.TONE[j]})),
      drops, dropH: ph ? '0px' : '110px', dropW: ph ? (w - 20) / 3 + 'px' : span / 3 + 'px', dropM: ph ? -(w - 20) / 6 + 'px' : -span / 6 + 'px', dropLen: ph ? '54px' : '96px', dropF: ph ? '16px' : '26px',
      matchD: 'block', matchMin: ph ? '0px' : '310px', matchHead: ph ? `padding: ${196 + (w < 350 ? 24 : 0) + (es ? 20 : 0) + (pick.some((i) => this.name(i).length > 12) ? 20 : 0)}px 0 26px` : `width: ${Math.round(w * .44 - 110)}px; padding: 72px 0 40px`,
      oneIn: rare ? T('Fewer than 1 in 1,000 people named all three', 'Menos de 1 de cada 1.000 personas nombró las tres') : T(`About 1 in ${odds} people named all three`, `Cerca de 1 de cada ${odds} personas nombró las tres`),
      oneSub: seen ? T('Each thread is a person. It grows a length for every answer they share with the slip.', 'Cada hilo es una persona. Crece un tramo por cada respuesta que comparte con la papeleta.') : T('Each thread is a person. Nobody among these 100 shares all three.', 'Cada hilo es una persona. Nadie entre estas 100 comparte las tres.'),
      c0: cr.c0, s0: cr.p[0], s1: cr.p[1], s2: cr.p[2], b0: cr.bobs[0], b1: cr.bobs[1], b2: cr.bobs[2], stairs: cr.stairs, crowdText: cr.text, crowdBeam: `M0 0h${w}v7h-${w}z`, crowdW: w, crowdH: cr.h + 'px', crowdS: cr.S, stairF: ph ? '28px' : '36px',
      three: `repeat(${ph ? 1 : 3}, minmax(0, 1fr))`, threeGap: gapX + 'px', colW, fw,
      mineT: T('Spain’s problem, or theirs?', '¿De España o suyo?'), mine_, pulleyH, wheel: `M${cx - r} ${r + 3}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0`, axle: `M${cx - 7} ${r + 3}a7 7 0 1 1 14 0a7 7 0 1 1 -14 0`, rope: `M${cx - r} ${r + 3}a${r} ${r} 0 0 1 ${2 * r} 0`, ropeY: r + 3 + 'px',
      run: seq.map((j) => ({x: mid(j) + 'px', color: this.TONE[j]})), thPx: ph ? '4px' : '5px', thM: ph ? '-2px' : '-2.5px', thW: ph ? 4 : 5, f0: F[0], f1: F[1], f2: F[2], fc0: this.TONE[0], fc1: this.TONE[1], fc2: this.TONE[2],
      e0: J3[0], e1: J3[1], e2: J3[2], eb0: eb[0], eb1: eb[1], eb2: eb[2], endH: eh + 'px', endPad: ph ? '20px' : '72px', endF: ph ? '40px' : '76px', endT: T(`${P(any)} of people named at least one of your three`, `El ${P(any)} nombró al menos una de tus tres`),
      secTop: ph ? '70px' : '120px', colTop: ph ? '14px' : '34px', plate: ph ? '8px' : '22px', h2w: ph ? '100%' : '860px', frameOut: '0px', frameIn: '8px', party6: tab === 5, noteH: ph ? '0px' : '63px', tabW: ph ? '300px' : (es ? '560px' : '884px'),
      since: T('Since when?', '¿Desde cuándo?'), times, timeH: hiAll * ck + 72 + 'px', timeW: tw, timeOut: ph ? '0 0 0 40px' : '0', gapX0: ph ? '-50px' : '-44px', timeS: (sx * .36).toFixed(1), from: this.month(this.S[0][0]), to: this.month(this.S[n - 1][0]),
      whom: T('Who carries it?', '¿A quién le pesa?'), tabs: mkTabs([T('Left and right', 'Izquierda y derecha'), T('Young and old', 'Jóvenes y mayores'), T('Women and men', 'Mujeres y hombres'), T('Low and high income', 'Rentas bajas y altas'), T('Town and city', 'Pueblo y ciudad'), T('Party by party', 'Partido a partido')], tab, 'tab'), scales, pairs: tab !== 5, pivot: piv + 'px', armL: '16%',
      scaleH: Math.ceil(Math.max(...scales.map((x) => Math.max(...x.ends.map((e) => parseFloat(e.y) + parseFloat(e.cord) + e.bh + e.pad))))) + 'px', endW: tab === 5 ? colW / 6 + 'px' : '130px', endM: tab === 5 ? -colW / 12 + 'px' : '-65px',
      whereT: T('Where does it weigh most?', '¿Dónde pesa más?'), wheres, whereH: Math.max(...tops) * wk + 150 + 'px', whereW: whereW.toFixed(1) + 'px',
      votesT: T('Does it cut ties with a party?', '¿Rompe el lazo con el partido?'), parties: mkTabs([T('Voted PSOE in 2023', 'Votó PSOE en 2023'), T('Voted PP in 2023', 'Votó PP en 2023')], party, 'party'), votes, loomW, loomBeams: `M0 0h${loomW}v7h-${loomW}zM0 165h${loomW}v7h-${loomW}z`,
      tied: T('What comes tied to it?', '¿Qué viene atado?'), ties};
  }
}

const host = document.getElementById('cw');
const load = (f) => fetch('../data/spain/' + f).then((r) => { if (!r.ok) throw new Error(f + ': ' + r.status); return r.json(); });
Promise.all([load('worries-23j-29n.json?v=20261230'), load('worries-depth.json?v=20261230')])
  .then(([base, deep]) => new Worries(base, deep, host, document.getElementById('cw-view')))
  .catch((err) => {
    console.error('citizens-worries:', err);
    host.innerHTML = '<p class="cw-note" data-es="Esta lectura no ha podido cargar sus datos.">This reading could not load its data.</p>';
    SPL.apply(host);
  });
})();
