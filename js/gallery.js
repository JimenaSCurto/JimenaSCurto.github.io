/* ──────────────────────────────────────────────────────────────────
   Project gallery: loads data/projects.json, renders cards,
   and wires up the category filter buttons.

   Status axis (projects.json → "status"):
     · completed    → "solving" orb
     · in-progress  → "connecting" orb
     · idea         → "breathing" orb, shown as PLANNED
   A project with no status counts as completed. Status is a label,
   not a gate: what decides whether a card is a link is whether its
   page exists. A project with no page reads "forthcoming" and stays
   inert, so a planned topic can be on the page from the day it is an
   idea without anything leading to a 404.

   Highlight axis (projects.json → "highlighted"):
     · a truthy "highlighted" lifts the project into the HIGHLIGHTED
       PROJECTS group at the top of the section, whichever type it is.
       At most MAX_HIGHLIGHTED of them; the admin enforces that when
       you tick the box, and this file caps it again in case the JSON
       was edited by hand. A highlighted project is shown ONLY in that
       group — it is not repeated further down.

   Reading Politics axis (projects.json → "readingPolitics"):
     · a truthy "readingPolitics" puts the project in the READING
       POLITICS group, right under the highlighted one: one project per
       country, each a hub of readings with its own branding. It wins
       over "highlighted", so a country is never on the page twice and
       never spends a highlight slot.

   Local axis (projects.json → "local"):
     · a truthy "local" keeps the project off the published site while
       leaving it fully present here. The card shows, with a LOCAL ONLY
       tag, whenever the page is being read from this Mac (file://,
       localhost, a .local host); on the live site it is not rendered
       at all and does not count towards anything. deploy/publicar.sh
       reads the same flag and refuses to upload the project's page,
       its topic manifest and its topic stylesheet, so the work is not
       reachable by URL either. One flag, both halves.

   Type axis (projects.json → "type" + "series"):
     · article  → a STANDALONE ARTICLE. One publication, one page.
                  Square card.
     · series   → a TOPIC (recurrent publication): a bank of
                  publications, each worth its own page. Its card
                  opens the topic page, which is driven by
                  data/topics/<slug>.json (js/topic.js). Wide card.
     · a project whose "series" names a topic slug is a PUBLICATION of
       that topic. It never appears on the home page.

   ("series" is the historical key for what the site now calls a
   topic. The data keeps the old name so the admin and every saved
   projects.json keep working; only the wording changed.)

   Resilient to half-finished entries in projects.json:
     · a missing/broken cover image  → a typographic cover (never a "?")
     · a slug whose page isn't built → card shows "forthcoming", no dead link
   ────────────────────────────────────────────────────────────────── */

// The filter row is built from the categories actually present in
// projects.json, so adding a category is a data change, not a code
// change. This only fixes the order they appear in.
const CATEGORY_ORDER = ["nlp-politics", "nlp-literature", "nlp-art", "simulation", "data-viz"];

// Three is the point: a highlight that includes everything highlights
// nothing. Kept in step with admin/admin.js MAX_HIGHLIGHTED.
const MAX_HIGHLIGHTED = 3;
const ALL_WORKS = { key: "all", label: "All Works" };
let categories = [ALL_WORKS];

// Reading this page from Jimena's own machine rather than from the web
// space. Written as a list of LOCAL hosts (not a list of public ones)
// so that adding a domain later hides the local-only work correctly by
// default: a new public address is public until it is named here.
const IS_LOCAL = location.protocol === "file:" ||
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(location.hostname) ||
  /(^|\.)(localhost|local|test)$/.test(location.hostname) ||
  location.hostname === "";

// Orb states come from thinking-orbs (see js/orbs.js).
const STATUSES = {
  "completed":   { label: "Completed",   orb: "solving",    color: "#c9a45c" },
  "in-progress": { label: "In progress", orb: "connecting", color: "" },
  "idea":        { label: "Planned",     orb: "breathing",  color: "#9d9384" },
};

