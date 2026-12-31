/* ──────────────────────────────────────────────────────────────────
   Two Spaniards walk apart (projects/02-who-votes.html).

   Reads data/spain/who-votes-29n.json (build/who_votes_fit/pack.py) and
   draws the page's template from it. The figures inside sentences come
   from the file; what a sentence claims about them ("almost double",
   "level under 35") is written here, so re-read steps() and words()
   whenever the file is rebuilt. Words are pairs: T('English', 'Español').
   ────────────────────────────────────────────────────────────────── */
(function () {
"use strict";
const T = WV.T;

class Story extends WV.Page {
  state = {w: 0};
  narrow = 960;
  constructor(d) { super(); this.ST = d.stages; this.V = d.ladder; this.MA = d.mass; this.MC = d.manual; this.TR3 = d.kept; this.TR1 = d.keptBefore; this.n = [d.stagesN[0], d.stagesN[1]]; this.total = d.meta.interviews; }
  get TRAIT() { return {religion: T('Religion', 'Religión'), ccaa: T('Region of Spain', 'Comunidad autónoma'), clase: T('Class, in their words', 'Clase, en sus palabras'), sexo: T('Sex', 'Sexo'), edad: T('Age', 'Edad'), estudios: T('Education', 'Estudios'), ocupacion: T('Occupation', 'Ocupación'), ingresos: T('Household income', 'Ingresos del hogar'), tamuni: T('Size of town', 'Tamaño del municipio'), nacimiento: T('Birthplace', 'Lugar de nacimiento')}; }

  // The river: a heading for both, or one for him and one for her, and the text between them.
  steps(P) {
    const S = this.ST, [psoe, pp, vox] = S[0][0], y = S[1][0], he = S[2][0][2], she = S[2][1][2];
    return [
      [T('We know nothing about them', 'No sabemos nada de ellos'),
        T(`Both have the same odds, those of the whole country on 29 November: PP ${P(pp)}, PSOE ${P(psoe)}, VOX ${P(vox)}.`, `Los dos tienen las mismas probabilidades, las del conjunto del país el 29 de noviembre: PP ${P(pp)}, PSOE ${P(psoe)}, VOX ${P(vox)}.`)],
      [T('Both are under 35', 'Los dos tienen menos de 35 años'),
        T(`Still the same person. But the two big parties lose their distance: PP and PSOE at ${P(y[1])}, VOX at ${P(y[2])}.`, `Siguen siendo la misma persona, pero los dos grandes partidos pierden su ventaja: PP y PSOE en el ${P(y[1])}, VOX en el ${P(y[2])}.`)],
      [[T('He is a man', 'Él es hombre'), T('She is a woman', 'Ella es mujer')],
        T(`Same age, and his chance of having voted VOX is almost double hers: ${P(he)} against ${P(she)}.`, `La misma edad, y la probabilidad de que él haya votado a VOX es casi el doble que la de ella: ${P(he)} frente a ${P(she)}.`)],
      [[T('He is Catholic by name', 'Él es católico no practicante'), T('She is not religious', 'Ella no es religiosa')],
        T('VOX is now two in five votes among men like him. Among women like her it falls below 10%.', 'VOX se lleva ya dos de cada cinco votos entre los hombres como él. Entre las mujeres como ella baja del 10\u00a0%.')],
      [[T('He says “low-\u2060income or poor”', 'Él dice «clase baja o pobre»'), T('She says “working class”', 'Ella dice «clase trabajadora»')],
        T(`The last answer is the word they pick for themselves. He ends at ${P(S[4][0][2])} VOX. She ends at ${P(S[4][1][2])}, with seven in ten for PSOE or Frente Amplio.`, `La última respuesta es la palabra que eligen para definirse. Él acaba con un ${P(S[4][0][2])} de VOX. Ella, con un ${P(S[4][1][2])}, y con siete de cada diez votos para el PSOE o el Frente Amplio.`)],
    ];
  }

  words(P) {
    const m = this.MC, [nHe, nShe] = this.n, R = Math.round, f = this.ST[4];
    return {
      h1a: T('Two Spaniards', 'Dos españoles'), h1b: T('walk apart', 'se distancian'),
      intro: T('They start as anybody: same country, same odds for every party. Then each gives four answers. Follow the colours down to see how people like them voted on 29 November 2026.', 'Empiezan siendo cualquiera: el mismo país, las mismas probabilidades para cada partido. Después, cada uno da cuatro respuestas. Sigue los colores hacia abajo para ver cómo votó la gente como ellos el 29 de noviembre de 2026.'),
      goT: T('How do people like you vote?', '¿Cómo vota la gente como tú?'),
      endHe: T('He is under 35, Catholic by name, and calls himself low-income or poor.', 'Él tiene menos de 35 años, es católico no practicante y se considera de clase baja o pobre.'),
      endShe: T('She is under 35, not religious, and calls herself working class.', 'Ella tiene menos de 35 años, no es religiosa y se considera de clase trabajadora.'),
      endN: T(`An estimate fitted to the official count. His last figure rests on ${nHe.n} interviews, so read it as ${R(f[0][2])} give or take ${nHe.moe}. Hers rests on ${nShe.n}, give or take ${nShe.moe} for VOX.`, `Es una estimación ajustada al recuento oficial. La última cifra de él se apoya en ${nHe.n} entrevistas: léela como ${R(f[0][2])}, con ${nHe.moe} puntos arriba o abajo. La de ella se apoya en ${nShe.n}, con ${nShe.moe} puntos arriba o abajo para VOX.`),
      lawH: T('Religion gives a vote away. Income barely whispers.', 'La religión delata el voto. Los ingresos apenas lo insinúan.'),
      lawT: T('How much each answer tells you about someone’s vote, on a scale from 0 (nothing) to 1 (everything). Asking about Mass tells you about three times as much as asking about money.', 'Cuánto dice cada respuesta sobre el voto de alguien, en una escala de 0 (nada) a 1 (todo). Preguntar por la misa dice unas tres veces más que preguntar por el dinero.'),
      massH: T('Among practising Catholics, grandparents are PP. Their grandchildren are split between PP and VOX', 'Entre los católicos practicantes, los abuelos son del PP. Sus nietos se reparten entre el PP y VOX'),
      massN: this.state.w < this.narrow ? T('Each block is the leading party and its lead in points, at the age above it. “=” means the gap is inside the margin of error.', 'Cada bloque es el partido que va por delante y su ventaja en puntos, a la edad que marca arriba. «=» significa que la diferencia cabe en el margen de error.') : T('Each block is the leading party and its lead in points, at the age above it. “Level” means the gap is inside the margin of error.', 'Cada bloque es el partido que va por delante y su ventaja en puntos, a la edad que marca arriba. «Empate» significa que la diferencia cabe en el margen de error.'),
      wordT: T('The word weighs more than the work', 'Pesa más la palabra que el trabajo'),
      wordN: T(`All these people do manual or farm work. What changes is the class they say they belong to, marked on the pyramid. VOX took ${P(m[4][1].v[2])} of those who say “low-income or poor” and ${P(m[3][1].v[2])} of those who say “working class”.`, `Todas estas personas hacen trabajo manual o del campo. Lo que cambia es la clase a la que dicen pertenecer, marcada en la pirámide. VOX se llevó el ${P(m[4][1].v[2])} de quienes dicen «baja o pobre» y el ${P(m[3][1].v[2])} de quienes dicen «trabajadora».`),
      keptH: T('Every big party lost more of its 2023 voters, except VOX', 'Todos los grandes partidos perdieron a más de sus votantes de 2023, salvo VOX'),
      keptN: T(`Where each party’s 2023 voters went on 29 November, among those who voted. Two years ago PP was keeping ${P(this.TR1.pp.pp)} of them. It kept ${P(this.TR3.pp.pp)}, and one in nine went to VOX. Frente Amplio, which took Sumar’s place, kept half of Sumar’s voters. A quarter went to PSOE.`, `Adónde fueron el 29 de noviembre los votantes de 2023 de cada partido, entre quienes votaron. Hace dos años el PP retenía al ${P(this.TR1.pp.pp)}. Retuvo al ${P(this.TR3.pp.pp)}, y uno de cada nueve se fue a VOX. El Frente Amplio, que ocupó el lugar de Sumar, retuvo a la mitad de los votantes de Sumar. Una cuarta parte se fue al PSOE.`),
      foot: T(`The ballot is secret, so this is an estimate. It takes ${SPL.num(this.total)} CIS interviews from November 2025 to October 2026 that named a vote and reweights them until every party matches the provisional official count of 29 November 2026 in every region, votes from abroad not included. Shares are of valid votes, and blank votes count with other parties. Frente Amplio includes its regional allies and Compromís. PP includes its list with UPN in Navarre. “Two years ago” is what people told CIS from October 2023 to October 2024. The first scale is Cramér’s V between each trait and the vote; ideology, 0.37, is left out because it is nearly the vote itself. Class is the one people give themselves.`,
        `El voto es secreto, así que esto es una estimación. Parte de ${SPL.num(this.total)} entrevistas del CIS, de noviembre de 2025 a octubre de 2026, que declararon un voto, y las repondera hasta que cada partido coincide con el recuento oficial provisional del 29 de noviembre de 2026 en cada comunidad, sin el voto desde el extranjero. Los porcentajes son sobre voto válido, y el voto en blanco cuenta con los otros partidos. El Frente Amplio incluye a sus aliados autonómicos y a Compromís. El PP incluye su lista con UPN en Navarra. «Hace dos años» es lo que la gente dijo al CIS de octubre de 2023 a octubre de 2024. La primera escala es la V de Cramér entre cada rasgo y el voto; la ideología, 0,37, se queda fuera porque es casi el propio voto. La clase es la que cada persona se atribuye.`),
    };
  }

  segs(v, W) { const o = {}; this.VK.forEach((k, i) => o[k] = v[i]); return this.stack(this.LR.map(k => [k, o[k]]), W); }
  stack(l, W) { const s = l.reduce((a, q) => a + q[1], 0); return l.map(([k, v]) => { const w = v / s * W; return {v, c: this.C[k], f: this.on(this.C[k]), t: w > 40 ? (w > (v < 9.5 ? 40 : 53) ? this.pct(v, w < 66) : Math.round(v)) : '', nm: w > this.N[k].length * 7.8 + 18 ? this.N[k] : '', fs: w > 110 ? '30px' : '20px', p: w > 58 ? '10px' : w > 40 ? '6px' : '0'}; }); }
  river(a, b, W) {
    const cum = v => { let s = 0; const o = {}; this.VK.forEach((k, i) => o[k] = v[i]); const t = v.reduce((x, y) => x + y, 0); return this.LR.map(k => { const r = [s / t * 100, (s + o[k]) / t * 100, o[k]]; s += o[k]; return r; }); };
    const A = cum(a), B = cum(b), d = this.LR.map((k, i) => ({c: this.C[k], d: 'M' + A[i][0] + ',0C' + A[i][0] + ',35 ' + B[i][0] + ',30 ' + B[i][0] + ',62L' + B[i][0] + ',100L' + (B[i][1] + .15) + ',100L' + (B[i][1] + .15) + ',62C' + (B[i][1] + .15) + ',30 ' + (A[i][1] + .15) + ',35 ' + (A[i][1] + .15) + ',0Z'}));
    const t = this.LR.map((k, i) => { const w = (B[i][1] - B[i][0]) / 100 * W; return {x: B[i][0] + '%', w: B[i][1] - B[i][0] + '%', px: w, v: Math.round(B[i][2]), n: w > this.N[k].length * 8.8 + 4 ? this.N[k] : '', f: this.on(this.C[k]), fs: w > 90 ? '38px' : w > 44 ? '26px' : '18px'}; }).filter(q => q.px > 26);
    return [d, t, this.VK.map((k, i) => this.N[k] + ' ' + this.pct(b[i])).join(', ')];
  }
  renderVals() {
    const b = this.base(), {ph, W} = b, S = this.ST, P = v => this.pct(v), full = this.state.w, rw = ph ? (full - 6) / 2 : (full - 2 * 0) * .345;
    const steps = this.steps(P);
    const stages = steps.map((x, i) => { const p = S[Math.max(0, i - 1)], c = S[i], L = this.river(p[0], c[0], rw), R = this.river(p[1], c[1], rw); const two = Array.isArray(x[0]); return {both: !two, split: two, h: two ? '' : x[0], l: two ? x[0][0] : '', r: two ? x[0][1] : '', t: x[1], hgt: (ph ? (i ? 230 : 130) : (i ? 330 : 250)) + 'px', L: L[0], Lt: L[1], la: T('Him: ', 'Él: ') + L[2], R: R[0], Rt: R[1], ra: T('Her: ', 'Ella: ') + R[2]}; });
    const bleed = Math.max(0, (Math.min(full, 1440) - W) / 2) + Math.max(0, (full - 1440) / 2), ladder = this.V.map(([k, v]) => { const key = k === 'religion' || k === 'ingresos'; return {n: this.TRAIT[k], v: SPL.num(v, 2), w: v / .24 * (ph ? W * .5 : W * .66) + bleed + 'px', h: v * (ph ? 460 : 560) + 'px', wt: key ? 800 : 500, fs: k === 'religion' ? (ph ? '26px' : '44px') : ph ? '17px' : '22px'}; });
    const X = i => i * 200, Y = v => 420 - v / 68 * 420, ln = (f, k, y) => f.map((q, i) => (i ? 'L' : 'M') + X(i) + ',' + Y(q[y].v[k])).join(''), M = this.MA;
    const rev = (k) => M.map((q, i) => 'L' + X(5 - i) + ',' + Y(M[5 - i][1].v[k])).join('');
    const cross = (() => { for (let i = 0; i < 5; i++) { const a = M[i][1].v[2] - M[i][1].v[1], c = M[i + 1][1].v[2] - M[i + 1][1].v[1]; if (a > 0 && c <= 0) return [i, a / (a - c)]; } })(), cx = X(cross[0] + cross[1]), cy = Y(M[cross[0]][1].v[1] + cross[1] * (M[cross[0] + 1][1].v[1] - M[cross[0]][1].v[1]));
    const poly = (k1, k2, from, to) => { const a = [], c = []; for (let i = from; i <= to; i++) { a.push(X(i) + ',' + Y(M[i][1].v[k1])); c.unshift(X(i) + ',' + Y(M[i][1].v[k2])); } return from === 0 ? 'M' + a.join('L') + 'L' + cx + ',' + cy + 'L' + c.join('L') + 'Z' : 'M' + cx + ',' + cy + 'L' + a.join('L') + 'L' + c.join('L') + 'Z'; };
    const lh = ph ? 340 : 480, yy = v => Y(v) / 420 * (lh - 34) + 'px', big = ph ? '24px' : '34px', pk = this.ink('#1C7CD6'), vk = this.ink('#63B22F');
    const massT = [{x: '0%', tx: '0', bg: ph ? 'none' : '#ffffff', y: `calc(${yy(M[0][1].v[2])} - ${ph ? 52 : 42}px)`, t: 'VOX ' + P(M[0][1].v[2]), c: vk, fs: ph ? '20px' : big}, {x: '0%', tx: '0', bg: ph ? 'none' : '#ffffff', y: `calc(${yy(M[0][1].v[1])} + ${ph ? 52 : 42}px)`, t: 'PP ' + P(M[0][1].v[1]), c: pk, fs: ph ? '20px' : big}, {x: '100%', tx: '-100%', y: `calc(${yy(M[5][1].v[2])} + 30px)`, bg: 'none', t: 'VOX ' + P(M[5][1].v[2]), c: vk, fs: big}, {x: '100%', tx: '-100%', y: `calc(${yy(M[5][1].v[1])} - 34px)`, bg: 'none', t: 'PP ' + P(M[5][1].v[1]), c: pk, fs: big}, ...['18–24','25–34','35–44','45–54','55–64','65+'].map((t, i) => ({x: i * 20 + '%', tx: i === 0 ? '0' : i === 5 ? '-100%' : '-50%', y: lh - 12 + 'px', t, bg: 'none', c: '#434b58', fs: ph ? '14px' : '17px'}))];
    const lead = [0, 1].map(y => ({t: y ? T('On 29 November it was level with VOX under 35', 'El 29 de noviembre empató con VOX entre los menores de 35') : T('Two years ago PP led at every age', 'Hace dos años el PP ganaba en todas las edades'), sw: y ? 9 : 2.5, da: y ? 'none' : '7 6', c: M.map((q, i) => { const d = q[y].v[1] - q[y].v[2], p = d > 0 ? 'pp' : 'vox', s = q[y].v[1] + q[y].v[2], tie = Math.abs(d) < 1.96 * Math.sqrt((s * 100 - d * d) / q[y].ne), n = tie ? (ph ? '=' : T('Level', 'Empate')) : '+' + Math.round(Math.abs(d)); return {c: tie ? '#d3d7dd' : this.C[p], f: tie ? '#15181d' : this.on(this.C[p]), t: ph || tie ? n : this.N[p] + ' ' + n, fs: ph ? '15px' : W < 1000 ? '18px' : '24px'}; })}));
    const names = {4: T('Low-income or poor', 'Clase baja o pobre'), 1: T('Middle class', 'Clase media'), 2: T('Lower-middle class', 'Clase media-baja'), 3: T('Working class', 'Clase trabajadora')};
    const rows = [1, 2, 3, 4].map(k => ({n: names[k], p: [0, 1, 2, 3, 4].map(i => ({x: 40 - i * 10, y: i * 16.5, w: 20 + i * 20, c: i === k ? '#15181d' : '#d3d7dd'})), s: this.segs(this.MC[k][1].v, ph ? W : W - 330)}));
    const kept = ['sumar','psoe','pp','vox'].map(k => { const r = this.TR3[k], l = this.LR.map(q => [q, r[q]]).map(q => q[0] === 'otros' ? ['otros', r.otros + r.bn] : q).filter(q => q[1] >= .05); return {n: T('Voted ' + (k === 'sumar' ? 'Sumar' : this.N[k]) + ' in 2023', 'Votaron ' + (k === 'sumar' ? 'a Sumar' : this.al(k)) + ' en 2023'), a: T(`${P(this.TR1[k][k])} would have stayed two years ago, ${P(r[k])} did`, `habría repetido el ${P(this.TR1[k][k])} hace dos años; repitió el ${P(r[k])}`), s: this.stack(l, W)}; });
    return {...b, ...this.words(P), goW: ph ? '100%' : 'auto', goFs: ph ? '28px' : '30px', goGap: ph ? '0' : '14px', goPad: ph ? '24px 28px 24px 26px' : '24px 42px 24px 30px', headPad: ph ? '18px 20px 14px' : '30px 48px 34px', h1: ph ? (SPL.es ? '48px' : '52px') : '108px', cols: ph ? 'minmax(0,1fr) minmax(0,1fr)' : 'minmax(0,.345fr) minmax(0,.31fr) minmax(0,.345fr)', riverPad: '0', stages, claim: Math.min(34, (full * .31 - 88) / 2 / (SPL.es ? 6.9 : 5.9)) + 'px', claimP: Math.min(27, (full - 70) / 2 / (SPL.es ? 6.9 : 5.9)) + 'px', labB: ph ? '10px' : '14px', endTop: ph ? '30px' : '18px', endF: ph ? '17px' : '24px', endPad: ph ? '0 14px 0 20px' : '0 34px 0 48px', gap: ph ? '84px' : '140px',
      H2: 'margin: 0; max-width: 17em; font-size: ' + (ph ? '38px' : '64px') + '; line-height: 1; font-weight: 800; letter-spacing: -.04em; text-wrap: balance', H2W: 'margin: 0; max-width: 21em; font-size: ' + (ph ? '36px' : '60px') + '; line-height: 1.02; font-weight: 800; letter-spacing: -.04em; text-wrap: balance', LEAD: 'margin: 18px 0 0; max-width: 36em; font-size: 20px; line-height: 1.42; color: #434b58',
      massAria: T('PP and VOX among practising Catholics, youngest to oldest. PP: ', 'PP y VOX entre los católicos practicantes, de los más jóvenes a los mayores. PP: ') + M.map(q => P(q[1].v[1])).join(', ') + '. VOX: ' + M.map(q => P(q[1].v[2])).join(', ') + '.', ladder, bleed: bleed + 'px', stGap: ph ? '12px' : '20px', lineH: lh + 'px', massP: ln(M, 1, 1), massV: ln(M, 2, 1), massP1: ln(M, 1, 0), massV1: ln(M, 2, 0), massFillV: poly(2, 1, 0, cross[0]), massFillP: poly(1, 2, cross[0] + 1, 5), thick: ph ? 9 : 14, massT, words: rows, kept, lead, leadF: ph ? '18px' : '26px', leadH: ph ? '40px' : '56px', wRow: ph ? 'minmax(0,1fr)' : '330px minmax(0,1fr)', wGap: ph ? '10px' : '0', pyr: ph ? '58px' : '104px', pyrH: ph ? '44px' : '84px', wName: ph ? '26px' : '28px', wordGap: ph ? '30px' : '20px', wordH: ph ? '66px' : '84px'};
  }
}

WV.open(Story, 'who-votes-29n.json?v=20261230b');
})();
