/* ──────────────────────────────────────────────────────────────────
   Off the Record — one artist.

   The face fills the room, the name sits over it, and the records run
   along the lower right. Whichever sleeve is under the read point is
   the one the panel above describes, so scrolling the shelf reads the
   discography rather than just moving it.

   The slug comes from <body data-artist>.
   ────────────────────────────────────────────────────────────────── */

window.OTR = window.OTR || {};

/* The selection store. The shelf writes to it; the album and discography
   sections read from it. `source` says what caused the change, so a
   subscriber can tell a scrub apart from a click and avoid scrolling the
   strip in response to the strip scrolling. */
window.OTR.selection = (function () {
  "use strict";
  let index = -1;
  let releases = [];
  const subs = [];
  return {
    init(list) { releases = list; },
    get index() { return index; },
    get release() { return releases[index] || null; },
    get releases() { return releases; },
    select(i, source) {
      if (i === index || i < 0 || i >= releases.length) return;
      index = i;
      subs.forEach((fn) => fn(releases[i], i, source || "init"));
    },
    subscribe(fn) {
      subs.push(fn);
      if (index >= 0) fn(releases[index], index, "init");
      return () => subs.splice(subs.indexOf(fn), 1);
    },
  };
})();

(function () {
  "use strict";

  const ROOT = "../data/off-the-record/";
  const slug = document.body.dataset.artist;
  const mainEl = document.getElementById("artist");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const yearOf = (r) => (r.date ? Number(r.date.slice(0, 4)) : r.year);
  const timeOf = (r) => {
    if (!r.date) return yearOf(r);
    const [y, m, d] = r.date.split("-").map(Number);
    return y + ((m - 1) * 30.4 + (d - 1)) / 365;
  };
  const LONG_DATE = { day: "numeric", month: "short", year: "numeric" };

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  async function load() {
    if (!slug) return;
    let artist;
    try {
      const res = await fetch(ROOT + slug + ".json");
      if (!res.ok) throw new Error(String(res.status));
      artist = await res.json();
    } catch (err) {
      mainEl.innerHTML =
        '<p class="otr-state">This reading could not be loaded. Serve the site over http rather than opening the file directly.</p>';
      return;
    }
    // The reading is optional: if it is missing or half-built the page is
    // exactly the hero it was before, with no error shown.
    let reading = null;
    try {
      const res = await fetch(ROOT + slug + "-tracks.json");
      if (res.ok) reading = await res.json();
    } catch (err) {
      reading = null;
    }
    render(artist, reading);
  }

  function render(artist, reading) {
    const releases = (artist.releases || []).slice().sort((a, b) => timeOf(a) - timeOf(b));
    if (!releases.length) {
      mainEl.innerHTML = '<p class="otr-state">No releases recorded yet.</p>';
      return;
    }

    mainEl.textContent = "";
    window.OTR.selection.init(releases);
    mainEl.appendChild(buildFace(artist));
    mainEl.appendChild(buildId(artist, releases));

    const shelf = buildShelf(releases);
    mainEl.appendChild(shelf.node);

    const run = buildRun(releases);
    mainEl.appendChild(run.node);

    const startAt = Math.max(0, (reading ? releases.findIndex(
      (r) => ((reading.albums[r.title] || {}).tracks || []).length) : 0));
    wireShelf(shelf, run, releases, startAt);
    mountSections(reading, releases);
  }

  /* The sections below the hero. They answer the selection store, so the
     shelf does not need to know they exist. */
  function mountSections(reading, releases) {
    if (!reading || !window.OTR.albumView) return;

    const album = window.OTR.albumView.mount(reading, (trackIndex) => {
      // Picking a song is a hook for later; today it only moves focus.
      void trackIndex;
    });
    mainEl.parentNode.insertBefore(album.node, mainEl.nextSibling);

    let disco = null;
    if (window.OTR.discoView) {
      // Picking from the discography drives the hero and the album view,
      // which is what makes the three screens one instrument.
      disco = window.OTR.discoView.mount(reading, (title) => {
        const i = releases.findIndex((r) => r.title === title);
        if (i >= 0) window.OTR.selection.select(i, "disco");
      });
      album.node.parentNode.insertBefore(disco.node, album.node.nextSibling);
    }

    window.OTR.selection.subscribe((release) => {
      const data = reading.albums[release.title];
      if (data) album.show(Object.assign({ title: release.title }, data));
      if (disco) disco.select(release.title);
    });

  }

  // ── The face ─────────────────────────────────────────────────
  function buildFace(artist) {
    const face = el("div", "face");
    if (artist.portrait) {
      const img = document.createElement("img");
      img.src = "../" + artist.portrait;
      img.alt = "Portrait of " + artist.name;
      img.decoding = "async";
      face.appendChild(img);
      const credit = creditFor(artist);
      if (credit) face.appendChild(credit);
    } else {
      face.appendChild(el("div", "face-void"));
      face.appendChild(
        el("p", "face-pending", "Portrait pending a licensed image")
      );
    }
    return face;
  }

  // Every picture carries its provenance, and an unresolved licence
  // says so rather than hiding behind a credit line.
  function creditFor(artist) {
    const c = artist.portraitCredit;
    if (!c) return null;
    const p = el("p", "face-credit");
    const who = c.photographer
      ? "Photograph " + c.photographer
      : "Photographer unidentified";
    p.appendChild(el("span", null, who));
    if (c.licence && c.licence !== "UNRESOLVED") {
      p.appendChild(el("span", null, c.licence));
    } else {
      p.appendChild(el("span", "warn", "Licence unresolved"));
    }
    if (c.source) {
      const a = document.createElement("a");
      a.href = c.source;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = "Source";
      p.appendChild(a);
    }
    return p;
  }

  // ── The name and the facts ───────────────────────────────────
  function buildId(artist, releases) {
    const id = el("div", "artist-id");

    const name = el("h1", "artist-name");
    const lines = Array.isArray(artist.displayName) ? artist.displayName : [artist.name];
    lines.forEach((line, i) => {
      const part = el("span", i === lines.length - 1 && lines.length > 1 ? "thin" : null, line);
      name.appendChild(part);
    });
    id.appendChild(name);

    const facts = el("dl", "artist-facts");
    const albums = releases.filter((r) => r.kind !== "mixtape").length;
    const tapes = releases.length - albums;
    const first = releases[0];
    const last = releases[releases.length - 1];

    const add = (label, value, sub) => {
      const group = document.createElement("div");
      group.appendChild(el("dt", null, label));
      const dd = el("dd", null, value);
      if (sub) dd.appendChild(el("span", "sub", sub));
      group.appendChild(dd);
      facts.appendChild(group);
    };

    if (artist.born) add("Born", String(artist.born), artist.from || undefined);
    add("First", String(yearOf(first)), first.title);
    add("Latest", String(yearOf(last)), last.title);
    add(
      "Released",
      albums + (albums === 1 ? " album" : " albums"),
      tapes ? tapes + (tapes === 1 ? " mixtape besides" : " mixtapes besides") : undefined
    );

    id.appendChild(facts);
    return id;
  }

  // ── The records ──────────────────────────────────────────────
  function buildShelf(releases) {
    const node = el("section", "shelf");
    node.setAttribute("aria-label", "The records");

    const read = el("div", "shelf-read");
    const now = el("div", "shelf-now");
    const kind = el("p", "shelf-kind", "");
    const title = el("h2", "shelf-title", "");
    const stats = el("p", "shelf-stats");
    now.appendChild(kind);
    now.appendChild(title);
    now.appendChild(stats);
    read.appendChild(now);
    node.appendChild(read);

    const strip = el("div", "shelf-strip");
    strip.setAttribute("role", "list");
    const sleeves = releases.map((r, i) => {
      const sleeve = el("button", "sleeve");
      sleeve.type = "button";
      sleeve.setAttribute("role", "listitem");
      sleeve.setAttribute(
        "aria-label",
        r.title + ", " + yearOf(r) + (r.kind === "mixtape" ? ", mixtape" : "")
      );
      sleeve.dataset.index = String(i);

      const art = el("div", "sleeve-art");
      art.style.setProperty("--tone", r.color || "#1e2422");
      sleeve.appendChild(art);
      sleeve.appendChild(el("span", "sleeve-year", String(yearOf(r))));

      strip.appendChild(sleeve);
      return sleeve;
    });
    node.appendChild(strip);

    return { node, strip, sleeves, kind, title, stats };
  }

  // ── The career line along the foot ───────────────────────────
  function buildRun(releases) {
    const node = el("div", "run");
    node.setAttribute("aria-hidden", "true");

    const first = releases[0];
    const last = releases[releases.length - 1];
    const start = timeOf(first);
    const span = timeOf(last) - start || 1;

    const rule = el("div", "run-rule");
    const marks = releases.map((r) => {
      const mark = el("span", "run-mark");
      mark.style.left = (((timeOf(r) - start) / span) * 100).toFixed(3) + "%";
      mark.style.setProperty("--tone", r.color || "#8b9992");
      rule.appendChild(mark);
      return mark;
    });
    node.appendChild(rule);

    const ends = el("div", "run-ends");
    ends.appendChild(el("span", null, String(yearOf(first))));
    ends.appendChild(el("span", null, String(yearOf(last))));
    node.appendChild(ends);

    return { node, marks };
  }

  // ── Reading ──────────────────────────────────────────────────
  function wireShelf(shelf, run, releases, startAt) {
    let current = -1;
    let readingSource = "init";

    function readAt(index) {
      if (index === current || !releases[index]) return;
      current = index;
      const r = releases[index];

      shelf.sleeves.forEach((s, i) => s.classList.toggle("is-read", i === index));
      run.marks.forEach((m, i) => m.classList.toggle("is-read", i === index));

      window.OTR.selection.select(index, readingSource);
      shelf.kind.textContent = r.kind === "mixtape" ? "Mixtape" : "Album";
      shelf.title.textContent = r.title;

      shelf.stats.textContent = "";
      const date = r.date
        ? new Date(r.date + "T00:00:00").toLocaleDateString("en-GB", LONG_DATE)
        : String(yearOf(r));
      const bits = [date];
      if (r.tracks) bits.push(r.tracks + " tracks");
      bits.push("No. " + (index + 1) + " of " + releases.length);
      bits.forEach((text, i) => {
        const span = el("span");
        if (i === 0) {
          const b = el("b", null, text);
          span.appendChild(b);
        } else {
          span.textContent = text;
        }
        shelf.stats.appendChild(span);
      });
    }

    // Whichever sleeve sits nearest the strip's reading point wins.
    function readFromScroll() {
      const box = shelf.strip.getBoundingClientRect();
      const point = box.left + Math.min(box.width * 0.18, 86);
      let best = 0;
      let bestDist = Infinity;
      shelf.sleeves.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const dist = Math.abs(r.left + r.width / 2 - point);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      });
      readAt(best);
    }

    let ticking = false;
    shelf.strip.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        readingSource = "scroll";
        readFromScroll();
        readingSource = "init";
        ticking = false;
      });
    }, { passive: true });

    // Bring a sleeve under the read point by scrolling THE STRIP, never the
    // document. scrollIntoView moves the nearest scrollable ancestor too, and
    // because this is wired to `focus` as well as `click`, that would make
    // every Tab keypress fight the page's scroll-snap.
    const bringIntoRead = (sleeve) => {
      const box = shelf.strip.getBoundingClientRect();
      const seat = sleeve.getBoundingClientRect();
      const point = Math.min(box.width * 0.18, 86);
      shelf.strip.scrollTo({
        left: shelf.strip.scrollLeft + (seat.left - box.left) - point,
        behavior: reduced ? "auto" : "smooth",
      });
    };

    // A sleeve can also be chosen outright, by pointer or keyboard.
    shelf.sleeves.forEach((sleeve, i) => {
      const choose = () => {
        readingSource = "click";
        readAt(i);
        readingSource = "init";
        bringIntoRead(sleeve);
      };
      sleeve.addEventListener("click", choose);
      sleeve.addEventListener("focus", choose);
    });

    // Place the strip before the first read, so the section below opens on
    // a record that has something in it. Bastard stays where it belongs, at
    // the head of the career, one scrub to the left.
    if (startAt > 0 && shelf.sleeves[startAt]) {
      // scrollIntoView rather than scrollLeft: the strip snaps on a
      // mandatory x axis, so an arbitrary offset is pulled straight back to
      // the nearest snap point. `auto` keeps it instant, and the page is at
      // the top here, so "nearest" moves nothing vertically.
      shelf.sleeves[startAt].scrollIntoView({
        behavior: "auto", inline: "start", block: "nearest" });
    }

    readFromScroll();
    window.addEventListener("resize", readFromScroll);
  }

  load();
})();