let allProjects = [];   // every published project, issues included
let topLevel = [];      // what the home page shows: articles + series
let activeFilter = "all";
let activeStatus = null; // null = every published status
const pageExists = new Map(); // slug → Promise<boolean>

const filterRowEl = document.getElementById("filter-row");
const gridEl = document.getElementById("project-grid");
const seriesGridEl = document.getElementById("series-grid");
const highlightGridEl = document.getElementById("highlight-grid");
const politicsGridEl = document.getElementById("politics-grid");
const countEl = document.getElementById("project-count");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

function renderFilterRow() {
  filterRowEl.innerHTML = '<span class="filter-indicator" aria-hidden="true"></span>';
  categories.forEach((cat) => {
    const btn = document.createElement("button");
    btn.className = "filter-btn" + (cat.key === activeFilter ? " active" : "");
    btn.textContent = cat.label;
    btn.type = "button";
    btn.setAttribute("aria-pressed", cat.key === activeFilter);
    btn.addEventListener("click", () => {
      if (activeFilter === cat.key) return;
      activeFilter = cat.key;
      filterRowEl.querySelectorAll(".filter-btn").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on);
      });
      moveIndicator();
      transitionGrid();
    });
    filterRowEl.appendChild(btn);
  });
  // Status legend — doubles as a status filter.
  const legend = document.createElement("div");
  legend.className = "status-legend";
  legend.setAttribute("role", "group");
  legend.setAttribute("aria-label", "Filter by status");
  Object.keys(STATUSES).forEach((key) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "status-key";
    b.dataset.status = key;
    // Rebuilt on a language change too, so it has to reflect the filter
    // that is already on rather than assuming a fresh page.
    const on = key === activeStatus;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("is-dim", !!activeStatus && !on);
    b.innerHTML = `${orbTag(key, 20)}<span>${statusLabel(key)}</span>`;
    b.addEventListener("click", () => {
      activeStatus = activeStatus === key ? null : key;
      legend.querySelectorAll(".status-key").forEach((k) => {
        const on = k.dataset.status === activeStatus;
        k.setAttribute("aria-pressed", on);
        k.classList.toggle("is-dim", !!activeStatus && !on);
      });
      transitionGrid();
    });
    legend.appendChild(b);
  });
  filterRowEl.parentElement.querySelector(".status-legend")?.remove();
  filterRowEl.insertAdjacentElement("afterend", legend);

  requestAnimationFrame(moveIndicator);
}

function transitionGrid() {
  // Cross-fade the grid reflow where the browser supports it.
  if (document.startViewTransition && !reduceMotion) {
    document.startViewTransition(() => renderGrid(false));
  } else {
    renderGrid(false);
  }
}

function statusLabel(key) {
  return galleryText("gallery.status." + key, STATUSES[key].label);
}

function orbTag(key, size) {
  const s = STATUSES[key];
  const color = s.color ? ` color="${s.color}"` : "";
  return `<thinking-orb state="${s.orb}" size="${size}"${color} label="${statusLabel(key)}" aria-hidden="true"></thinking-orb>`;
}

function statusOf(project) {
  return STATUSES[project.status] ? project.status : "completed";
}

// Tolerant of however the flag was written: the admin saves a real
// boolean, but a hand-edited file may hold "true" or 1.
function isHighlighted(project) {
  return isTrue(project.highlighted) && !isReadingPolitics(project);
}

// One country's politics, read as a hub. See the "Reading Politics
// axis" note at the top of this file.
function isReadingPolitics(project) {
  return isTrue(project.readingPolitics);
}

// Kept off the published site, kept here. See the "Local axis" note at
// the top of this file, and deploy/publicar.sh, which reads the same flag.
function isLocalOnly(project) {
  return isTrue(project.local);
}

