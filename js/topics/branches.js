/* ──────────────────────────────────────────────────────────────────
   Gateway layout: "branches" — used by Moral Drift (08-philosophers).

   Three traditions, drawn as what the topic actually measures: a term
   plotted across a run of decades, with a line through it. Each card
   carries its own little drift plot, generated from the branch key
   so it is stable between reloads — it is an illustration of the
   method, not a reading of data that does not exist yet, and the
   card says so.

   The figures are marked aria-hidden and the card reads perfectly
   without them; nothing here carries information the text does not.
   ────────────────────────────────────────────────────────────────── */

window.TopicGateways = window.TopicGateways || {};

window.TopicGateways.branches = function (ctx) {
  const { host, esc, sections, hrefFor, pubsIn, categoriesFor, accentOf, countLabel } = ctx;

  host.innerHTML = `
    <div class="tp-branches">
      ${sections.map(branchCard).join("")}
    </div>
    <p class="tp-branches-note">
      The figures are schematic (one term, drifting across decades), which is
      the shape every publication under this topic takes. They are drawn from
      the tradition's name, not from the corpus.
    </p>`;

  function branchCard(s, i) {
    const n = pubsIn(s.key).length;
    const cats = categoriesFor(s);
    return `
      <a class="tp-branch ${n ? "has-pubs" : "is-quiet"}"
         href="${hrefFor(s.key)}"
         style="--swatch:${esc(accentOf(s))}">
        <span class="tp-branch-num">${String(i + 1).padStart(2, "0")}</span>
        <span class="tp-branch-plot" aria-hidden="true">${plot(s.key, accentOf(s))}</span>
        <span class="tp-branch-label">${esc(s.label)}</span>
        ${s.full ? `<span class="tp-branch-full">${esc(s.full)}</span>` : ""}
        ${s.note ? `<span class="tp-branch-terms">${esc(s.note)}</span>` : ""}
        ${s.blurb ? `<span class="tp-branch-blurb">${esc(s.blurb)}</span>` : ""}
        ${cats.length ? `<span class="tp-branch-cats">${
          cats.map((c) => `<i>${esc(c.label)}</i>`).join("")}</span>` : ""}
        <span class="tp-branch-foot">
          <span>${esc(countLabel(n))}</span>
          <span class="tp-branch-go">enter <span class="tp-arrow">→</span></span>
        </span>
      </a>`;
  }

  /* ── The drift figure ────────────────────────────────────────── */

  // Stable pseudo-randomness: the same branch always draws the same
  // curve, so the page does not flicker into a different shape on
  // every reload.
  function rng(seed) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return () => {
      h ^= h << 13; h >>>= 0;
      h ^= h >> 17;
      h ^= h << 5; h >>>= 0;
      return h / 4294967296;
    };
  }

  function plot(key, colour) {
    const W = 300, H = 104, PAD = 10;
    const rand = rng(key);
    const N = 9;
    const pts = [];
    // A random walk with a mild pull back to the middle: enough travel
    // to read as drift, not so much that it walks off the figure.
    let y = H / 2 + (rand() - 0.5) * 30;
    for (let i = 0; i < N; i++) {
      y += (rand() - 0.5) * 40 + (H / 2 - y) * 0.12;
      y = Math.max(PAD + 5, Math.min(H - PAD - 8, y));
      pts.push([PAD + (i * (W - PAD * 2)) / (N - 1), y]);
    }

    // A Catmull-Rom-ish smooth through the points: the drift reads as
    // continuous movement rather than as nine separate readings.
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const mx = (x1 + x2) / 2;
      d += ` C${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }

    const dots = pts.map(([x, yy], i) =>
      `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="${i === pts.length - 1 ? 3.4 : 2}"
               class="${i === pts.length - 1 ? "tp-drift-now" : "tp-drift-dot"}"/>`).join("");

    const ticks = pts.map(([x]) =>
      `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${H - 6}" y2="${H - 2}" class="tp-drift-tick"/>`).join("");

    return `
      <svg viewBox="0 0 ${W} ${H}" class="tp-drift" style="--swatch:${esc(colour)}">
        <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" class="tp-drift-axis"/>
        <path d="${d}" class="tp-drift-line"/>
        ${ticks}${dots}
      </svg>`;
  }
};
