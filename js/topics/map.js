/* ──────────────────────────────────────────────────────────────────
   Gateway layout: "map" — used by the Electoral Analysis topic.

   The world, drawn once and baked into the repo at
   data/maps/world-110m.svg: Natural Earth 1 projection, 110m
   resolution, one <path data-iso="ES"> per country. No CDN, no
   projection library, nothing to load at runtime but one file.

   A country is lit only if the manifest declares a section for it —
   section.iso is the ISO 3166-1 alpha-2 code the map is keyed on.
   Hovering a lit country says what is actually in it, category by
   category; a country that is set up but still empty says that,
   rather than pretending.

   Everything here is progressive. If the map file cannot be fetched
   the generic index of sections is drawn instead, and the page is
   complete — it just isn't a map.
   ────────────────────────────────────────────────────────────────── */

window.TopicGateways = window.TopicGateways || {};

window.TopicGateways.map = function (ctx) {
  const { host, esc, sections, hrefFor, pubsIn, categoriesFor, accentOf, countLabel } = ctx;

  // The index is written first and kept: it is the keyboard and
  // small-screen route into the same countries, and the fallback if
  // the map never arrives.
  host.innerHTML = `
    <div class="tp-map">
      <div class="tp-map-stage" id="tp-map-stage">
        <div class="tp-map-loading">plotting the world…</div>
      </div>
      <div class="tp-map-tip" id="tp-map-tip" role="status" aria-live="polite" hidden></div>
    </div>
    <div class="tp-map-index">
      <div class="tp-map-index-head">Covered</div>
      ${ctx.genericGateway()}
    </div>`;

  const stage = host.querySelector("#tp-map-stage");
  const tip = host.querySelector("#tp-map-tip");

  // iso → section, upper-cased so a manifest written in lower case works.
  const byIso = new Map();
  sections.forEach((s) => { if (s.iso) byIso.set(String(s.iso).toUpperCase(), s); });

  fetch("../data/maps/world-110m.svg")
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then((text) => {
      const doc = new DOMParser().parseFromString(text, "image/svg+xml");
      const svg = doc.querySelector("svg");
      if (!svg) throw new Error("no <svg> in the map file");
      dress(svg);
      stage.innerHTML = "";
      stage.appendChild(svg);
      wire(svg);
    })
    .catch((err) => {
      console.warn("map gateway: falling back to the index —", err);
      host.querySelector(".tp-map").remove();
      host.querySelector(".tp-map-index-head").textContent = "Covered countries";
    });

  /* ── Drawing ─────────────────────────────────────────────────── */

  function dress(svg) {
    svg.removeAttribute("id");
    svg.setAttribute("class", "tp-world");
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "World map of the countries this observatory covers");
    svg.removeAttribute("aria-hidden");

    const vb = (svg.getAttribute("viewBox") || "0 0 1000 520").split(/\s+/).map(Number);
    const W = vb[2], H = vb[3];
    const NS = "http://www.w3.org/2000/svg";

    // A graticule under the land: enough to read as a projection,
    // faint enough never to compete with a lit country.
    const grid = document.createElementNS(NS, "g");
    grid.setAttribute("class", "tp-graticule");
    for (let i = 1; i < 12; i++) {
      const l = document.createElementNS(NS, "line");
      l.setAttribute("x1", (W / 12) * i); l.setAttribute("x2", (W / 12) * i);
      l.setAttribute("y1", 0); l.setAttribute("y2", H);
      grid.appendChild(l);
    }
    for (let i = 1; i < 6; i++) {
      const l = document.createElementNS(NS, "line");
      l.setAttribute("y1", (H / 6) * i); l.setAttribute("y2", (H / 6) * i);
      l.setAttribute("x1", 0); l.setAttribute("x2", W);
      grid.appendChild(l);
    }
    svg.insertBefore(grid, svg.firstChild);

    const land = svg.querySelector("#world-land");
    if (land) land.setAttribute("class", "tp-land");

    // Light the covered countries and make them reachable.
    svg.querySelectorAll("path[data-iso]").forEach((path) => {
      const s = byIso.get((path.dataset.iso || "").toUpperCase());
      if (!s) return;
      const n = pubsIn(s.key).length;
      path.setAttribute("class", `tp-country ${n ? "has-pubs" : "is-quiet"}`);
      path.style.setProperty("--swatch", accentOf(s));
      path.style.setProperty("--swatch-2", s.color2 || accentOf(s));
      path.dataset.section = s.key;

      // Wrapped in an SVG <a> so it is a real, keyboard-reachable link
      // rather than a click handler on a shape.
      const a = document.createElementNS(NS, "a");
      a.setAttribute("href", hrefFor(s.key));
      a.setAttribute("class", "tp-country-link");
      a.setAttribute("aria-label", `${s.label} · ${countLabel(n)}`);
      path.parentNode.insertBefore(a, path);
      a.appendChild(path);

      // A ring that sits over the country and pulses, so a covered
      // country is findable on a world map without hunting for it.
      const box = path.getBBox();
      const mark = document.createElementNS(NS, "circle");
      mark.setAttribute("class", "tp-country-mark");
      mark.setAttribute("cx", box.x + box.width / 2);
      mark.setAttribute("cy", box.y + box.height / 2);
      mark.setAttribute("r", Math.max(9, Math.max(box.width, box.height) * 0.75));
      mark.style.setProperty("--swatch", accentOf(s));
      a.appendChild(mark);
    });
  }

  /* ── Interaction ─────────────────────────────────────────────── */

  function wire(svg) {
    const show = (path, ev) => {
      const s = sections.find((x) => x.key === path.dataset.section);
      if (!s) return;
      tip.hidden = false;
      tip.style.setProperty("--swatch", accentOf(s));
      tip.innerHTML = tipHtml(s);
      place(ev, path);
    };

    svg.addEventListener("pointerover", (e) => {
      const path = e.target.closest(".tp-country");
      if (path) show(path, e);
    });
    svg.addEventListener("pointermove", (e) => {
      const path = e.target.closest(".tp-country");
      if (path && !tip.hidden) place(e, path);
    });
    svg.addEventListener("pointerout", (e) => {
      if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest(".tp-country")) {
        tip.hidden = true;
      }
    });
    // Keyboard: the same panel, pinned to the country itself.
    svg.addEventListener("focusin", (e) => {
      const path = e.target.closest(".tp-country-link")?.querySelector(".tp-country");
      if (path) show(path, null);
    });
    svg.addEventListener("focusout", () => { tip.hidden = true; });

    function place(ev, path) {
      const stageBox = stage.getBoundingClientRect();
      let x, y;
      if (ev) {
        x = ev.clientX - stageBox.left;
        y = ev.clientY - stageBox.top;
      } else {
        const b = path.getBoundingClientRect();
        x = b.left + b.width / 2 - stageBox.left;
        y = b.top - stageBox.top;
      }
      // Keep the panel inside the stage rather than off the edge of it.
      const w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.max(8, Math.min(stageBox.width - w - 8, x - w / 2)) + "px";
      tip.style.top = Math.max(8, y - h - 16) + "px";
    }
  }

  function tipHtml(s) {
    const total = pubsIn(s.key).length;
    // Only the categories that actually hold something — the same rule
    // the section page follows, so the hover never promises more than
    // the page delivers.
    const rows = categoriesFor(s)
      .map((c) => ({ c, n: pubsIn(s.key, c.key).length }))
      .filter((r) => r.n > 0);

    return `
      <div class="tp-tip-head">
        <span class="tp-tip-flag" aria-hidden="true"></span>
        <b>${esc(s.label)}</b>
        ${s.full ? `<i>${esc(s.full)}</i>` : ""}
      </div>
      ${rows.length ? `
        <ul class="tp-tip-list">
          ${rows.map(({ c, n }) => `
            <li><span>${esc(c.label)}</span><b>${String(n).padStart(2, "0")}</b></li>`).join("")}
        </ul>
        <div class="tp-tip-foot">${esc(countLabel(total))} · click to open</div>`
      : `
        <div class="tp-tip-quiet">${esc(s.note || "")}</div>
        <div class="tp-tip-foot">the page is built (nothing published yet)</div>`}`;
  }
};