// Tolerant of however a flag was written: the admin saves a real
// boolean, but a hand-edited file may hold "true" or 1.
function isTrue(v) {
  return v === true || v === 1 || v === "true" || v === "1" || v === "yes";
}

// Slide the ink pill under the active filter button.
function moveIndicator() {
  const ind = filterRowEl.querySelector(".filter-indicator");
  const btn = filterRowEl.querySelector(".filter-btn.active");
  if (!ind || !btn) return;
  ind.style.width = btn.offsetWidth + "px";
  ind.style.height = btn.offsetHeight + "px";
  ind.style.transform = `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`;
}
addEventListener("resize", moveIndicator, { passive: true });
if (document.fonts) document.fonts.ready.then(moveIndicator);

function renderGrid(animateIn = true) {
  const filtered = topLevel.filter((p) =>
    (activeFilter === "all" || p.cat === activeFilter) &&
    (!activeStatus || statusOf(p) === activeStatus)
  );
  // Highlighted first, and only once: a project in the top group is
  // taken out of the two below it so the eye is never asked to read
  // the same card twice.
  const highlighted = filtered.filter(isHighlighted).slice(0, MAX_HIGHLIGHTED);
  const politics = filtered.filter(isReadingPolitics);
  const rest = filtered.filter((p) => !highlighted.includes(p) && !politics.includes(p));
  // Future Projects: ideas and work in progress. Other Projects: the
  // finished rest. Grouped by status, not type, so a topic that is
  // done and an article that is only planned each land where they belong.
  const series = rest.filter((p) => statusOf(p) !== "completed");
  const articles = rest.filter((p) => statusOf(p) === "completed");

  countEl.textContent = filtered.length + " " + galleryText(
    filtered.length === 1 ? "gallery.project" : "gallery.projects",
    filtered.length === 1 ? "project" : "projects"
  );
  if (highlightGridEl) {
    highlightGridEl.dataset.n = String(highlighted.length);
    fillGroup(highlightGridEl, highlighted, animateIn, false);
  }
  if (politicsGridEl) fillGroup(politicsGridEl, politics, animateIn, false);
  fillGroup(seriesGridEl, series, animateIn, false);
  // The articles group carries the "nothing here" state for the whole
  // section, so it only claims to be empty when all three groups are.
  fillGroup(gridEl, articles, animateIn, filtered.length === 0);

  // Let home.js observe freshly rendered cards for the scroll reveal.
  document.dispatchEvent(new CustomEvent("gallery:rendered"));
}

// Render one group; hide its heading when it has nothing to show.
function fillGroup(el, projects, animateIn, showEmpty) {
  const group = el.closest(".work-group");
  el.innerHTML = "";
  group.hidden = projects.length === 0 && !showEmpty;
  group.querySelector(".group-count").textContent = projects.length ? String(projects.length).padStart(2, "0") : "";
  if (showEmpty) {
    const empty = document.createElement("div");
    empty.className = "gallery-empty";
    empty.textContent = galleryText("gallery.empty", "No projects here yet.");
    el.appendChild(empty);
    return;
  }
  const featured = el === highlightGridEl;
  projects.forEach((project, i) => el.appendChild(buildCard(project, i, animateIn, featured)));
}

// A Reading Politics card carries no picture: its country's flag is
// painted into the card instead, as a ribbon down the left edge (in
// the flag's true proportions), its colours as a soft diagonal sweep
// from the far corner, and its emblem drawn as a line in the lower
// corner. projects.json → "flag" names the country.
const FLAGS = { es: true, ar: true };

// Argentina's Sun of May, drawn as a line: a disc and 32 rays,
// straight and wavy in turn, as on the flag.
const SUN_OF_MAY = '<svg class="card-emblem" viewBox="-50 -50 100 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2"><circle r="15"/>' +
  Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2, straight = i % 2 === 0, r1 = 19, r2 = straight ? 44 : 34;
    const p = (r, t) => `${(r * Math.cos(t)).toFixed(2)},${(r * Math.sin(t)).toFixed(2)}`;
    return straight
      ? `<path d="M${p(r1, a)} L${p(r2, a)}"/>`
      : `<path d="M${p(r1, a)} Q${p(28, a + 0.12)} ${p(r2, a)}"/>`;
  }).join("") + "</svg>";

