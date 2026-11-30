/* ──────────────────────────────────────────────────────────────────
   Gateway layout: "roads" — used by the Museo del Prado topic.

   The argument the page is making is that there is no single right
   way through a collection, so the navigation is drawn as exactly
   that: one origin, seven routes leaving it, each arriving at a
   different question about what a painting is.

   The routes are real curves, measured off the cards after layout
   and redrawn on resize, so they always meet the card they belong to
   — nothing here is a fixed illustration that drifts out of register
   at an unexpected width.

   Without JS, or with reduced motion, the cards are a plain grid of
   links and the curves either never appear or appear already drawn.
   ────────────────────────────────────────────────────────────────── */

window.TopicGateways = window.TopicGateways || {};

window.TopicGateways.roads = function (ctx) {
  const { host, esc, sections, hrefFor, pubsIn, categoriesFor, accentOf, countLabel, reduceMotion } = ctx;

  host.innerHTML = `
    <div class="tp-roads">
      <svg class="tp-roads-lines" id="tp-roads-lines" aria-hidden="true" preserveAspectRatio="none"></svg>
      <div class="tp-roads-origin" aria-hidden="true">
        <span class="tp-roads-dot"></span>
        <span class="tp-roads-origin-label">one collection</span>
      </div>
      <div class="tp-roads-grid" id="tp-roads-grid">
        ${sections.map(roadCard).join("")}
      </div>
    </div>`;

  const svg = host.querySelector("#tp-roads-lines");
  const grid = host.querySelector("#tp-roads-grid");
  const origin = host.querySelector(".tp-roads-origin");

  draw();
  addEventListener("resize", debounce(() => { draw(); relight(); }, 120), { passive: true });
  if (document.fonts) document.fonts.ready.then(() => { draw(); relight(); });

  // Hovering a road dims the other six — the point being that a road
  // is a choice, not a filter. The curve belongs to the card, but it
  // lives in a sibling <svg>, so the two are lit together from here.
  const wrap = host.querySelector(".tp-roads");
  function light(key) {
    wrap.dataset.lit = key || "";
    svg.querySelectorAll(".tp-road-line").forEach((path) => {
      path.classList.toggle("is-lit", !!key && path.dataset.road === key);
    });
  }

  grid.addEventListener("pointerover", (e) => {
    const card = e.target.closest(".tp-road");
    light(card && card.dataset.road);
  });
  grid.addEventListener("pointerout", (e) => {
    if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest(".tp-road")) light(null);
  });
  grid.addEventListener("focusin", (e) => {
    const card = e.target.closest(".tp-road");
    if (card) light(card.dataset.road);
  });
  grid.addEventListener("focusout", () => light(null));

  /* ── A card ──────────────────────────────────────────────────── */

  function roadCard(s, i) {
    const n = pubsIn(s.key).length;
    const cats = categoriesFor(s);
    return `
      <a class="tp-road ${n ? "has-pubs" : "is-quiet"}"
         data-road="${esc(s.key)}"
         href="${hrefFor(s.key)}"
         style="--swatch:${esc(accentOf(s))}">
        <span class="tp-road-num">${String(i + 1).padStart(2, "0")}</span>
        <span class="tp-road-label">${esc(s.label)}</span>
        ${s.full ? `<span class="tp-road-full">${esc(s.full)}</span>` : ""}
        ${s.blurb ? `<span class="tp-road-blurb">${esc(s.blurb)}</span>` : ""}
        ${cats.length ? `
          <span class="tp-road-cats">
            ${cats.slice(0, 4).map((c) => `<i>${esc(c.label)}</i>`).join("")}
            ${cats.length > 4 ? `<i class="tp-road-more">+${cats.length - 4}</i>` : ""}
          </span>` : ""}
        <span class="tp-road-foot">
          <span>${esc(countLabel(n))}</span>
          <span class="tp-road-go">take it <span class="tp-arrow">→</span></span>
        </span>
      </a>`;
  }

  /* ── The curves ──────────────────────────────────────────────── */

  function draw() {
    const box = host.querySelector(".tp-roads").getBoundingClientRect();
    if (!box.width) return;
    svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    svg.setAttribute("width", box.width);
    svg.setAttribute("height", box.height);

    const o = origin.getBoundingClientRect();
    const ox = o.left + o.width / 2 - box.left;
    const oy = o.top + o.height / 2 - box.top;

    const NS = "http://www.w3.org/2000/svg";
    svg.innerHTML = "";
    [...grid.children].forEach((card, i) => {
      const c = card.getBoundingClientRect();
      const tx = c.left - box.left;                 // the card's left edge
      const ty = c.top + c.height / 2 - box.top;    // ...at its middle
      // One control point out of the origin, one into the card, so
      // every route leaves the same way and arrives its own way.
      const d = `M${ox} ${oy} C${ox + (tx - ox) * 0.45} ${oy}, ${tx - (tx - ox) * 0.35} ${ty}, ${tx} ${ty}`;

      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("class", "tp-road-line");
      path.dataset.road = card.dataset.road;
      path.style.setProperty("--swatch", card.style.getPropertyValue("--swatch"));

      svg.appendChild(path);

      // Ink the route on. The length can only be measured once the
      // path is in the document, so this has to happen after append.
      if (!reduceMotion && path.getTotalLength) {
        const L = path.getTotalLength();
        path.style.strokeDasharray = L;
        path.style.strokeDashoffset = L;
        path.style.opacity = "";
        path.style.animation = `roadInk 1.1s cubic-bezier(0.22,1,0.36,1) ${0.15 + i * 0.07}s forwards`;
      }
    });
  }

  // draw() throws the paths away, so anything lit has to be re-lit.
  function relight() {
    const key = wrap.dataset.lit;
    if (key) light(key);
  }

  function debounce(fn, ms) {
    let t;
    return () => { clearTimeout(t); t = setTimeout(fn, ms); };
  }
};
