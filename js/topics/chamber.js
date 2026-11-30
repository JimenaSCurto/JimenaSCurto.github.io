/* ──────────────────────────────────────────────────────────────────
   Layout decoration: "chamber" — used by Mapping the Rhetoric.

   The Congreso has 350 seats arranged in arcs, and that shape is the
   page's main background element: a real hemicycle, generated from
   the party facet in the manifest (each group's colour and its seat
   count), laid out the way the chamber is actually laid out — left
   to right, the arcs filled from the inside out.

   It is decoration, so it is aria-hidden and sits behind everything.
   But it is decoration that is *true*: the arithmetic is the real
   arithmetic, which is the only reason it earns the space.

   This topic declares no sections, so the engine never calls a
   gateway for it. The hemicycle mounts itself off the topic:ready
   event instead.
   ────────────────────────────────────────────────────────────────── */

(function () {
  document.addEventListener("topic:ready", (e) => {
    const topic = e.detail.topic;
    if (topic.layout !== "chamber") return;
    mount(topic);
  });

  function mount(topic) {
    const party = (topic.facets || {}).party || {};
    const order = party.order || Object.keys(party.values || {});
    // The admin edits seats as text, so coerce rather than trusting
    // the type — a "121" that stays a string quietly breaks the sums.
    const groups = order
      .map((k) => ({ key: k, ...(party.values || {})[k] }))
      .map((g) => ({ ...g, seats: Math.max(0, Math.round(Number(g.seats) || 0)) }))
      .filter((g) => g.seats > 0);

    if (!groups.length) return;

    const layer = document.createElement("div");
    layer.className = "tp-chamber";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = hemicycle(groups);
    document.body.prepend(layer);

    // The legend is the honest half: the picture is decoration, the
    // numbers beside it are the thing the picture is drawn from.
    document.addEventListener("topic:view", (ev) => {
      layer.dataset.view = ev.detail.view;
    });
  }

  /* ── Seat geometry ───────────────────────────────────────────── */

  // Seats are laid out in concentric rows across a half-annulus. Each
  // row holds as many seats as its radius allows, so the rows stay
  // evenly spaced instead of the outer ones looking sparse.
  function seatPositions(total, rows, rInner, rOuter) {
    const weights = [];
    for (let i = 0; i < rows; i++) {
      weights.push(rInner + ((rOuter - rInner) * i) / (rows - 1));
    }
    const sum = weights.reduce((a, b) => a + b, 0);

    // Hand out seats row by row, carrying the rounding error forward
    // so the rows always add up to exactly `total`.
    const counts = [];
    let handed = 0, carry = 0;
    weights.forEach((w, i) => {
      const exact = (w / sum) * total + carry;
      let n = Math.round(exact);
      carry = exact - n;
      if (i === rows - 1) n = total - handed;
      counts.push(n);
      handed += n;
    });

    // Sweep every row through the same angle, then read all the seats
    // back in one left-to-right order — that is the order the benches
    // are filled in, and it is what makes the blocs contiguous.
    const seats = [];
    counts.forEach((n, row) => {
      const r = weights[row];
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const angle = Math.PI - t * Math.PI;      // π → 0, i.e. left → right
        seats.push({ angle, r, row, t });
      }
    });
    seats.sort((a, b) => b.angle - a.angle || a.row - b.row);
    return seats;
  }

  function hemicycle(groups) {
    const total = groups.reduce((a, g) => a + (g.seats || 0), 0);
    const W = 1000, rOuter = 460, rInner = 230;
    const H = rOuter + 40;
    const cx = W / 2, cy = rOuter + 10;
    const seats = seatPositions(total, 11, rInner, rOuter);

    let i = 0;
    const circles = [];
    groups.forEach((g) => {
      for (let k = 0; k < g.seats; k++) {
        const s = seats[i++];
        if (!s) break;
        const x = cx + Math.cos(s.angle) * s.r;
        const y = cy - Math.sin(s.angle) * s.r;
        circles.push(
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7"` +
          ` fill="${g.color || "#b8902a"}" class="tp-seat"` +
          ` style="--i:${i}"><title>${g.label || g.key}</title></circle>`);
      }
    });

    // The rostrum: the thing every one of those seats is facing.
    const rostrum =
      `<rect x="${cx - 54}" y="${cy - 16}" width="108" height="22" rx="4" class="tp-rostrum"/>`;

    return `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax meet" class="tp-chamber-svg">
        <g class="tp-chamber-seats">${circles.join("")}</g>
        ${rostrum}
      </svg>`;
  }
})();