// Spain's coat of arms, drawn as a line to match the sun: the royal
// crown over a quartered shield (Castile's castle, León's lion, Aragon's
// bars, Navarre's chains), Granada's pomegranate in the point, the
// Bourbon oval at the centre, and the Pillars of Hercules either side
// with their ribbon. A whisper of the real thing, not a reproduction.
const SPAIN_ARMS = '<svg class="card-emblem" viewBox="-60 -62 120 124" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">' +
  // crown
  '<path d="M-17,-36 H17 M-16,-36 L-18,-44 Q-9,-49 0,-47 Q9,-49 18,-44 L16,-36 M-9,-46 Q-5,-38 -4,-36 M9,-46 Q5,-38 4,-36 M0,-47 V-36 M0,-47 V-54 M-3,-51 H3"/>' +
  '<circle cx="-12" cy="-40" r="1"/><circle cx="0" cy="-41" r="1"/><circle cx="12" cy="-40" r="1"/>' +
  // shield and its quarters
  '<path d="M-21,-33 H21 V4 Q21,27 0,33 Q-21,27 -21,4 Z"/>' +
  '<path d="M-21,-9 H21 M0,-33 V15 M-14,15 Q0,21 14,15"/>' +
  // Castile: a castle
  '<path d="M-16,-13 V-22 H-14 V-25 H-12.5 V-22 H-8.5 V-27 H-6.5 V-22 H-5 V-25 H-3.5 V-22 H-4 V-13 Z M-11.5,-13 V-17 Q-10,-19 -8.5,-17 V-13"/>' +
  // León: a rampant lion, in brief
  '<path d="M6,-13 L8,-18 Q7,-23 10,-26 Q13,-29 15,-26 Q17,-24 15,-22 L13,-21 Q15,-17 14,-13 M10,-20 L5,-21 M13,-13 L16,-15"/>' +
  // Aragon: the bars
  '<path d="M-17,-7 V15 M-12.5,-7 V17 M-8,-7 V18.5 M-3.5,-7 V19.5"/>' +
  // Navarre: the chains
  '<path d="M3,-6 H18 V13 H3 Z M3,-6 L18,13 M18,-6 L3,13 M10.5,-6 V13 M3,3.5 H18"/><circle cx="10.5" cy="3.5" r="2"/>' +
  // Granada: the pomegranate
  '<circle cx="0" cy="24.5" r="3.2"/><path d="M0,21.3 Q1.5,18.5 3.5,19"/>' +
  // the Bourbon oval
  '<ellipse cx="0" cy="-9" rx="6" ry="7.5"/><path d="M-2.5,-12 V-10 M0,-6.5 V-4.5 M2.5,-12 V-10"/>' +
  // the Pillars of Hercules, crowned, with their ribbon
  [-1, 1].map((k) => {
    const x = 42 * k;
    return `<path d="M${x - 4},-22 V28 M${x + 4},-22 V28 M${x - 7},-22 H${x + 7} M${x - 7},28 H${x + 7} M${x - 6},-25 H${x + 6}` +
      ` M${x - 5},-25 L${x - 6},-31 Q${x},-34 ${x + 6},-31 L${x + 5},-25"/>` +
      // The «Plus Ultra» banner, waving across the pillar as a band.
      `<path d="M${x - 13},-1 Q${x - 6},-7 ${x},-1 Q${x + 6},5 ${x + 13},-1 M${x - 13},5 Q${x - 6},-1 ${x},5 Q${x + 6},11 ${x + 13},5 M${x - 13},-1 V5 M${x + 13},-1 V5"/>`;
  }).join("") +
  "</svg>";

