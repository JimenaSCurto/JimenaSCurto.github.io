/* ──────────────────────────────────────────────────────────────────
   Topic engine — one page type for every recurrent publication.

   A topic page is a shell. Everything it shows comes from its own
   manifest at data/topics/<slug>.json, so the four topics share this
   code while each keeps its own structure, taxonomy and look.

     <body class="topic-page" data-topic="01-congress">
       <div id="site-header"></div>
       <div id="topic"></div>
       <div id="project-nav"></div>

   ── The model ───────────────────────────────────────────────────

   Two levels, and a topic may use one or both.

     SECTIONS  the first thing a reader picks: a country, a road
               through a collection, a branch of philosophy. Declared
               in "sections". A topic with none (the Congress) puts
               its categories straight on the page.

     CATEGORIES  the kinds of content a section can hold: a
               post-election analysis, a party leader, a session.
               Declared once in "categories" for the whole topic, or
               per section in section.categories when the roads differ
               from one another (the Prado).

   A publication names one of each:

     { slug, num, title, desc, status, date,
       section: "es", category: "post-election" }

   ── The rule about empty things ──────────────────────────────────

   A CATEGORY with nothing published in it is not shown. Anywhere.
   The structure of a topic is carried by its gateway, which always
   prints every section, so the skeleton stays walkable without the
   reader being shown five headings with nothing under them.

   A SECTION with nothing in it is still listed in the gateway, but
   marked quiet: it cannot be opened by accident and says so.

   ── Layouts ──────────────────────────────────────────────────────

   "layout" picks how the gateway is drawn. The engine draws the
   generic one; anything richer registers itself:

     window.TopicGateways["map"] = (ctx) => { … }

   loaded from js/topics/<name>.js before this file. If a layout has
   no renderer registered, the generic gateway is used — so a broken
   or missing extra script degrades to a plain, working index.

   ── Routing ──────────────────────────────────────────────────────

   The gateway and the section pages are one document; the hash says
   which is on screen:  07-electoral.html#/es

   A publication is linked only once projects/<slug>.html exists, so
   nothing on the page can lead to a 404.
   ────────────────────────────────────────────────────────────────── */

window.TopicGateways = window.TopicGateways || {};

