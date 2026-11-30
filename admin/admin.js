/* ──────────────────────────────────────────────────────────────────
   Portfolio admin console.

   It edits the three things the site is actually made of:

     data/projects.json        the rows behind the home page cards and
                               the ← Prev / Next → chain
     data/topics/<slug>.json   one manifest per topic: scope, sections,
                               categories, publications
     projects/<slug>.html      the page each row points at (created as
                               a stub here, designed by hand afterwards)

   Two modes, decided at startup:

     LIVE      admin/servidor.py is running. Save writes straight into
               the repo, covers upload into images/, and the Publish tab
               can run deploy/publicar.sh.
     READ-ONLY anything else (python3 -m http.server, or the file opened
               directly). Everything still edits; Save hands you files to
               download and move by hand, the way it always worked.

   No build step, no framework, no dependencies.
   ────────────────────────────────────────────────────────────────── */

/* ── Vocabulary shared with the site ──────────────────────────────── */

// js/gallery.js STATUSES — keep these three in step with it.
const STATUSES = {
  "completed":   "Completed",
  "in-progress": "In progress",
  "idea":        "Planned",
};

// js/gallery.js CATEGORY_ORDER, plus the labels the data uses today.
// Any category already in projects.json is added to this list at startup,
// so a category invented in the JSON is never silently dropped here.
const CAT_LABELS = {
  "nlp-politics":   "NLP · Politics",
  "nlp-literature": "NLP · Literature",
  "nlp-art":        "NLP · Art",
  "simulation":     "Simulation",
  "data-viz":       "Data Viz",
};

const TYPES = {
  "article": "standalone article",
  "series":  "topic (recurrent publication)",
};

// js/gallery.js MAX_HIGHLIGHTED — keep these in step. Three is the
// point: a highlight that includes everything highlights nothing.
const MAX_HIGHLIGHTED = 3;

// js/topic.js "layout" — which gateway a topic page draws. Each one
// needs js/topics/<layout>.js and a skin at css/topics/<slug>.css;
// a layout with neither still works, it just draws the plain index.
const LAYOUTS = {
  "chamber":  "no gateway (categories straight on the page)",
  "roads":    "roads (a fan of routes from one origin)",
  "branches": "branches (cards with a drift figure each)",
  "map":      "map (a world map you pick a country off)",
};

// Every key the site reads off a project row, in the order it is written.
const FIELDS = ["num", "status", "type", "highlighted", "series", "slug", "title", "desc",
                "cat", "catLabel", "tags", "img", "alt"];

/* ── State ────────────────────────────────────────────────────────── */

const S = {
  live: false,
  projects: [],
  topics: {},              // slug → manifest object (mutated in place)
  pages: new Set(),        // slugs that have projects/<slug>.html
  images: [],
  deploy: { configured: false },
  activeTopic: null,
  dirtyProjects: false,
  dirtyTopics: new Set(),
  openRows: new Set(),     // project slugs whose card is expanded
  openBlocks: new Set(),   // "<topic>::<block>" panels left open
  seeded: new Set(),       // topics whose default panels have been set
};

const $ = (sel) => document.querySelector(sel);
const statusEl = $("#status");
const saveBtn = $("#save");

/* ── Tiny DOM helper ──────────────────────────────────────────────── */

function h(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "style" && typeof v === "object") Object.assign(n.style, v);
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v);
  }
  kids.flat(9).forEach((k) => {
    if (k == null || k === false) return;
    n.append(k.nodeType ? k : document.createTextNode(String(k)));
  });
  return n;
}

function setStatus(msg, isErr) {
  statusEl.textContent = msg || "";
  statusEl.classList.toggle("is-err", !!isErr);
  if (msg && !isErr) {
    clearTimeout(setStatus._t);
    setStatus._t = setTimeout(() => {
      if (statusEl.textContent === msg) statusEl.textContent = "";
    }, 4000);
  }
}

/* ── Slugs ────────────────────────────────────────────────────────── */

function slugify(text) {
  return String(text || "")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function slugFor(p) {
  if (p.slug && p.slug.trim()) return p.slug.trim();
  const base = slugify(p.title);
  return p.num ? `${p.num}-${base}` : base;
}

/* ── Dirty tracking & saving ──────────────────────────────────────── */

function touchProjects() { S.dirtyProjects = true; refreshSave(); }
function touchTopic(slug) { if (slug) S.dirtyTopics.add(slug); refreshSave(); }

function dirtyCount() { return (S.dirtyProjects ? 1 : 0) + S.dirtyTopics.size; }

function refreshSave() {
  const n = dirtyCount();
  saveBtn.disabled = n === 0;
  saveBtn.innerHTML = n === 0
    ? 'Saved <kbd>⌘S</kbd>'
    : `${S.live ? "Save" : "Download"} ${n} file${n === 1 ? "" : "s"} <kbd>⌘S</kbd>`;
}

addEventListener("beforeunload", (e) => {
  if (dirtyCount()) { e.preventDefault(); e.returnValue = ""; }
});

addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (dirtyCount()) save();
  }
});

saveBtn.addEventListener("click", () => save());

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
    body: opts.body != null ? JSON.stringify(opts.body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* keep null */ }
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || `${res.status} ${res.statusText}`);
  }
  return data;
}

async function save() {
  // Bake auto-derived slugs in, so the JSON and the filenames always agree.
  S.projects.forEach((p) => { if (!p.slug || !p.slug.trim()) p.slug = slugFor(p); });

  if (!S.live) {
    if (S.dirtyProjects) downloadText("projects.json", JSON.stringify(orderedProjects(), null, 2) + "\n");
    [...S.dirtyTopics].forEach((slug, i) => setTimeout(
      () => downloadText(`${slug}.json`, JSON.stringify(S.topics[slug], null, 2) + "\n"), i * 250));
    setStatus("Downloaded: move projects.json into data/ and any topic file into data/topics/.");
    S.dirtyProjects = false; S.dirtyTopics.clear();
    refreshSave(); renderProjects();
    return;
  }

  try {
    setStatus("saving…");
    if (S.dirtyProjects) {
      await api("/api/proyectos", { method: "PUT", body: orderedProjects() });
      S.dirtyProjects = false;
    }
    for (const slug of [...S.dirtyTopics]) {
      await api(`/api/tema/${encodeURIComponent(slug)}`, { method: "PUT", body: S.topics[slug] });
      S.dirtyTopics.delete(slug);
    }
    setStatus("saved to disk ✓");
  } catch (err) {
    setStatus(`could not save: ${err.message}`, true);
  }
  refreshSave();
  renderProjects();
}

// Write the keys in a fixed order so the file diffs cleanly in git.
function orderedProjects() {
  return S.projects.map((p) => {
    const out = {};
    FIELDS.forEach((k) => {
      // "highlighted" is a flag, not a string: write a real boolean so
      // a hand-edited "false" can never come back as truthy.
      out[k] = k === "highlighted" ? !!p[k] : (p[k] ?? "");
    });
    Object.keys(p).forEach((k) => { if (!(k in out)) out[k] = p[k]; });
    return out;
  });
}

function downloadText(name, text, mime = "application/json") {
  downloadBlob(name, new Blob([text], { type: mime }));
}

function downloadBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = h("a", { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ── Field builders ───────────────────────────────────────────────── */

function labelled(text, hint, control, cls) {
  return h("label", { class: cls || "" },
    text, hint ? h("span", { class: "hint", text: hint }) : null, control);
}

function textField(obj, key, mark, opts = {}) {
  const el = h(opts.area ? "textarea" : "input", {
    type: "text",
    value: obj[key] ?? "",
    placeholder: opts.ph || "",
    rows: opts.rows || 2,
    class: opts.mono ? "mono" : "",
  });
  el.addEventListener("input", () => {
    obj[key] = el.value;
    mark();
    if (opts.on) opts.on(el.value);
  });
  return el;
}

function selectField(obj, key, options, mark, opts = {}) {
  const el = h("select");
  const values = options.map((o) => o.value);
  const current = obj[key] ?? "";
  // A value the data already holds but this list doesn't know about stays
  // selectable rather than being quietly reset to the first option.
  const all = values.includes(current) ? options : [...options, { value: current, label: `${current} (from the file)` }];
  all.forEach((o) => el.append(h("option", { value: o.value, text: o.label })));
  el.value = current;
  el.addEventListener("change", () => {
    obj[key] = el.value;
    mark();
    if (opts.on) opts.on(el.value);
  });
  return el;
}

// A checkbox that writes a real boolean. `guard` may refuse the tick
// and say why; the box springs back and the reason is shown.
function checkField(obj, key, mark, opts = {}) {
  const el = h("input", { type: "checkbox", checked: !!obj[key] });
  el.addEventListener("change", () => {
    if (el.checked && opts.guard) {
      const refusal = opts.guard();
      if (refusal) {
        el.checked = false;
        setStatus(refusal, true);
        return;
      }
    }
    obj[key] = el.checked;
    mark();
    if (opts.on) opts.on(el.checked);
  });
  return el;
}

function colorField(obj, key, mark, fallback = "#b8902a") {
  const hex = h("input", { type: "text", class: "mono", value: obj[key] || "" , placeholder: fallback });
  const swatch = h("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(obj[key] || "") ? obj[key] : fallback });
  hex.addEventListener("input", () => {
    obj[key] = hex.value; mark();
    if (/^#[0-9a-f]{6}$/i.test(hex.value)) swatch.value = hex.value;
  });
  swatch.addEventListener("input", () => { obj[key] = swatch.value; hex.value = swatch.value; mark(); });
  return h("div", { class: "accent-row" }, swatch, hex);
}

// A list of paragraphs edited as one textarea, blank line between each.
function paragraphField(obj, key, mark, ph) {
  const el = h("textarea", { rows: 6, value: (obj[key] || []).join("\n\n"), placeholder: ph || "" });
  el.addEventListener("input", () => {
    obj[key] = el.value.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    mark();
  });
  return el;
}

function moveRow(arr, i, delta, after) {
  const j = i + delta;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  after();
}

// The ▲ ▼ ✕ trio every repeatable row carries.
function rowTools(arr, i, redraw, mark, what = "row") {
  const act = (fn) => { fn(); mark(); redraw(); };
  return [
    h("span", { class: "spacer" }),
    h("button", { type: "button", class: "btn btn-tiny btn-quiet", title: "move up", text: "▲",
      onclick: () => act(() => moveRow(arr, i, -1, () => {})) }),
    h("button", { type: "button", class: "btn btn-tiny btn-quiet", title: "move down", text: "▼",
      onclick: () => act(() => moveRow(arr, i, 1, () => {})) }),
    h("button", { type: "button", class: "btn btn-tiny btn-danger", text: "remove",
      onclick: () => { if (confirm(`Remove this ${what}?`)) act(() => arr.splice(i, 1)); } }),
  ];
}

/* ── Categories ───────────────────────────────────────────────────── */

function categoryOptions() {
  const keys = [...new Set([...Object.keys(CAT_LABELS), ...S.projects.map((p) => p.cat).filter(Boolean)])];
  return keys.map((k) => ({ value: k, label: k }));
}

/* ── Highlights ───────────────────────────────────────────────────── */

function highlighted() { return S.projects.filter((p) => !!p.highlighted); }

// Returns a reason to refuse, or nothing. Called before a tick lands.
function highlightGuard(project) {
  const on = highlighted().filter((p) => p !== project);
  if (on.length >= MAX_HIGHLIGHTED) {
    return `Only ${MAX_HIGHLIGHTED} works can be highlighted at once. ` +
           `Untick one of: ${on.map((p) => p.title || slugFor(p)).join(", ")}.`;
  }
  if (project.series) {
    return "A publication inside a topic never appears on the home page, so it cannot be highlighted. Highlight its topic instead.";
  }
  if (project.readingPolitics) {
    return "This project is in Reading Politics, which has its own group on the home page. Untick Reading Politics first.";
  }
  return null;
}

/* ── Topics helpers ───────────────────────────────────────────────── */

function topicProjects() { return S.projects.filter((p) => p.type === "series"); }

function topicOptions(exclude) {
  return [{ value: "", label: "— none (top level) —" },
    ...topicProjects().filter((p) => slugFor(p) !== exclude)
      .map((p) => ({ value: slugFor(p), label: `${p.title} (${slugFor(p)})` }))];
}

/* ── Projects tab ─────────────────────────────────────────────────── */

const listEl = $("#project-list");

function renderProjects() {
  listEl.innerHTML = "";
  S.projects.forEach((p, i) => listEl.append(projectRow(p, i)));
  renderLegend();
}

function renderLegend() {
  const n = (f) => S.projects.filter(f).length;
  const missing = S.projects.filter((p) => !S.pages.has(slugFor(p)));
  const el = $("#legend");
  el.innerHTML = "";
  el.append(
    h("span", {}, h("b", { text: S.projects.length }), " projects"),
    h("span", {}, h("b", { text: n((p) => p.type === "series") }), " topics"),
    h("span", {}, h("b", { text: n((p) => p.type !== "series" && !p.series) }), " standalone articles"),
    h("span", {}, h("b", { text: n((p) => !!p.series) }), " publications inside a topic"),
    h("span", { class: "tag " + (highlighted().length > MAX_HIGHLIGHTED ? "tag-miss" : "tag-ok"),
      text: `${highlighted().length} of ${MAX_HIGHLIGHTED} highlighted` }),
    h("span", {}, h("b", { text: n((p) => (p.status || "completed") === "completed") }), " completed · ",
      h("b", { text: n((p) => p.status === "in-progress") }), " in progress · ",
      h("b", { text: n((p) => p.status === "idea") }), " planned"),
    missing.length
      ? h("span", { class: "tag tag-miss", text: `${missing.length} without a page` })
      : h("span", { class: "tag tag-ok", text: "every row has a page" }),
  );
}

function projectRow(p, index) {
  const slug = slugFor(p);
  const row = h("div", { class: "row" + (S.openRows.has(slug) ? " is-open" : "") });
  row.__project = p;

  // ── head: readable at a glance, expands on click ──────────────────
  const dot = h("span", { class: `dot dot-${p.status || "completed"}`, title: STATUSES[p.status] || "Completed" });
  const title = h("span", { class: "row-title", text: p.title || "(untitled)" });
  const sub = h("span", { class: "row-sub" });
  const pageTag = h("span", { class: "tag" });
  const starTag = h("span", { class: "tag tag-star", text: "highlighted", title: "shown in Highlighted Projects" });

  function syncHead() {
    const s = slugFor(p);
    dot.className = `dot dot-${p.status || "completed"}`;
    dot.title = STATUSES[p.status] || "Completed";
    title.textContent = p.title || "(untitled)";
    sub.innerHTML = "";
    sub.append(
      h("span", { text: p.type === "series" ? "topic" : (p.series ? `publication of ${p.series}` : "article") }),
      h("span", { text: "·" }),
      h("span", { text: p.cat || "no category" }),
      h("span", { text: "·" }),
      h("span", { text: `projects/${s}.html` }),
    );
    const has = S.pages.has(s);
    pageTag.className = "tag " + (has ? "tag-ok" : "tag-miss");
    pageTag.textContent = has ? "page ✓" : "no page";
    starTag.hidden = !p.highlighted;
  }

  const grip = h("span", { class: "grip", text: "⠿", title: "drag to reorder" });
  grip.addEventListener("mousedown", () => { row.draggable = true; });
  grip.addEventListener("mouseup", () => { row.draggable = false; });

  const head = h("div", { class: "row-head" },
    grip,
    h("span", { class: "row-num", text: p.num || "—" }),
    h("span", {}, title, sub),
    h("span", { class: "row-meta" }, starTag, dot, pageTag),
  );
  head.addEventListener("click", (e) => {
    if (e.target.closest("button, a, .grip")) return;
    const open = row.classList.toggle("is-open");
    open ? S.openRows.add(slugFor(p)) : S.openRows.delete(slugFor(p));
  });

  // ── body ──────────────────────────────────────────────────────────
  const mark = () => { touchProjects(); syncHead(); };
  const grid = h("div", { class: "grid" });
  const catLabelInput = textField(p, "catLabel", mark, { ph: "NLP · Politics" });

  grid.append(
    labelled("Number", null, textField(p, "num", mark, { ph: "01", mono: true })),
    labelled("Status", null, selectField(p, "status",
      Object.entries(STATUSES).map(([v, l]) => ({ value: v, label: l })), mark)),
    labelled("Type", null, selectField(p, "type",
      Object.entries(TYPES).map(([v, l]) => ({ value: v, label: l })), mark,
      { on: () => { renderProjects(); renderTopicRail(); } })),
    labelled("Part of topic", "blank = its own card on the home page",
      p.type === "series"
        ? h("input", { type: "text", value: "— a topic is always top level —", disabled: true })
        : selectField(p, "series", topicOptions(slug), mark)),

    // Highlighting lifts a work into the group at the top of the home
    // page, whichever type it is — and takes it out of the group it
    // would otherwise sit in, so it is never on the page twice.
    labelled("Highlighted",
      `at most ${MAX_HIGHLIGHTED} at once · shown at the top of the home page`,
      h("label", { class: "inline" },
        checkField(p, "highlighted", mark, {
          guard: () => highlightGuard(p),
          on: () => { renderLegend(); },
        }),
        h("span", { text: "show in Highlighted Projects" }))),

    // One country's politics, read as a hub: its own group right under
    // the highlighted one. It wins over Highlighted on the home page.
    labelled("Reading Politics",
      "one project per country · its own group under Highlighted",
      h("label", { class: "inline" },
        checkField(p, "readingPolitics", mark, {
          guard: () => (p.series
            ? "A publication inside a topic never appears on the home page, so it cannot join Reading Politics."
            : null),
        }),
        h("span", { text: "show in Reading Politics" }))),

    labelled("Title", null, textField(p, "title", mark, { ph: "Project title" }), "span-3"),
    labelled("Page slug", "→ projects/<slug>.html", textField(p, "slug", mark, { ph: slug, mono: true })),

    labelled("Description", null,
      textField(p, "desc", mark, { area: true, rows: 2, ph: "One line, shown on the card" }), "span-4"),

    labelled("Category key", null, selectField(p, "cat", categoryOptions(), mark, {
      on: (v) => {
        // Offer the matching label, but never overwrite one you typed.
        const known = Object.values(CAT_LABELS);
        if (CAT_LABELS[v] && (!p.catLabel || known.includes(p.catLabel))) {
          p.catLabel = CAT_LABELS[v];
          catLabelInput.value = p.catLabel;
        }
      },
    })),
    labelled("Category label", null, catLabelInput),
    labelled("Tags", null, textField(p, "tags", mark, { ph: "Python · spaCy · 2024" }), "span-2"),
  );

  const body = h("div", { class: "row-body" }, grid, coverBlock(p, mark), footBlock(p, mark, index));
  syncHead();
  row.append(head, body);
  attachDrag(row);
  return row;
}

function coverBlock(p, mark) {
  const thumb = h("div", { class: "cover-thumb" });
  const path = h("input", { type: "text", class: "mono", value: p.img || "", placeholder: "images/example.webp" });
  const picker = h("input", { type: "file", accept: "image/*" });

  function paint(src) {
    const url = src || (p.img && !p.img.endsWith("/") ? `../${p.img}` : "");
    thumb.style.backgroundImage = url ? `url("${url}")` : "";
    thumb.textContent = url ? "" : "no cover";
  }
  paint();

  path.addEventListener("input", () => { p.img = path.value; mark(); paint(); });

  picker.addEventListener("change", async () => {
    const file = picker.files[0];
    if (!file) return;
    const ext = (file.name.split(".").pop() || "webp").toLowerCase().replace(/[^a-z0-9]/g, "");
    const name = `${slugFor(p)}-cover.${ext || "webp"}`;
    p.img = `images/${name}`;
    path.value = p.img;
    mark();
    paint(URL.createObjectURL(file));

    if (S.live) {
      try {
        const data = await new Promise((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(r.result); r.onerror = rej;
          r.readAsDataURL(file);
        });
        const out = await api("/api/imagen", { method: "POST", body: { name, data } });
        S.images.push(out.path);
        setStatus(`cover written → ${out.path}`);
      } catch (err) {
        setStatus(`could not write the cover: ${err.message}`, true);
      }
    } else {
      downloadBlob(name, file);
      setStatus(`Downloaded ${name}: move it into images/.`);
    }
    picker.value = "";
  });

  return h("div", { class: "cover" },
    thumb,
    h("div", { class: "cover-fields" },
      labelled("Choose a cover", S.live ? "written straight into images/" : "downloads a renamed copy", picker),
      labelled("Image path", null, path),
      labelled("Alt text", "what the image shows, for a screen reader",
        textField(p, "alt", mark, { ph: "Describes the cover" }), "span-2"),
    ));
}

function footBlock(p, mark, index) {
  const slug = slugFor(p);
  const foot = h("div", { class: "row-foot" });
  const has = S.pages.has(slug);

  foot.append(
    h("span", { text: has ? `projects/${slug}.html exists` : `projects/${slug}.html does not exist yet` }),
    has
      ? h("a", { class: "btn btn-tiny", href: `../projects/${slug}.html`, target: "_blank", rel: "noopener", text: "open page ↗" })
      : h("button", { type: "button", class: "btn btn-tiny", text: "create the page", onclick: () => createPage(p) }),
    p.type === "series"
      ? h("button", { type: "button", class: "btn btn-tiny", text: "edit its manifest →",
          onclick: () => { showTab("topics"); selectTopic(slug); } })
      : null,
    h("span", { class: "spacer" }),
    h("button", { type: "button", class: "btn btn-tiny btn-danger", text: "remove project",
      onclick: () => {
        if (!confirm(`Remove "${p.title || slug}" from projects.json?\n\nThe page and the cover stay on disk.`)) return;
        S.projects.splice(index, 1);
        touchProjects(); renderProjects(); renderTopicRail();
      } }),
  );
  return foot;
}

/* ── Reordering ───────────────────────────────────────────────────── */

function attachDrag(row) {
  row.addEventListener("dragstart", () => row.classList.add("dragging"));
  row.addEventListener("dragend", () => {
    row.classList.remove("dragging");
    row.draggable = false;
    S.projects = [...listEl.querySelectorAll(".row")].map((n) => n.__project);
    touchProjects();
    renderProjects();
  });
  row.addEventListener("dragover", (e) => {
    e.preventDefault();
    const dragging = listEl.querySelector(".dragging");
    if (!dragging || dragging === row) return;
    const r = row.getBoundingClientRect();
    listEl.insertBefore(dragging, e.clientY < r.top + r.height / 2 ? row : row.nextSibling);
  });
}

$("#add-project").addEventListener("click", () => {
  const num = String(S.projects.length + 1).padStart(2, "0");
  const p = {
    num, status: "idea", type: "article", highlighted: false, series: "", slug: "",
    title: "New project", desc: "", cat: "nlp-politics",
    catLabel: CAT_LABELS["nlp-politics"], tags: "", img: "images/", alt: "",
  };
  S.projects.push(p);
  touchProjects();
  renderProjects();
  const last = listEl.lastElementChild;
  last.classList.add("is-open");
  last.scrollIntoView({ behavior: "smooth", block: "center" });
  setStatus("Added a row: give it a title and a slug, then create its page.");
});

$("#expand-all").addEventListener("click", () => {
  const rows = [...listEl.querySelectorAll(".row")];
  const open = rows.some((r) => !r.classList.contains("is-open"));
  rows.forEach((r) => r.classList.toggle("is-open", open));
  S.openRows = new Set(open ? S.projects.map(slugFor) : []);
  $("#expand-all").textContent = open ? "Collapse all" : "Expand all";
});

/* ── Page stubs ───────────────────────────────────────────────────
   Two page types, because the two project types behave differently:

     article → a blank canvas. Shared header + prev/next, empty <main>.
     series  → the topic shell. It renders itself from
               data/topics/<slug>.json, so the HTML stays tiny and all
               the editing happens in the Topics tab.
   ─────────────────────────────────────────────────────────────── */

function esc(v) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildPageHtml(p) {
  const s = esc(slugFor(p));
  const t = esc(p.title || "Untitled project");
  if (p.type === "series") {
    const manifest = S.topics[slugFor(p)];
    return buildTopicHtml(t, s, manifest && manifest.layout);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${t} · Jimena Sánchez Curto</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">

  <!-- Fonts the shared header uses. Keep these; add your own freely. -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400;1,600&family=JetBrains+Mono:wght@300;400;500&display=swap" rel="stylesheet">

  <!-- Shared header styling — do NOT restyle .site-nav / .project-nav here. -->
  <link rel="stylesheet" href="../css/header.css">

  <!--
    This page is a blank canvas. Design everything between #site-header
    and #project-nav however you like: add a <style> block below, or
    link a per-project stylesheet, e.g.:
      <link rel="stylesheet" href="${s}.css">
    Nothing here has to match the other project pages.
  -->
  <style>
    /* Temporary placeholder look (replace with your own design). */
    body { margin: 0; background: #f6f1e8; color: #1a1610;
           font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .placeholder { max-width: 760px; margin: 0 auto; padding: 120px 24px; }
    .placeholder .eyebrow { font-family: "JetBrains Mono", monospace;
           font-size: 11px; letter-spacing: 0.14em; color: #b8902a;
           text-transform: uppercase; }
    .placeholder h1 { font-family: "Cormorant Garamond", serif;
           font-weight: 400; font-size: 44px; line-height: 1.1; margin: 16px 0 0; }
    .placeholder p { color: #8a7a6a; margin-top: 24px; line-height: 1.6; }
  </style>
</head>
<body>

  <!-- Shared top nav — filled in by header.js -->
  <div id="site-header"></div>

  <!-- ▼▼▼ YOUR UNIQUE PROJECT DESIGN GOES HERE ▼▼▼ -->
  <main class="placeholder">
    <div class="eyebrow">Project · ${s}</div>
    <h1>${t}</h1>
    <p>This page is an empty stub. Replace this &lt;main&gt; with the project
       write-up, images, and any layout you want; it can look completely
       different from every other page.</p>
  </main>
  <!-- ▲▲▲ END OF YOUR DESIGN ▲▲▲ -->

  <!-- Prev/next between projects — filled in by header.js -->
  <div id="project-nav"></div>

  <script src="../js/header.js"></script>
</body>
</html>
`;
}

function buildTopicHtml(t, s, layout) {
  const l = esc(layout || "chamber");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${t} · Jimena Sánchez Curto</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400;1,600&family=JetBrains+Mono:wght@300;400;500&display=swap" rel="stylesheet">

  <!-- Shared header styling — DO NOT restyle .site-nav / .project-nav here. -->
  <link rel="stylesheet" href="../css/header.css">
  <!-- The topic shell. Everything this page SAYS comes from
       data/topics/${s}.json — edit it in the admin's Topics tab. -->
  <link rel="stylesheet" href="../css/topic.css">
  <!-- ...and everything it LOOKS LIKE beyond the shared shell goes
       here. This file does not exist yet: create css/topics/${s}.css
       and write it against body[data-layout="${l}"], which js/topic.js
       sets from the manifest. Until it exists the page simply wears
       the shared look, which is a complete, finished page. -->
  <link rel="stylesheet" href="../css/topics/${s}.css">
  <script>document.documentElement.classList.add("js");</script>
</head>
<body class="topic-page" data-topic="${s}">

  <!-- Shared top nav — filled in by header.js -->
  <div id="site-header"></div>

  <!-- Masthead, scope, the gateway and the section pages — all built
       by js/topic.js from the manifest. To change what this page
       says, edit the manifest, not this file. -->
  <div id="topic"></div>

  <!-- Prev/next between projects — filled in by header.js -->
  <div id="project-nav"></div>

  <script type="module" src="../js/orbs.js"></script>
  <script src="../js/header.js"></script>
  <!-- The "${l}" layout, loaded BEFORE the engine so it has registered
       itself by the time the manifest arrives. If this file is missing
       the page still works — it falls back to a plain index. -->
  <script src="../js/topics/${l}.js"></script>
  <script src="../js/topic.js"></script>
</body>
</html>
`;
}

// A starter manifest in the shape js/topic.js reads: no sections, two
// categories and nothing published, so the page renders honestly the
// moment the file is in place.
function starterManifest(p) {
  return {
    slug: slugFor(p),
    title: p.title || "Untitled topic",
    subtitle: "",
    accent: "#b8902a",
    layout: "chamber",
    question: "",
    scope: ["What this topic is for, and why it is a topic rather than one article."],
    method: [{ name: "Method", note: "How the work is actually done." }],
    corpus: [{ k: "Source", v: "—" }, { k: "Unit", v: "—" }],
    gateway: { label: "Ways in", note: "", unit: "way in", unitPlural: "ways in",
               emptyHint: "Nothing is published here yet." },
    sections: [],
    categories: [
      { key: "main", label: "Main findings", note: "", blurb: "The results this topic exists to produce." },
      { key: "misc", label: "Miscellaneous", note: "", blurb: "Method notes and everything that fits nowhere else." },
    ],
    facets: {},
    publications: [],
  };
}

async function createPage(p, opts = {}) {
  const slug = slugFor(p);
  if (!slug) { alert("Give this project a title or a slug first: the page needs a filename."); return; }
  const html = buildPageHtml(p);

  if (!S.live) {
    downloadText(`${slug}.html`, html, "text/html");
    setStatus(`Downloaded ${slug}.html: move it into projects/.`);
  } else {
    try {
      const r = await api("/api/pagina", { method: "POST", body: { slug, html } });
      S.pages.add(slug);
      setStatus(r.created ? `created ${r.path}` : `${r.path} already existed, left untouched`);
    } catch (err) {
      setStatus(`could not create the page: ${err.message}`, true);
      return;
    }
  }

  // A topic page is empty without its manifest, so make sure one exists.
  if (p.type === "series" && !S.topics[slug]) {
    S.topics[slug] = starterManifest(p);
    touchTopic(slug);
    if (S.live) await save();
  }
  if (!opts.quiet) { renderProjects(); renderTopicRail(); }
}

/* ── Topics tab ───────────────────────────────────────────────────── */

const railEl = $("#topic-rail");
const paneEl = $("#topic-pane");

function renderTopicRail() {
  railEl.innerHTML = "";
  const topics = topicProjects();
  if (!topics.length) {
    railEl.append(h("p", { class: "rail-empty" },
      "No topics yet. In ", h("b", { text: "Projects" }), ", set a project's Type to “topic”."));
    paneEl.innerHTML = "";
    return;
  }
  if (!topics.some((p) => slugFor(p) === S.activeTopic)) S.activeTopic = slugFor(topics[0]);

  topics.forEach((p) => {
    const slug = slugFor(p);
    const has = !!S.topics[slug];
    railEl.append(h("button", {
      type: "button",
      class: slug === S.activeTopic ? "is-on" : "",
      onclick: () => selectTopic(slug),
    }, p.title || slug, h("small", { text: has ? slug : `${slug} · no manifest` })));
  });
  renderTopicPane();
}

function selectTopic(slug) { S.activeTopic = slug; renderTopicRail(); }

function renderTopicPane() {
  const slug = S.activeTopic;
  paneEl.innerHTML = "";
  if (!slug) return;
  const project = S.projects.find((p) => slugFor(p) === slug);
  const t = S.topics[slug];

  if (!t) {
    paneEl.append(h("div", { class: "card" },
      h("h3", { text: `No manifest for ${slug}` }),
      h("p", { class: "mono", text: `Expected data/topics/${slug}.json. Without it the topic page says so, honestly, and shows nothing else.` }),
      h("button", { type: "button", class: "btn btn-go", text: "Create the manifest", onclick: () => {
        S.topics[slug] = starterManifest(project || { slug, title: slug });
        touchTopic(slug); renderTopicRail();
      } })));
    return;
  }
  if (t._error) {
    paneEl.append(h("div", { class: "banner" }, h("b", { text: "That manifest is not valid JSON" }),
      h("pre", { text: t._error }), "Fix it in your editor, then reload this page."));
    return;
  }

  if (!S.seeded.has(slug)) {
    S.seeded.add(slug);
    ["Masthead", "Scope", "Sections (the ways in)", "Categories (the kinds of piece)", "Publications"]
      .forEach((b) => S.openBlocks.add(`${slug}::${b}`));
  }

  const mark = () => touchTopic(slug);
  const redraw = () => renderTopicPane();

  paneEl.append(
    mastheadBlock(t, mark),
    scopeBlock(t, mark),
    listBlock("Method", t, "method", ["name", "note"], mark, redraw,
      "The sidebar's method list: how the work is actually done."),
    listBlock("The corpus", t, "corpus", ["k", "v"], mark, redraw,
      "The little facts grid: Source, Unit, Language, Status…"),
    gatewayBlock(t, mark),
    sectionsBlock(t, mark, redraw),
    categoriesBlock(t, mark, redraw),
    facetsBlock(t, mark, redraw),
    publicationsBlock(t, slug, mark, redraw),
  );
}

// Adding a row redraws the whole pane, so which panels are open has to
// survive the redraw — otherwise every "+ add" folds the page up on you.
function block(title, count, openByDefault, ...kids) {
  const key = `${S.activeTopic}::${title}`;
  const el = h("details", { class: "block", open: S.openBlocks.has(key) },
    h("summary", {}, title, count != null ? h("span", { class: "count", text: count }) : null),
    h("div", { class: "block-body" }, ...kids));
  el.addEventListener("toggle", () => {
    el.open ? S.openBlocks.add(key) : S.openBlocks.delete(key);
  });
  return el;
}

function mastheadBlock(t, mark) {
  const grid = h("div", { class: "grid" },
    labelled("Title", null, textField(t, "title", mark), "span-2"),
    labelled("Subtitle", null, textField(t, "subtitle", mark), "span-2"),
    labelled("Accent", "tints every rule, pill and swatch on the page", colorField(t, "accent", mark)),
    labelled("Slug", "the filename (change it in Projects)", h("input", { type: "text", class: "mono", value: t.slug || "", disabled: true })),
    labelled("Layout", "how the page draws its gateway · needs js/topics/<layout>.js",
      selectField(t, "layout", Object.entries(LAYOUTS).map(([v, l]) => ({ value: v, label: l })), mark),
      "span-2"),
    labelled("Standfirst question", "the one line set large against the accent rule · simple HTML like <em> is allowed here",
      textField(t, "question", mark, { area: true, rows: 2 }), "span-2"),
  );
  return block("Masthead", null, true, grid);
}

function scopeBlock(t, mark) {
  return block("Scope", `${(t.scope || []).length} paragraphs`, true,
    labelled("Why this is a topic rather than one article", "one paragraph per block, blank line between",
      paragraphField(t, "scope", mark)));
}

// The generic editor behind Method and The corpus: an array of small
// objects with a fixed set of text keys.
function listBlock(title, owner, key, keys, mark, redraw, hint) {
  owner[key] = owner[key] || [];
  const arr = owner[key];
  const body = [h("p", { class: "hint", text: hint })];

  arr.forEach((item, i) => {
    body.push(h("div", { class: "mini" },
      h("div", { class: "mini-head" }, `${i + 1}`, ...rowTools(arr, i, redraw, mark)),
      h("div", { class: "grid" },
        ...keys.map((k) => labelled(k === "k" ? "label" : k === "v" ? "value" : k, null,
          textField(item, k, mark), keys.length === 2 ? "span-2" : "")))));
  });

  body.push(h("button", {
    type: "button", class: "btn btn-tiny", text: `+ add`,
    onclick: () => { arr.push(Object.fromEntries(keys.map((k) => [k, ""]))); mark(); redraw(); },
  }));
  return block(title, `${arr.length}`, false, ...body);
}

/* ── The gateway ──────────────────────────────────────────────────
   What the reader is asked to choose between, and what that choice
   is called. Only meaningful for a topic that HAS sections; a topic
   with none puts its categories straight on the page.
   ─────────────────────────────────────────────────────────────── */

function gatewayBlock(t, mark) {
  t.gateway = t.gateway || {};
  const none = !(t.sections || []).length;
  const grid = h("div", { class: "grid" },
    labelled("Heading", 'the line above the gateway, e.g. "Choose a country"',
      textField(t.gateway, "label", mark, { ph: "Ways in" }), "span-2"),
    labelled("Unit", "one of them", textField(t.gateway, "unit", mark, { ph: "country" })),
    labelled("Unit, plural", "several of them", textField(t.gateway, "unitPlural", mark, { ph: "countries" })),
    labelled("Note", "one line under the heading",
      textField(t.gateway, "note", mark, { area: true }), "span-4"),
    labelled("Empty line", "shown on a section page that has nothing published in it yet",
      textField(t.gateway, "emptyHint", mark, { area: true }), "span-4"),
  );
  const body = [
    h("p", { class: "hint", text: none
      ? "This topic has no sections, so there is no gateway to label; only the empty line below is used."
      : "The gateway is the first choice the reader makes. Everything here is wording; the picture it is drawn as comes from Layout, in Masthead." }),
    grid,
  ];
  return block("Gateway (the first choice)", null, false, ...body);
}

/* ── Categories ───────────────────────────────────────────────────
   The kinds of piece a page can hold. THE RULE: a category with
   nothing published in it is never printed, anywhere. So these are
   free to be aspirational (an empty one costs the reader nothing).
   ─────────────────────────────────────────────────────────────── */

// Shared by the topic-level list and a section's own list.
function categoryRows(owner, mark, redraw) {
  owner.categories = owner.categories || [];
  const arr = owner.categories;
  const rows = arr.map((c, i) => h("div", { class: "mini" },
    h("div", { class: "mini-head" }, c.label || c.key || `category ${i + 1}`,
      ...rowTools(arr, i, redraw, mark, "category")),
    h("div", { class: "grid" },
      labelled("Key", "what a publication names", textField(c, "key", mark, { mono: true, ph: "tracking" })),
      labelled("Label", "the heading", textField(c, "label", mark), "span-2"),
      labelled("Note", "the small line beside the heading",
        textField(c, "note", mark, { ph: "with official results" })),
      labelled("Blurb", "one or two lines under the heading",
        textField(c, "blurb", mark, { area: true }), "span-4"))));

  rows.push(h("button", {
    type: "button", class: "btn btn-tiny", text: "+ add category",
    onclick: () => {
      arr.push({ key: `category-${arr.length + 1}`, label: "New category", note: "", blurb: "" });
      mark(); redraw();
    },
  }));
  return rows;
}

function categoriesBlock(t, mark, redraw) {
  t.categories = t.categories || [];
  const overridden = (t.sections || []).filter((x) => (x.categories || []).length);
  const body = [
    h("p", { class: "hint", text:
      "The kinds of piece this topic publishes. A category with nothing in it is never shown on the site, so an empty one is free." }),
  ];
  if (overridden.length) {
    body.push(h("p", { class: "hint", text:
      `${overridden.length} section(s) carry their own categories and ignore this list: ` +
      overridden.map((x) => x.label || x.key).join(", ") + "." }));
  }
  body.push(...categoryRows(t, mark, redraw));
  return block("Categories (the kinds of piece)", `${t.categories.length}`, false, ...body);
}

/* ── Sections ─────────────────────────────────────────────────────
   The first level: a country, a road, a branch. A section is always
   listed in the gateway, even with nothing published in it, and that is
   how the structure stays walkable.
   ─────────────────────────────────────────────────────────────── */

function sectionsBlock(t, mark, redraw) {
  t.sections = t.sections || [];
  const isMap = t.layout === "map";
  const body = [
    h("p", { class: "hint", text:
      "A section is always shown in the gateway, published or not. Leave this empty for a topic whose categories sit straight on the page." }),
  ];

  t.sections.forEach((sec, i) => {
    const own = (sec.categories || []).length;
    const grid = h("div", { class: "grid" },
      labelled("Key", "used by publications and by the URL (#/key)",
        textField(sec, "key", mark, { mono: true, ph: "es" })),
      labelled("Label", null, textField(sec, "label", mark), "span-2"),
      isMap
        ? labelled("ISO code", "ISO 3166-1 alpha-2 (what the map is keyed on)",
            textField(sec, "iso", mark, { mono: true, ph: "ES" }))
        : labelled("Sub-label", "the small line under the name", textField(sec, "full", mark)),
      isMap ? labelled("Sub-label", "the small line under the name", textField(sec, "full", mark)) : null,
      labelled("Colour", "takes over the page when this section is open", colorField(sec, "color", mark, t.accent)),
      labelled("Second colour", "optional (the other half of a flag bar)",
        colorField(sec, "color2", mark, sec.color || t.accent)),
      labelled("Note", "a short line of detail", textField(sec, "note", mark), "span-2"),
      labelled("Blurb", "the paragraph on the card and at the top of its page",
        textField(sec, "blurb", mark, { area: true, rows: 3 }), "span-4"),
    );

    // A section may carry its own categories when the sections differ
    // from one another — the Prado's roads do, its countries would not.
    const ckey = `${t.slug}::sec-cats::${sec.key}`;
    const cdet = h("details", { class: "block", open: S.openBlocks.has(ckey) },
      h("summary", {}, "Its own categories",
        h("span", { class: "count", text: own ? `${own} · overrides the topic's` : "none · uses the topic's" })),
      h("div", { class: "block-body" },
        h("p", { class: "hint", text:
          "Leave this empty and the section uses the topic's categories. Add one and this list replaces them for this section only." }),
        ...categoryRows(sec, mark, redraw)));
    cdet.addEventListener("toggle", () => {
      cdet.open ? S.openBlocks.add(ckey) : S.openBlocks.delete(ckey);
    });

    body.push(h("div", { class: "mini" },
      h("div", { class: "mini-head" },
        h("span", { class: "swatch", style: { background: sec.color || t.accent || "#b8902a" } }),
        sec.label || sec.key || `section ${i + 1}`,
        ...rowTools(t.sections, i, redraw, mark, "section")),
      grid, cdet));
  });

  body.push(h("button", {
    type: "button", class: "btn btn-tiny", text: "+ add section",
    onclick: () => {
      t.sections.push({ key: `section-${t.sections.length + 1}`, label: "New section",
                        full: "", color: "", note: "", blurb: "", categories: [] });
      mark(); redraw();
    },
  }));
  return block("Sections (the ways in)", `${t.sections.length}`, false, ...body);
}

function facetsBlock(t, mark, redraw) {
  t.facets = t.facets || {};
  const names = Object.keys(t.facets);
  const body = [h("p", { class: "hint", text: "Extra taxonomy a page's own script may read (the Congress hemicycle is drawn from the \u201cparty\u201d facet's colours and seat counts). Nothing here is printed by the shared engine, so most topics need none." })];

  names.forEach((name) => {
    const facet = t.facets[name];
    facet.values = facet.values || {};
    facet.order = facet.order && facet.order.length ? facet.order : Object.keys(facet.values);
    // Any value added straight to the JSON still gets an ordered slot.
    Object.keys(facet.values).forEach((k) => { if (!facet.order.includes(k)) facet.order.push(k); });


    const key = h("input", { type: "text", class: "mono", value: name });
    key.addEventListener("change", () => { renameFacet(t, name, key.value.trim()); mark(); redraw(); });

    const rows = facet.order.map((vk, i) => {
      const v = facet.values[vk] = facet.values[vk] || { label: vk };
      const vkey = h("input", { type: "text", class: "mono", value: vk });
      vkey.addEventListener("change", () => { renameValue(facet, vk, vkey.value.trim(), t, name); mark(); redraw(); });
      return h("div", { class: "mini" },
        h("div", { class: "mini-head" },
          h("span", { class: "swatch", style: { background: v.color || t.accent || "#b8902a" } }),
          v.label || vk,
          ...rowTools(facet.order, i, redraw, mark, "value").slice(0, 3),
          h("button", { type: "button", class: "btn btn-tiny btn-danger", text: "remove",
            onclick: () => {
              if (!confirm(`Remove "${v.label || vk}" from ${name}?`)) return;
              facet.order.splice(i, 1); delete facet.values[vk]; mark(); redraw();
            } })),
        h("div", { class: "grid" },
          labelled("Key", "used in publications", vkey),
          labelled("Label", null, textField(v, "label", mark)),
          labelled("Full name", "the small line underneath", textField(v, "full", mark)),
          labelled("Colour", "optional (falls back to the accent)", colorField(v, "color", mark, t.accent || "#b8902a")),
          labelled("Seats", "whole numbers only · used to draw the hemicycle",
            textField(v, "seats", mark, { mono: true, ph: "0" })),
        ));
    });

    const fkey = `${t.slug}::facet::${name}`;
    const fdet = h("details", { class: "block", open: S.openBlocks.has(fkey) },
      h("summary", {}, name, h("span", { class: "count", text: `${facet.order.length} values` })),
      h("div", { class: "block-body" },
        h("div", { class: "grid" },
          labelled("Facet key", "referenced by the topic\u2019s own script", key),
          labelled("Label", null, textField(facet, "label", mark), "span-2"),
          h("div", {},
            h("button", { type: "button", class: "btn btn-tiny btn-danger", text: "delete facet",
              onclick: () => {
                if (!confirm(`Delete the whole "${name}" facet?`)) return;
                delete t.facets[name]; mark(); redraw();
              } })),
        ),
        ...rows,
        h("button", { type: "button", class: "btn btn-tiny", text: "+ add value",
          onclick: () => {
            const k = `value-${facet.order.length + 1}`;
            facet.values[k] = { label: "New value" };
            facet.order.push(k); mark(); redraw();
          } })));
    fdet.addEventListener("toggle", () => {
      fdet.open ? S.openBlocks.add(fkey) : S.openBlocks.delete(fkey);
    });
    body.push(fdet);
  });

  body.push(h("button", {
    type: "button", class: "btn btn-tiny", text: "+ add facet",
    onclick: () => {
      let k = "facet", n = 1;
      while (t.facets[k]) k = `facet-${++n}`;
      t.facets[k] = { label: "New facet", order: [], values: {} };
      mark(); redraw();
    },
  }));
  return block("Facets (extra taxonomy)", `${names.length}`, false, ...body);
}

// Renaming a facet has to carry the publications with it, or the page
// quietly stops finding anything.
function renameFacet(t, from, to) {
  if (!to || to === from || t.facets[to]) return;
  const rebuilt = {};
  Object.keys(t.facets).forEach((k) => { rebuilt[k === from ? to : k] = t.facets[k]; });
  t.facets = rebuilt;
  (t.publications || []).forEach((p) => {
    if (p.facets && from in p.facets) { p.facets[to] = p.facets[from]; delete p.facets[from]; }
  });
}

function renameValue(facet, from, to, t, facetName) {
  if (!to || to === from || facet.values[to]) return;
  facet.values[to] = facet.values[from];
  delete facet.values[from];
  facet.order = facet.order.map((k) => (k === from ? to : k));
  (t.publications || []).forEach((p) => {
    const v = p.facets && p.facets[facetName];
    if (Array.isArray(v)) p.facets[facetName] = v.map((k) => (k === from ? to : k));
    else if (v === from) p.facets[facetName] = to;
  });
}

function publicationsBlock(t, topicSlug, mark, redraw) {
  t.publications = t.publications || [];
  const sections = t.sections || [];
  const body = [h("p", { class: "hint", text:
    "What has actually been published under this topic. A publication becomes a link only once its page exists; one with status \u201cplanned\u201d is hidden from the topic page entirely, and a category with nothing in it is never printed, so the page only ever shows what is really there." })];

  t.publications.forEach((pub, i) => {
    const pubSlug = (pub.slug || "").trim();
    const hasPage = S.pages.has(pubSlug);
    const inProjects = S.projects.some((p) => slugFor(p) === pubSlug);

    // Which categories apply depends on the section it sits in, because
    // a section may carry its own list.
    const sec = sections.find((x) => x.key === pub.section);
    const cats = (sec && (sec.categories || []).length) ? sec.categories : (t.categories || []);

    const grid = h("div", { class: "grid" },
      labelled("Number", null, textField(pub, "num", mark, { mono: true, ph: "01" })),
      labelled("Status", null, selectField(pub, "status",
        Object.entries(STATUSES).map(([v, l]) => ({ value: v, label: l })), mark, { on: redraw })),
      sections.length
        ? labelled("Section", "which country / road / branch it belongs to",
            selectField(pub, "section", [{ value: "", label: "— none —" },
              ...sections.map((x) => ({ value: x.key, label: `${x.label || x.key} (${x.key})` }))],
              mark, { on: redraw }))
        : labelled("Section", "this topic has no sections",
            h("input", { type: "text", value: "— not used —", disabled: true })),
      labelled("Category", "which heading it appears under",
        cats.length
          ? selectField(pub, "category", [{ value: "", label: "— none —" },
              ...cats.map((c) => ({ value: c.key, label: `${c.label || c.key} (${c.key})` }))], mark)
          : h("input", { type: "text", value: "— no categories declared —", disabled: true })),
      labelled("Title", null, textField(pub, "title", mark), "span-3"),
      labelled("Date", null, textField(pub, "date", mark, { ph: "2026" })),
      labelled("Page slug", "→ projects/<slug>.html", textField(pub, "slug", mark, { mono: true, on: redraw }), "span-2"),
      labelled("Description", null, textField(pub, "desc", mark, { area: true }), "span-2"),
    );

    // Say it plainly when a publication would land nowhere.
    const orphan = [];
    if (sections.length && !pub.section) orphan.push("no section");
    if (cats.length && !pub.category) orphan.push("no category");

    const foot = h("div", { class: "row-foot" },
      h("span", { class: "tag " + (hasPage ? "tag-ok" : "tag-miss"),
        text: hasPage ? "page ✓" : "no page yet" }),
      h("span", { class: "tag " + (inProjects ? "tag-ok" : "tag-miss"),
        text: inProjects ? "in projects.json" : "not in projects.json" }),
      orphan.length
        ? h("span", { class: "tag tag-miss", text: `${orphan.join(" · ")} · it will not appear` })
        : null,
      !inProjects && pubSlug
        ? h("button", { type: "button", class: "btn btn-tiny", text: "add its row to projects.json",
            onclick: () => addPublicationToProjects(t, pub, topicSlug) })
        : null,
      hasPage
        ? h("a", { class: "btn btn-tiny", href: `../projects/${pubSlug}.html`, target: "_blank", rel: "noopener", text: "open page ↗" })
        : null,
    );

    body.push(h("div", { class: "mini" },
      h("div", { class: "mini-head" }, pub.title || pubSlug || `publication ${i + 1}`,
        ...rowTools(t.publications, i, redraw, mark, "publication")),
      grid, foot));
  });

  body.push(h("button", {
    type: "button", class: "btn btn-tiny", text: "+ add publication",
    onclick: () => {
      t.publications.push({
        slug: "", num: String(t.publications.length + 1).padStart(2, "0"),
        title: "New publication", desc: "", status: "idea", date: "",
        section: (sections[0] || {}).key || "",
        category: ((t.categories || [])[0] || {}).key || "",
      });
      mark(); redraw();
    },
  }));

  const live = t.publications.filter((p) => p.status !== "idea").length;
  return block("Publications", `${t.publications.length} · ${live} visible`, true, ...body);
}

// The manifest drives the topic page; projects.json drives the ← Prev /
// Next → bar. A publication wants a row in both.
function addPublicationToProjects(t, pub, topicSlug) {
  const parent = S.projects.find((p) => slugFor(p) === topicSlug) || {};
  S.projects.push({
    num: pub.num || "", status: pub.status || "idea", type: "article",
    highlighted: false, series: topicSlug, slug: pub.slug.trim(), title: pub.title || "",
    desc: pub.desc || "", cat: parent.cat || "", catLabel: parent.catLabel || "",
    tags: "", img: "images/", alt: "",
  });
  touchProjects();
  renderProjects();
  renderTopicPane();
  setStatus(`Added ${pub.slug} to projects.json as a publication of ${topicSlug}.`);
}

/* ── Publish tab ──────────────────────────────────────────────────── */

function renderDestination() {
  const d = S.deploy || {};
  const el = $("#destination");
  el.innerHTML = "";
  if (!S.live) {
    el.append(h("div", {}, "Publishing runs a script on your Mac, so it needs the admin server. ",
      h("code", { text: "python3 admin/servidor.py" })));
    return;
  }
  if (!d.configured) {
    el.append(h("div", {}, "No ", h("code", { text: "deploy/destino.conf" }),
      " yet (see PUBLICAR.md, step 4). Until it exists, nothing can be published from here."));
    return;
  }
  el.append(
    h("div", {}, h("span", { class: "k", text: "host" }), d.host || "—"),
    h("div", {}, h("span", { class: "k", text: "user" }), d.user || "—"),
    h("div", {}, h("span", { class: "k", text: "remote dir" }), d.dir || "—"),
    h("div", {}, h("span", { class: "k", text: "password" }), "from the Keychain, never from this page"),
  );
}

async function runPublish(ensayo) {
  if (dirtyCount() && !confirm(`You have ${dirtyCount()} unsaved file(s). Publish the version that is on disk anyway?`)) return;
  if (!ensayo && !confirm(
    `Publish to ${S.deploy.host}${S.deploy.dir}?\n\n` +
    `This overwrites the live site at portfolio.jimenascurto.com with what is in this folder right now.` +
    ($("#limpiar").checked ? `\n\nWith "delete remote files" on, anything up there that is not down here is deleted.` : ""))) return;

  const out = $("#publish-out");
  out.hidden = false;
  out.textContent = ensayo ? "Rehearsing…" : "Publishing…";
  $("#rehearse").disabled = $("#publish").disabled = true;
  try {
    const r = await api("/api/publicar", {
      method: "POST",
      body: { ensayo: !!ensayo, limpiar: $("#limpiar").checked },
    });
    out.textContent = r.output || "(no output)";
    setStatus(ensayo ? "rehearsal finished, nothing changed" : "published ✓");
  } catch (err) {
    out.textContent = `Failed: ${err.message}`;
    setStatus(`publish failed: ${err.message}`, true);
  }
  $("#rehearse").disabled = $("#publish").disabled = false;
}

$("#rehearse").addEventListener("click", () => runPublish(true));
$("#publish").addEventListener("click", () => runPublish(false));

/* ── Tabs ─────────────────────────────────────────────────────────── */

function showTab(name) {
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("is-on", b.dataset.tab === name));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("is-on", v.dataset.view === name));
  if (name === "topics") renderTopicRail();
  if (name === "publish") renderDestination();
}
$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest(".tab");
  if (b) showTab(b.dataset.tab);
});

/* ── Boot ─────────────────────────────────────────────────────────────

   The console is a browser page with no database behind it: everything it
   shows is read over HTTP from data/ and written back through the little
   Python server in admin/servidor.py. That has one consequence worth
   stating plainly, because it is the single thing that can make this page
   open and stay empty:

       Opening edit.html by double-clicking it in Finder cannot work.

   A page opened that way runs on file://, where the browser forbids
   reading any neighbouring file — so projects.json never arrives and
   there is nothing to draw. It is not a bug in the console, and no amount
   of reloading fixes it. The page must be *served*, which is what the
   launcher does.

   So there are three states, and the page says out loud which one it is in:

     live       served by admin/servidor.py  → reads and writes data/ directly
     read-only  served by something else     → reads fine, Save downloads files
     blocked    opened as a file             → a full-page explainer, no guessing
   ─────────────────────────────────────────────────────────────────── */

const OPENED_AS_FILE = location.protocol === "file:";
const FALLBACK_CMD =
  "cd /Users/jimenasanchezcurto/Desktop/GAD3/JimenaSCurto.github.io\npython3 admin/servidor.py";

function setMode(kind, text) {
  const chip = $("#mode");
  chip.className = `chip chip-${kind}`;
  chip.textContent = text;
}

/** A copyable command block, with the button that copies it. */
function commandBlock(label, cmd) {
  const pre = h("pre", { class: "snippet", text: cmd });
  const copy = h("button", {
    type: "button", class: "btn btn-quiet", text: "Copy",
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(cmd);
        copy.textContent = "Copied ✓";
      } catch {
        // Clipboard is blocked on file:// in some browsers; select it instead
        // so ⌘C still works and the button never lies about what happened.
        getSelection().selectAllChildren(pre);
        copy.textContent = "Press ⌘C";
      }
      setTimeout(() => { copy.textContent = "Copy"; }, 2500);
    },
  });
  return h("div", { class: "cmd" }, h("div", { class: "cmd-label", text: label }), pre, copy);
}

/**
 * The full-page stop sign. Used only when the console genuinely cannot read
 * anything, so it replaces the views rather than sitting above them: an
 * empty-looking tool with a small red line in the corner is exactly the
 * failure this is here to prevent.
 */
function blockWith(title, lines, ...blocks) {
  document.body.classList.add("is-blocked");
  const main = $("#views");
  main.textContent = "";
  main.append(h("section", { class: "view is-on gate" },
    h("div", { class: "gate-card" },
      h("h1", { text: title }),
      ...lines.map((t) => h("p", { html: t })),
      ...blocks)));
}

function fileProtocolGate() {
  setMode("read", "not served");
  blockWith(
    "This page has to be served, not opened",
    ["You opened <code>edit.html</code> straight from Finder, so the browser is running it " +
     "on <code>file://</code>. On <code>file://</code> a page is not allowed to read the " +
     "files next to it, which is why the projects and topics are missing: " +
     "<b>the console is fine, it simply has nothing to read.</b>",
     "Start the local server instead and this page fills itself in. " +
     "The easiest way is to double-click <b>Abrir admin.command</b> inside the " +
     "<code>admin</code> folder — it starts the server and opens the console for you."],
    commandBlock("Or, from Terminal, in one line:", FALLBACK_CMD),
    h("p", { class: "sub", html:
      "Once it is running, the console lives at " +
      "<a href=\"http://127.0.0.1:8731/admin/edit.html\">http://127.0.0.1:8731/admin/edit.html</a>. " +
      "Bookmark that address and use it from then on." }));
}

function unreadableGate(detail) {
  setMode("read", "no data");
  blockWith(
    "Served, but data/projects.json did not load",
    ["Something is serving this page, but the request for <code>../data/projects.json</code> " +
     "came back empty. The usual cause is that the server was started inside " +
     "<code>admin/</code> rather than at the top of the portfolio folder, so " +
     "<code>data/</code> is not underneath it.",
     detail ? `The browser reported: <code>${esc(detail)}</code>` : ""].filter(Boolean),
    commandBlock("Stop that server and run this instead:", FALLBACK_CMD));
}

function readOnlyBanner() {
  const view = document.querySelector('[data-view="projects"]');
  view.prepend(h("div", { class: "banner" },
    h("b", { text: "Read-only mode — edits here are downloaded, not saved" }),
    "Everything reads and renders correctly, but Save hands you files to move by hand " +
    "and Publish is off, because the thing serving this folder is a plain static server " +
    "with no way to write. To edit in place, stop it and start the admin server:",
    h("pre", { text: FALLBACK_CMD })));
}

async function boot() {
  // Checked before any fetch: on file:// the fetches below fail in ways that
  // differ by browser, and the resulting console noise hides the real answer.
  if (OPENED_AS_FILE) return fileProtocolGate();

  try {
    const d = await api("/api/estado");
    S.live = true;
    S.projects = d.projects || [];
    S.topics = d.topics || {};
    S.pages = new Set(d.pages || []);
    S.images = d.images || [];
    S.deploy = d.deploy || { configured: false };
    setMode("live", "saves to disk");
  } catch {
    // Served, but not by servidor.py — read what we can over plain HTTP.
    S.live = false;
    const problem = await bootStatic();
    if (problem) return unreadableGate(problem);
    setMode("read", "read-only");
    readOnlyBanner();
  }

  // Older rows predate the status and type fields; the site reads them as
  // completed articles, so the console should show exactly that.
  S.projects.forEach((p) => {
    if (!p.status) p.status = "completed";
    if (!p.type) p.type = "article";
    if (p.series == null) p.series = "";
    // The flag may arrive from a hand-edited file as "true" or 1.
    p.highlighted = p.highlighted === true || p.highlighted === 1 ||
                    p.highlighted === "true" || p.highlighted === "1";
  });

  renderProjects();
  renderTopicRail();
  renderDestination();
  refreshSave();

  // If a file was edited by hand past the cap, say so rather than silently
  // dropping the extras — gallery.js keeps the first three. This is written
  // after the render so it is the message left on screen.
  if (highlighted().length > MAX_HIGHLIGHTED) {
    setStatus(`${highlighted().length} projects are highlighted but the home page shows ` +
              `only the first ${MAX_HIGHLIGHTED}. Untick the extras.`, true);
  } else {
    setStatus(`${S.projects.length} projects · ${Object.keys(S.topics).length} topic manifests`);
  }
}

/**
 * The read-only path: the same files, read over plain HTTP.
 * Returns null when it worked, or a short reason when projects.json
 * could not be read at all.
 */
async function bootStatic() {
  try {
    const r = await fetch("../data/projects.json", { cache: "no-store" });
    if (!r.ok) return `${r.status} ${r.statusText}`;
    S.projects = await r.json();
    if (!Array.isArray(S.projects)) return "projects.json is not a list of projects";
  } catch (e) {
    S.projects = [];
    return e.message || "the request failed";
  }

  for (const p of S.projects.filter((x) => x.type === "series")) {
    const slug = p.slug || slugFor(p);
    try {
      const r = await fetch(`../data/topics/${slug}.json`, { cache: "no-store" });
      if (r.ok) S.topics[slug] = await r.json();
    } catch { /* no manifest yet, which is a normal state */ }
  }

  // Which pages exist, asked one HEAD at a time.
  await Promise.all(S.projects.map(async (p) => {
    const slug = slugFor(p);
    try {
      const r = await fetch(`../projects/${slug}.html`, { method: "HEAD" });
      if (r.ok) S.pages.add(slug);
    } catch { /* treated as missing */ }
  }));
  return null;
}

boot();