function buildCard(project, i, animateIn, featured = false) {
  const status = statusOf(project);
  const isSeries = project.type === "series";
  const flag = isReadingPolitics(project) && FLAGS[project.flag] ? project.flag : null;
  // Every card starts as a plain block; it becomes a link only once
  // we know its page exists, so nobody ever lands on a 404.
  const card = document.createElement("div");
  card.className = `project-card status-${status}${isSeries ? " is-series" : ""}` +
    (flag ? ` is-politics flag-${flag}` : "") +
    (isLocalOnly(project) ? " is-local" : "");
  card.style.viewTransitionName = "card-" + (project.slug || i);
  if (animateIn) {
    card.setAttribute("data-reveal", "");
    card.style.setProperty("--d", `${(i % 3) * 0.08}s`);
  }

  let seriesMeta = "";
  if (isSeries) {
    const meta = topicMeta.get(project.slug);
    // Until the manifest has loaded, fall back to any publications
    // declared in projects.json itself.
    const count = meta ? meta.count
      : allProjects.filter((p) => p.series === project.slug && p.status !== "idea").length;
    const latest = meta ? meta.latest : null;
    // "Ways in" is how many sections the topic offers — countries on
    // the map, roads through the Prado, branches of philosophy. A
    // topic with none (the Congress) puts its categories straight on
    // the page, so that is what its card counts instead.
    const ways = meta ? (meta.sections || meta.categories) : 0;
    const waysWord = meta && meta.sections ? (meta.waysLabel || "ways in") : "kinds of piece";
    seriesMeta = `
      <div class="series-meta">
        <span>
          <b>${String(count).padStart(2, "0")}</b> publication${count !== 1 ? "s" : ""}${
            ways ? ` · <b>${ways}</b> ${escapeHtml(waysWord)}` : ""}
        </span>
        ${latest
          ? `<span class="series-latest">Latest · <em>${escapeHtml(latest.title)}</em></span>`
          : `<span class="series-latest">Scope and index are live; the first publication is forthcoming</span>`}
      </div>`;
  }

  card.innerHTML = `
    ${featured ? `<span class="card-featured">${galleryText("gallery.featured", "Highlighted")}</span>` : ""}
    ${isLocalOnly(project) ? `<span class="card-local" title="${escapeHtml(
      galleryText("gallery.local.title", "On this Mac only. Not uploaded, not reachable from the web."))}">${
      galleryText("gallery.local", "Local only")}</span>` : ""}
    ${flag
      ? `<span class="card-glow" aria-hidden="true"></span><span class="card-ribbon" aria-hidden="true"></span>${flag === "ar" ? SUN_OF_MAY : SPAIN_ARMS}`
      : `<div class="card-thumb">
      <div class="card-thumb-fade"></div>
      <div class="card-cat-pill">${escapeHtml(project.catLabel)}</div>
    </div>`}
    <div class="card-seal" title="${statusLabel(status)}">${orbTag(status, flag ? 44 : 64)}</div>
    <div class="card-body">
      <div class="card-kicker">${isSeries ? "Topic · recurrent publication" : "Standalone article"}</div>
      <div class="card-num">${escapeHtml(project.num)}<span class="card-status">${statusLabel(status)}</span></div>
      <div class="card-title">${escapeHtml(project.title)}</div>
      <div class="card-desc">${escapeHtml(project.desc)}</div>
      ${seriesMeta}
      <div class="card-footer">
        <span class="card-tags">${escapeHtml(project.tags)}</span>
        <span class="card-view">${isSeries ? "enter the topic" : "read"} <span class="arrow">→</span></span>
      </div>
    </div>
  `;

  if (!flag) setCover(card.querySelector(".card-thumb"), project);
  linkIfPageExists(card, project);
  return card;
}

