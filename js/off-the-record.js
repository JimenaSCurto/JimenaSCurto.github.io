/* ──────────────────────────────────────────────────────────────────
   Off the Record — the gallery.

   Every artist read so far, as a wall of plates. An artist with a
   licensed portrait gets it; one without gets a plate drawn from the
   room's own light and their initials.

   Adding an artist is two file edits and no code:
     1. data/off-the-record/<slug>.json
     2. that slug added to data/off-the-record/artists.json
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const ROOT = "../data/off-the-record/";
  const EMPTY_PLATES = 3;   // the artists not read yet

  const gridEl = document.getElementById("hall-grid");
  const countEl = document.getElementById("hall-count");
  const stateEl = document.getElementById("otr-state");

  const yearOf = (r) => (r.date ? Number(r.date.slice(0, 4)) : r.year);

  function initialsFor(artist) {
    if (artist.initials) return artist.initials;
    const skip = new Set(["the", "a", "of", "and"]);
    return (artist.name || "")
      .split(/[\s,]+/)
      .filter((w) => w && !skip.has(w.toLowerCase()))
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  }

  async function load() {
    let roster;
    try {
      const res = await fetch(ROOT + "artists.json");
      if (!res.ok) throw new Error(String(res.status));
      roster = await res.json();
    } catch (err) {
      if (stateEl) {
        stateEl.textContent =
          "The roster could not be read. Serve the site over http rather than opening the file directly.";
      }
      return;
    }

    const slugs = Array.isArray(roster.artists) ? roster.artists : [];
    const artists = [];
    for (const slug of slugs) {
      try {
        const res = await fetch(ROOT + slug + ".json");
        if (!res.ok) throw new Error(String(res.status));
        const artist = await res.json();
        if (artist.published !== false) artists.push(artist);
      } catch (err) {
        console.warn("Off the Record: could not read " + slug, err);
      }
    }

    render(artists);
  }

  function render(artists) {
    gridEl.textContent = "";

    artists.forEach((a) => gridEl.appendChild(plateFor(a)));

    for (let i = 0; i < EMPTY_PLATES; i += 1) {
      const empty = document.createElement("div");
      empty.className = "plate is-empty";
      const waiting = document.createElement("span");
      waiting.className = "plate-waiting";
      waiting.textContent = "Coming soon";
      empty.appendChild(waiting);
      gridEl.appendChild(empty);
    }

    if (countEl) {
      countEl.textContent =
        artists.length === 1
          ? "One artist read so far"
          : artists.length + " artists read so far";
    }
  }

  function plateFor(artist) {
    const releases = (artist.releases || []).slice().sort((a, b) => yearOf(a) - yearOf(b));

    const plate = document.createElement("a");
    plate.className = "plate";
    plate.href = "09-off-the-record-" + artist.slug + ".html";

    if (artist.portraitPlate || artist.portrait) {
      const img = document.createElement("img");
      img.className = "plate-img";
      img.src = "../" + (artist.portraitPlate || artist.portrait);
      img.alt = "Portrait of " + artist.name;
      img.loading = "lazy";
      img.decoding = "async";
      plate.appendChild(img);
      // The portrait's provenance, in the plate's corner. An unresolved
      // licence says so rather than hiding behind a credit line.
      const c = artist.portraitCredit;
      if (c) {
        const cr = document.createElement("span");
        cr.className = "plate-credit";
        cr.textContent = (c.photographer ? "Photo: " + c.photographer : "Photographer unidentified") +
          (c.licence && c.licence !== "UNRESOLVED" ? " · " + c.licence : " · licence unresolved");
        plate.appendChild(cr);
      }
    } else {
      const voidEl = document.createElement("div");
      voidEl.className = "plate-void";
      const initials = document.createElement("span");
      initials.className = "plate-initials";
      initials.setAttribute("aria-hidden", "true");
      initials.textContent = initialsFor(artist);
      voidEl.appendChild(initials);
      plate.appendChild(voidEl);
    }

    const shade = document.createElement("div");
    shade.className = "plate-shade";
    plate.appendChild(shade);

    const foot = document.createElement("div");
    foot.className = "plate-foot";

    const name = document.createElement("h2");
    name.className = "plate-name";
    name.textContent = artist.name;
    foot.appendChild(name);

    const albums = releases.filter((r) => r.kind !== "mixtape").length;
    const meta = document.createElement("p");
    meta.className = "plate-meta";
    const span = document.createElement("span");
    span.textContent = yearOf(releases[0]) + "–" + yearOf(releases[releases.length - 1]);
    const count = document.createElement("span");
    count.className = "on";
    count.textContent = albums + (albums === 1 ? " album" : " albums");
    meta.appendChild(span);
    meta.appendChild(count);
    foot.appendChild(meta);

    // The career's sampled palette, as a hairline run under the name.
    const run = document.createElement("span");
    run.className = "plate-run";
    run.setAttribute("aria-hidden", "true");
    const first = yearOf(releases[0]);
    const last = yearOf(releases[releases.length - 1]);
    const spanYears = last - first || 1;
    const stops = releases.map(
      (r) => (r.color || "#8b9992") + " " + (((yearOf(r) - first) / spanYears) * 100).toFixed(1) + "%"
    );
    run.style.background = "linear-gradient(to right, " + stops.join(", ") + ")";
    foot.appendChild(run);

    plate.appendChild(foot);
    return plate;
  }

  load();
})();