(function () {
  const mount = document.getElementById("topic");
  if (!mount) return;

  const slug =
    document.body.dataset.topic ||
    location.pathname.split("/").pop().replace(/\.html?$/i, "");

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let topic = null;

  fetch(`../data/topics/${encodeURIComponent(slug)}.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`no manifest for ${slug}`);
      return r.json();
    })
    .then((data) => {
      topic = normalise(data);
      document.body.dataset.layout = topic.layout;
      if (topic.accent) document.body.style.setProperty("--accent", topic.accent);
      // Per-topic decoration (the hemicycle, say) hangs off these two
      // events rather than off a timer or a second fetch of the manifest.
      document.dispatchEvent(new CustomEvent("topic:ready", { detail: { topic, ctx: context(mount) } }));
      addEventListener("hashchange", route);
      route();
    })
    .catch((err) => {
      console.error("topic.js:", err);
      mount.innerHTML = `
        <div class="topic-wrap">
          <div class="tp-empty" style="margin-top:80px">
            <p>This topic has no manifest yet.</p>
            <div class="tp-empty-note">expected data/topics/${esc(slug)}.json</div>
          </div>
        </div>`;
    });

  /* ── Manifest ─────────────────────────────────────────────────── */

  // Fill in what a hand-written or older manifest may be missing, so
  // nothing below has to keep asking whether a key is there.
  function normalise(t) {
    t.sections = t.sections || [];
    t.categories = t.categories || [];
    t.publications = t.publications || [];
    t.gateway = t.gateway || {};
    t.layout = t.layout || (t.sections.length ? "roads" : "chamber");
    t.accent = t.accent || "#b8902a";
    return t;
  }

  /* ── The two views ────────────────────────────────────────────── */

  function route() {
    const key = (location.hash.match(/^#\/(.+)$/) || [])[1];
    const section = key && topic.sections.find((s) => s.key === decodeURIComponent(key));
    if (section) renderSection(section);
    else renderGateway();
    scrollToTop();
    observeReveals();
    document.dispatchEvent(new CustomEvent("topic:view", {
      detail: { topic, section: section || null, view: section ? "section" : "gateway" },
    }));
  }

  // A hash change is a page change as far as the reader is concerned,
  // so put them back at the top — but never on the first paint, which
  // would fight a browser restoring a scroll position.
  let painted = false;
  function scrollToTop() {
    if (painted) window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    painted = true;
  }

  /* ── Gateway: masthead, brief, and the ways in ────────────────── */

  function renderGateway() {
    document.body.style.setProperty("--accent", topic.accent);
    document.body.dataset.view = "gateway";

    const hasSections = topic.sections.length > 0;
    mount.innerHTML = `
      <div class="topic-wrap">
        ${masthead()}
        ${brief()}
        <section class="tp-ways" id="tp-ways" data-tp-reveal>
          ${hasSections ? waysHead() : ""}
          <div id="tp-gateway">${hasSections ? "" : categoryList(null)}</div>
        </section>
      </div>`;

    if (hasSections) paintGateway(document.getElementById("tp-gateway"));
    linkAll(mount);
  }

  function waysHead() {
    const g = topic.gateway;
    const n = topic.sections.length;
    const unit = n === 1 ? (g.unit || "way in") : (g.unitPlural || "ways in");
    return `
      <div class="tp-ways-head">
        <h2>${esc(g.label || "Ways in")}</h2>
        <span class="tp-rule"></span>
        <span class="tp-hint">${n} ${esc(unit)}</span>
      </div>
      ${g.note ? `<p class="tp-ways-note">${esc(g.note)}</p>` : ""}`;
  }

  // Hand the gateway to the layout's own renderer if one registered
  // itself; otherwise draw the generic index of sections.
  function paintGateway(host) {
    const custom = window.TopicGateways[topic.layout];
    if (typeof custom === "function") {
      try {
        custom(context(host));
        return;
      } catch (err) {
        console.error(`topic.js: the "${topic.layout}" gateway failed, falling back`, err);
      }
    }
    host.innerHTML = genericGateway();
  }

  function genericGateway() {
    return `<div class="tp-sections">${topic.sections.map(sectionCard).join("")}</div>`;
  }

  function sectionCard(s) {
    const n = pubsIn(s.key).length;
    return `
      <a class="tp-section ${n ? "has-pubs" : "is-quiet"}"
         href="#/${encodeURIComponent(s.key)}"
         style="--swatch:${esc(accentOf(s))};--swatch-2:${esc(s.color2 || accentOf(s))}">
        <span class="tp-section-rule" aria-hidden="true"></span>
        <span class="tp-section-label">${esc(s.label)}</span>
        ${s.full ? `<span class="tp-section-full">${esc(s.full)}</span>` : ""}
        ${s.blurb ? `<span class="tp-section-blurb">${esc(s.blurb)}</span>` : ""}
        <span class="tp-section-foot">
          <span class="tp-section-count">${countLabel(n)}</span>
          <span class="tp-section-go">${n ? "open" : "laid out"} <span class="tp-arrow">→</span></span>
        </span>
      </a>`;
  }

  /* ── Section page ─────────────────────────────────────────────── */

  function renderSection(s) {
    document.body.dataset.view = "section";
    // The section's own colour takes over the page — that is what
    // "the country's colours as accent colours" means in practice.
    document.body.style.setProperty("--accent", accentOf(s));
    document.body.style.setProperty("--accent-2", s.color2 || accentOf(s));

    const pubs = pubsIn(s.key);
    mount.innerHTML = `
      <div class="topic-wrap tp-section-page">
        <header class="tp-sec-head">
          <a class="tp-back" href="#/"><span class="tp-arrow">←</span> ${esc(topic.title)}</a>
          <div class="tp-sec-dateline" data-tp-reveal>
            <span>${esc(topic.gateway.unit || "section")}</span>
            <span class="tp-dot"></span>
            <span>${esc(s.key)}</span>
            <span class="tp-spacer"></span>
            <span>${countLabel(pubs.length)}</span>
          </div>
          <h1 class="tp-sec-title" data-tp-reveal>
            <span class="tp-sec-flag" aria-hidden="true"></span>${esc(s.label)}
          </h1>
          ${s.full ? `<p class="tp-sec-full" data-tp-reveal>${esc(s.full)}${
            s.note ? ` <span class="tp-sec-note">· ${esc(s.note)}</span>` : ""}</p>` : ""}
          ${s.blurb ? `<p class="tp-sec-blurb" data-tp-reveal>${esc(s.blurb)}</p>` : ""}
        </header>
        ${categoryList(s)}
      </div>`;
    linkAll(mount);
  }

  /* ── Categories ───────────────────────────────────────────────── */

  // The rule: a category with nothing in it is not printed. When that
  // leaves nothing at all, say so once, properly, and list what the
  // page is waiting for rather than printing five empty headings.
  function categoryList(section) {
    const cats = categoriesFor(section);
    const scope = section ? section.key : null;
    const filled = cats
      .map((c) => ({ cat: c, pubs: pubsIn(scope, c.key) }))
      .filter((row) => row.pubs.length > 0);

    if (!filled.length) return emptyState(section, cats);

    return `
      <div class="tp-cats">
        ${filled.map(({ cat, pubs }) => `
          <section class="tp-cat" data-tp-reveal>
            <h2 class="tp-cat-head">
              <span class="tp-cat-label">${esc(cat.label)}</span>
              ${cat.note ? `<span class="tp-cat-note">${esc(cat.note)}</span>` : ""}
              <span class="tp-rule"></span>
              <span class="tp-hint">${String(pubs.length).padStart(2, "0")}</span>
            </h2>
            ${cat.blurb ? `<p class="tp-cat-blurb">${esc(cat.blurb)}</p>` : ""}
            <ol class="tp-list">${pubs.map(listRow).join("")}</ol>
          </section>`).join("")}
      </div>`;
  }

  function emptyState(section, cats) {
    const g = topic.gateway;
    const hint = g.emptyHint || "Nothing is published here yet.";
    return `
      <div class="tp-empty tp-empty-wide" data-tp-reveal>
        <p>${esc(hint)}</p>
        ${cats.length ? `
          <div class="tp-empty-note">${section ? "this page" : "this topic"} will hold</div>
          <ul class="tp-waiting">
            ${cats.map((c) => `
              <li>
                <b>${esc(c.label)}</b>
                ${c.note ? `<i>${esc(c.note)}</i>` : ""}
                ${c.blurb ? `<span>${esc(c.blurb)}</span>` : ""}
              </li>`).join("")}
          </ul>
          <div class="tp-empty-note">a heading appears here the moment it has something under it</div>`
          : `<div class="tp-empty-note">no categories declared for this page yet</div>`}
      </div>`;
  }

  function listRow(p, i) {
    return `
      <li data-pub="${esc(p.slug || "")}">
        <div class="tp-row">
          <span class="tp-row-num">${esc(p.num || String(i + 1).padStart(2, "0"))}</span>
          <span>
            <span class="tp-row-title">${esc(p.title)}</span>
            ${p.desc ? `<span class="tp-row-desc">${esc(p.desc)}</span>` : ""}
            <span class="tp-row-meta">${p.date ? `<span>${esc(p.date)}</span>` : ""}</span>
          </span>
          <span class="tp-row-read">read <span class="tp-arrow">→</span></span>
        </div>
      </li>`;
  }

  /* ── Shared head ──────────────────────────────────────────────── */

  function masthead() {
    const pubs = published().length;
    const n = topic.sections.length;
    return `
      <header class="tp-masthead">
        <div class="tp-dateline" data-tp-reveal>
          <span>Topic</span>
          ${n ? `<span class="tp-dot"></span><span>${n} ${esc(
            n === 1 ? (topic.gateway.unit || "way in") : (topic.gateway.unitPlural || "ways in"))}</span>` : ""}
          <span class="tp-dot"></span>
          <span>${countLabel(pubs)}</span>
          <span class="tp-spacer"></span>
          <span>${esc(topic.slug)}</span>
        </div>
        <h1 class="tp-title" data-tp-reveal>${esc(topic.title)}</h1>
        ${topic.subtitle ? `<p class="tp-subtitle" data-tp-reveal>${esc(topic.subtitle)}</p>` : ""}
        ${topic.question ? `<p class="tp-question" data-tp-reveal>${topic.question}</p>` : ""}
        <!-- question and scope are authored HTML (an <em> on a term);
             every reader-facing value elsewhere goes through esc() -->
      </header>`;
  }

  function brief() {
    return `
      <section class="tp-brief">
        <div class="tp-scope" data-tp-reveal>
          ${(topic.scope || []).map((p) => `<p>${p}</p>`).join("")}
        </div>
        <aside data-tp-reveal>
          ${topic.method ? `
            <div class="tp-aside-head">Method</div>
            <ul class="tp-method">
              ${topic.method.map((m) => `<li><b>${esc(m.name)}</b><span>${esc(m.note)}</span></li>`).join("")}
            </ul>` : ""}
          ${topic.corpus ? `
            <div class="tp-aside-head">The corpus</div>
            <dl class="tp-corpus">
              ${topic.corpus.map((c) => `<div><dt>${esc(c.k)}</dt><dd>${esc(c.v)}</dd></div>`).join("")}
            </dl>` : ""}
          ${credits()}
        </aside>
      </section>`;
  }

  // Anything on the page that is not hers. Optional: a topic with
  // nothing borrowed prints no heading. A credit with a URL links to
  // the piece it came from, which is what makes it a credit rather
  // than a note to self.
  function credits() {
    const rows = topic.credits || [];
    if (!rows.length) return "";
    return `
      <div class="tp-aside-head">Credits</div>
      <ul class="tp-credits">
        ${rows.map((c) => `
          <li>
            <b>${esc(c.what)}</b>
            <span>${c.url
              ? `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${
                  esc(c.who)}&#160;<span class="tp-arrow">↗</span></a>`
              : esc(c.who)}</span>
            ${c.where ? `<i>${esc(c.where)}</i>` : ""}
          </li>`).join("")}
      </ul>`;
  }

  /* ── Helpers ──────────────────────────────────────────────────── */

  function published() {
    return topic.publications.filter((p) => p.status !== "idea");
  }

  // Everything published in a section (pass null for a topic with no
  // sections), optionally narrowed to one category.
  function pubsIn(sectionKey, categoryKey) {
    return published().filter((p) =>
      (sectionKey == null || p.section === sectionKey) &&
      (categoryKey == null || p.category === categoryKey));
  }

  // A road may carry its own categories; otherwise the topic's apply.
  function categoriesFor(section) {
    if (section && Array.isArray(section.categories) && section.categories.length) {
      return section.categories;
    }
    return topic.categories;
  }

  function accentOf(s) { return (s && s.color) || topic.accent; }

  function countLabel(n) {
    return `${String(n).padStart(2, "0")} publication${n === 1 ? "" : "s"}`;
  }

  // What a layout renderer is handed. Deliberately small: everything a
  // gateway needs to draw itself, and nothing it could break.
  function context(host) {
    return {
      host,
      topic,
      sections: topic.sections,
      reduceMotion,
      esc,
      countLabel,
      accentOf,
      hrefFor: (key) => `#/${encodeURIComponent(key)}`,
      pubsIn,
      categoriesFor,
      // Layouts that want the plain index as a base, or as a fallback.
      genericGateway,
      sectionCard,
    };
  }

  /* ── Links ────────────────────────────────────────────────────── */

  const pageExists = new Map();
  function checkPage(pubSlug) {
    if (!pageExists.has(pubSlug)) {
      const url = `${encodeURIComponent(pubSlug)}.html`;
      pageExists.set(pubSlug, location.protocol === "file:"
        ? Promise.resolve(true)
        : fetch(url, { method: "HEAD" }).then((r) => r.ok).catch(() => false));
    }
    return pageExists.get(pubSlug);
  }

  function linkAll(scope) {
    scope.querySelectorAll("[data-pub]").forEach((li) => {
      const pubSlug = li.dataset.pub;
      if (!pubSlug) return markSoon(li);
      checkPage(pubSlug).then((ok) => {
        if (!ok) return markSoon(li);
        const a = document.createElement("a");
        a.href = `${encodeURIComponent(pubSlug)}.html`;
        const row = li.querySelector(".tp-row");
        if (row) {
          a.className = "tp-row";
          while (row.firstChild) a.appendChild(row.firstChild);
          row.replaceWith(a);
        } else {
          while (li.firstChild) a.appendChild(li.firstChild);
          li.appendChild(a);
        }
      });
    });
  }

  function markSoon(li) {
    li.classList.add("is-soon");
    const read = li.querySelector(".tp-row-read");
    if (read) read.textContent = "forthcoming";
  }

  /* ── Reveals ──────────────────────────────────────────────────── */

  let io = null;
  function observeReveals() {
    const els = mount.querySelectorAll("[data-tp-reveal]:not(.is-in)");
    if (!("IntersectionObserver" in window) || reduceMotion) {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    if (!io) {
      io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        });
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    }
    els.forEach((el, i) => el.style.setProperty("--d", `${Math.min(i, 4) * 0.07}s`));

    // Anything already on screen is revealed here and now. Observer
    // callbacks are throttled in a hidden or prerendering tab, and the
    // masthead sitting at opacity 0 is a worse failure than no animation.
    els.forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) el.classList.add("is-in");
      else io.observe(el);
    });
  }

  function esc(s) {
    const d = document.createElement("div");
    d.textContent = s == null ? "" : s;
    return d.innerHTML;
  }
})();