// Cover image, or a typographic stand-in if there is none / it fails.
function setCover(thumb, project) {
  const src = (project.img || "").trim();
  // "placeholder.webp" is the old blank stand-in — treat it as "no cover yet".
  const usable = src && !src.endsWith("/") && !/placeholder\.webp$/.test(src);
  if (!usable) {
    thumb.prepend(fallbackCover(project));
    return;
  }
  const img = new Image();
  img.alt = project.alt || project.title || "";
  img.loading = "lazy";
  img.decoding = "async";
  img.addEventListener("load", () => img.classList.add("is-loaded"));
  img.addEventListener("error", () => img.replaceWith(fallbackCover(project)));
  img.src = src;
  thumb.prepend(img);
  const credit = coverCredit(project);
  if (credit) thumb.appendChild(credit);
}

// A picture that is not Jimena's own carries its credit on the plate,
// the way a newspaper prints one under a photograph. A cover with no
// credit at all says so, loudly enough to be caught before publishing:
// silence is the one thing a borrowed picture may not do.
function coverCredit(project) {
  const src = (project.img || "").trim();
  if (!src || /placeholder\.webp$/.test(src)) return null;
  // Drawn here, so there is nobody to credit.
  if (/\.svg$/i.test(src)) return null;

  const text = (project.imgCredit || "").trim();
  const el = document.createElement(project.imgCreditUrl && text ? "a" : "span");
  el.className = "card-credit" + (text ? "" : " is-missing");
  if (text) {
    // The credit carries its own kind ("Photo:", "Illustration:", or a
    // painting's title), so no generic word is put in front of it.
    el.textContent = text;
    if (project.imgCreditUrl) {
      el.href = project.imgCreditUrl;
      el.target = "_blank";
      el.rel = "noopener noreferrer";
      el.title = project.imgCreditUrl;
      // The card is itself a link; this one must not open the project.
      el.addEventListener("click", (e) => e.stopPropagation());
    }
  } else {
    el.textContent = galleryText("gallery.credit.missing", "Credit pending");
    el.title = galleryText(
      "gallery.credit.missing.title",
      "This picture has no source recorded. Add imgCredit and imgCreditUrl in data/projects.json before publishing."
    );
  }
  return el;
}

function fallbackCover(project) {
  const el = document.createElement("div");
  el.className = "card-cover-fallback";
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", "Cover forthcoming");
  el.innerHTML = `
    <span class="cf-note">Plate forthcoming</span>
    <span class="cf-num">${escapeHtml(project.num || "")}</span>
  `;
  return el;
}

function checkPage(slug) {
  if (!pageExists.has(slug)) {
    const url = `projects/${encodeURIComponent(slug)}.html`;
    const p = location.protocol === "file:"
      ? Promise.resolve(true) // can't probe local files; assume it's there
      : fetch(url, { method: "HEAD" }).then((r) => r.ok).catch(() => false);
    pageExists.set(slug, p);
  }
  return pageExists.get(slug);
}

function linkIfPageExists(card, project) {
  const markSoon = () => {
    card.classList.add("is-soon");
    card.querySelector(".card-view").textContent = galleryText("gallery.forthcoming", "forthcoming");
  };
  if (!project.slug) return markSoon();

  checkPage(project.slug).then((ok) => {
    if (!ok) return markSoon();
    // Swap the div for a real <a> so it is a proper, keyboard-reachable link.
    const a = document.createElement("a");
    a.className = card.className;
    a.href = `projects/${encodeURIComponent(project.slug)}.html`;
    for (const attr of card.attributes) {
      if (attr.name !== "class") a.setAttribute(attr.name, attr.value);
    }
    while (card.firstChild) a.appendChild(card.firstChild);
    wireTilt(a);
    card.replaceWith(a);
    document.dispatchEvent(new CustomEvent("gallery:rendered"));
  });
}

