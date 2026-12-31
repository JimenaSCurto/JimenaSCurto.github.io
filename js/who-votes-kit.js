/* ──────────────────────────────────────────────────────────────────
   What the two Who Votes pages share:
     projects/02-who-votes.html          js/who-votes.js
     projects/02-people-like-you.html    js/people-like-you.js

   Party names, colours and order, the way a page is drawn from its
   <template>, and the language and width it is redrawn for.
   ────────────────────────────────────────────────────────────────── */
(function () {
"use strict";

/* The template: {{name}} is a value, data-each a list, data-if a condition,
   data-click and data-keydown an action. Elements are kept between draws and only
   what changed is written, which is what lets the bars slide instead of jump.
   (The same idea as in js/citizens-worries.js, plus lists inside an <svg>.) */
function mount(tpl, host, before) {
  const get = (path, s) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), s);
  const fill = (text) => { const p = text.split(/\{\{\s*([\w.]+)\s*\}\}/); return (s) => p.map((x, i) => (i % 2 ? get(x, s) ?? '' : x)).join(''); };
  const jobs = [];
  const text = (src, write) => { const f = fill(src); let was = null; jobs.push((s) => { const v = f(s); if (v !== was) write(was = v); }); };
  const walk = (from, to, ref) => from.childNodes.forEach((n) => {
    if (n.nodeType === 3) {
      const t = to.insertBefore(document.createTextNode(n.data), ref || null);
      if (n.data.includes('{{')) text(n.data, (v) => { t.data = v; });
    } else if (n.localName === 'template') {
      // Inside an <svg> a <template> is a plain element, with its children in place.
      const inner = n.content || n, end = to.insertBefore(document.createComment(''), ref || null), rows = [], {each, as} = n.dataset, when = n.dataset.if;
      jobs.push((s) => {
        const list = each ? get(each, s) : get(when, s) ? [0] : [];
        while (rows.length > list.length) rows.pop().remove();
        list.forEach((v, i) => { (rows[i] || (rows[i] = mount(inner, to, end)))(as ? {...s, [as]: v} : s); });
      });
    } else if (n.nodeType === 1) {
      const el = to.insertBefore(n.cloneNode(false), ref || null);
      [...n.attributes].forEach((a) => {
        const on = a.name === 'data-click' ? 'click' : a.name === 'data-keydown' ? 'keydown' : '';
        if (on) { let go; jobs.push((s) => { go = get(a.value, s); }); el.removeAttribute(a.name); el.addEventListener(on, (e) => go(e)); }
        else if (a.value.includes('{{')) text(a.value, (v) => el.setAttribute(a.name, v));
      });
      walk(n, el);
    }
  });
  // Two comments fence what this draw owns, so a list can take its last row away whole.
  const from = host.insertBefore(document.createComment(''), before || null);
  walk(tpl, host, before);
  const to = host.insertBefore(document.createComment(''), before || null);
  const draw = (s) => jobs.forEach((f) => f(s));
  draw.remove = () => { for (let a = from; a;) { const next = a === to ? null : a.nextSibling; a.remove(); a = next; } };
  return draw;
}

const T = (en, es) => SPL.t(en, es);

class Page {
  C = {psoe: '#D62B2B', pp: '#1C7CD6', vox: '#63B22F', sumar: '#D63384', podemos: '#7B2D8E', salf: '#333333', otros: '#8A929E'};
  // Left to right. Every row, column and bar follows it.
  LR = ['podemos', 'sumar', 'psoe', 'otros', 'pp', 'vox', 'salf'];
  // The order of the seven shares in the data files.
  VK = ['psoe', 'pp', 'vox', 'sumar', 'podemos', 'salf', 'otros'];
  narrow = 760;
  get N() { return {psoe: 'PSOE', pp: 'PP', vox: 'VOX', sumar: 'Frente Amplio', podemos: 'Podemos', salf: 'SALF', otros: T('Other parties', 'Otros partidos')}; }
  // Spanish puts an article before some parties: el PSOE, al PP, but VOX.
  el(p) { return ({psoe: 'el ', pp: 'el ', sumar: 'el '}[p] || '') + (p === 'otros' ? 'los demás partidos' : this.N[p]); }
  de(p) { return 'de '.concat(this.el(p)).replace(/^de el /, 'del '); }
  al(p) { return 'a '.concat(this.el(p)).replace(/^a el /, 'al '); }
  // Spanish sets a space before the sign, except where a block has no room for it.
  pct(v, tight) { return Math.round(v) + (SPL.es && !tight ? SPL.NBSP + '%' : '%'); }
  rgb(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  mix(h, a, g) { const x = this.rgb(h), y = this.rgb(g || '#eef0f3'); return 'rgb(' + x.map((v, i) => Math.round(v * a + y[i] * (1 - a))).join(',') + ')'; }
  lum(c) { const f = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }
  // A party's colour, darkened until it reads as text on the page's grey.
  ink(h) { const g = this.rgb('#eef0f3'); let c = this.rgb(h); for (let i = 0; i < 18 && (this.lum(g) + .05) / (this.lum(c) + .05) < 4.6; i++) c = c.map((v) => v * .95); return 'rgb(' + c.map(Math.round).join(',') + ')'; }
  // The text colour that reads on a party's colour.
  on(h) { return h === '#63B22F' || h === '#8A929E' ? '#15181d' : '#ffffff'; }
  base() { const w = this.state.w, ph = w < this.narrow, pad = w < 760 ? 20 : 48; return {ph, wide: !ph, pad: pad + 'px', W: Math.min(w, 1440) - 2 * pad}; }
  start(host, view) {
    this.host = host; this.state.w = host.clientWidth;
    this.draw = mount(view.content, host); this.draw(this.renderVals());
    SPL.on(() => this.setState({}));
    new ResizeObserver(() => { const w = host.clientWidth; if (w && Math.abs(w - this.state.w) > 1) requestAnimationFrame(() => this.setState({w})); }).observe(host);
    if (this.started) this.started();
  }
  setState(s) { Object.assign(this.state, s); this.draw(this.renderVals()); }
}

/* open(Class, 'file.json'): fetches the page's data and draws it into #wv. */
function open(View, file) {
  const host = document.getElementById('wv');
  fetch('../data/spain/' + file).then((r) => { if (!r.ok) throw new Error(file + ': ' + r.status); return r.json(); })
    .then((data) => { const v = new View(data); v.start(host, document.getElementById('wv-view')); WV.page = v; })
    .catch((err) => {
      console.error('who-votes:', err);
      host.innerHTML = '<p class="wv-note" data-es="Esta lectura no ha podido cargar sus datos.">This reading could not load its data.</p>';
      SPL.apply(host);
    });
}

window.WV = {Page, open, T};
})();