// Gentle 3-D tilt + a light that follows the pointer (fine pointers only).
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
function wireTilt(card) {
  if (!finePointer || reduceMotion) return;
  card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    card.style.setProperty("--mx", `${x * 100}%`);
    card.style.setProperty("--my", `${y * 100}%`);
    card.style.setProperty("--ry", `${(x - 0.5) * 5}deg`);
    card.style.setProperty("--rx", `${(0.5 - y) * 5}deg`);
  });
  card.addEventListener("pointerleave", () => {
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : str;
  return div.innerHTML;
}

async function init() {
  try {
    const res = await fetch("data/projects.json");
    allProjects = await res.json();
    // Publications of a topic live on the topic page, not here. And on
    // the live site, local-only work is dropped before anything counts
    // it, so the count, the filters and the groups never hint at it.
    if (!IS_LOCAL) allProjects = allProjects.filter((p) => !isLocalOnly(p));
    topLevel = allProjects.filter((p) => !p.series);
    // Future Projects is a working shelf for this Mac only. On the live
    // site its cards are dropped before anything counts them, so the
    // group stays empty, hides its heading, and the page runs straight
    // from Highlighted Projects to Other Projects.
    // Reading Politics is a shelf of its own, published whatever the
    // status of the hubs on it.
    if (!IS_LOCAL) topLevel = topLevel.filter((p) =>
      isHighlighted(p) || isReadingPolitics(p) || statusOf(p) === "completed");
  } catch (err) {
    console.error("Failed to load projects.json", err);
    allProjects = [];
    topLevel = [];
  }
  categories = buildCategories(topLevel);
  setEditionCount();
  renderFilterRow();
  renderGrid();
  // Topic cards show how many publications the topic holds; that count
  // lives in the topic's own manifest, so fetch those and fill it in
  // afterwards rather than blocking the grid on them.
  loadTopicCounts();
}

// Only offer a filter for categories that actually have work in them.
function buildCategories(projects) {
  const seen = new Map();
  projects.forEach((p) => {
    if (p.cat && !seen.has(p.cat)) seen.set(p.cat, p.catLabel || p.cat);
  });
  const known = CATEGORY_ORDER.filter((k) => seen.has(k));
  const rest = [...seen.keys()].filter((k) => !CATEGORY_ORDER.includes(k));
  return [ALL_WORKS, ...[...known, ...rest].map((k) => ({ key: k, label: seen.get(k) }))];
}

// slug → { count, latest } from data/topics/<slug>.json.
const topicMeta = new Map();
function loadTopicCounts() {
  const topics = topLevel.filter((p) => p.type === "series" && p.slug);
  return Promise.all(topics.map((t) =>
    fetch(`data/topics/${encodeURIComponent(t.slug)}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (!m) return;
        const pubs = (m.publications || []).filter((p) => p.status !== "idea");
        const sections = (m.sections || []).length;
        topicMeta.set(t.slug, {
          count: pubs.length,
          latest: pubs[pubs.length - 1] || null,
          sections,
          categories: (m.categories || []).length,
          waysLabel: sections === 1
            ? ((m.gateway || {}).unit || "way in")
            : ((m.gateway || {}).unitPlural || "ways in"),
        });
      })
      .catch(() => {})
  )).then(() => {
    if (topicMeta.size) renderGrid(false);
  });
}

// Category labels come from projects.json and stay as written there;
// only the strings this file generates itself are translated.
// Named in full on purpose: this file shares the global scope with the
// vendored orbs engine, which leaks a one-letter `t` of its own.
function galleryText(key, fallback) {
  return window.i18n ? window.i18n.t(key, fallback) : fallback;
}

function setEditionCount() {
  const edCount = document.getElementById("ed-count");
  if (edCount) edCount.textContent = topLevel.length + " " + galleryText("gallery.works", "works");
}

document.addEventListener("DOMContentLoaded", init);
document.addEventListener("i18n:changed", () => {
  if (!topLevel.length) return;
  setEditionCount();
  // The status legend is built once at init, so it needs rebuilding too —
  // otherwise the cards translate and the legend above them does not.
  renderFilterRow();
  renderGrid(false);
});
