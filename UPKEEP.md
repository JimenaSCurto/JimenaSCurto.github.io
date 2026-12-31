# Portfolio Upkeep Guide

Everything on this site is driven by a few files. You never have to hand-edit the
gallery or navigation — you use the admin interface and move a couple of files into
place. This guide tells you **exactly** what to do, step by step.

---

## How the site fits together (read once)

```
data/projects.json ──(slug)──► projects/<slug>.html
       │                              │
   js/gallery.js                  js/header.js
   builds the cards           shared top nav + ← Prev / Next → bar

   a TOPIC's page additionally reads its own manifest:
data/topics/<slug>.json ──► js/topic.js ──► scope · sections · categories
                                 │
                        js/topics/<layout>.js   how the gateway is drawn
                        css/topics/<slug>.css   how the topic looks
```

- **`data/projects.json`** — the list of projects. Controls the cards on the home page
  and the order of the ← Previous / Next → links between project pages.
- **`projects/<slug>.html`** — one page per project. The body is a blank canvas you
  design freely; the shared header and prev/next bar are injected automatically.
- **`images/`** — cover images and any other pictures.
- **`data/maps/world-110m.svg`** — the world map the Electoral topic is entered
  through, generated once and committed. One `<path data-iso="ES">` per country,
  Natural Earth 1 projection. Nothing fetches it at build time; it is just a file.
- **`admin/edit.html`** — the control panel. Run with `admin/servidor.py` behind it, it
  writes straight into the folders above: **Save** rewrites `data/projects.json` and any
  topic manifest you touched, covers land in `images/`, and a new page appears in
  `projects/`. Nothing goes through the Downloads folder any more.

---

## Opening the admin

**Double-click `admin/Abrir admin.command`.** It starts the local server and opens the
console in your browser. Leave the Terminal window it opens alone while you work, and
close it (or press `Ctrl+C` in it) when you are done.

The same thing, typed:

```bash
cd /Users/jimenasanchezcurto/Desktop/GAD3/JimenaSCurto.github.io
python3 admin/servidor.py
```

Either way the site is served at **http://127.0.0.1:8731** and the console is at
**http://127.0.0.1:8731/admin/edit.html** — worth a bookmark. Starting it twice is
harmless: the second run notices the first and just opens the browser. If 8731 happens
to be taken by something else, it moves to the next free port and prints the address.

> **Never open `admin/edit.html` by double-clicking it in Finder.** A page opened that
> way runs on `file://`, where the browser forbids it from reading `data/projects.json`,
> so the console comes up completely empty. If that happens the page now says so in full
> and tells you what to do instead, rather than looking broken.

The console has three tabs:

| Tab | What it edits |
| --- | --- |
| **Projects** | `data/projects.json` — the home page cards and the ← Prev / Next → chain |
| **Topics** | `data/topics/<slug>.json` — one topic's scope, sections, categories and publications |
| **Publish** | runs `deploy/publicar.sh` to send the folder to IONOS |

**Save** (or `⌘S`) writes every file you changed, straight into the repo. The button
says how many files are waiting; when it says *Saved*, the disk matches the screen. The
browser will also stop you leaving the page with unsaved changes.

> **Read-only mode.** If you open the console any other way — `python3 -m http.server`,
> or the file double-clicked in Finder — the chip by the title says `read-only`.
> Everything still edits, but Save hands you files to move by hand and Publish is off.
> The chip is the thing to check if a save ever seems not to stick.

> The admin never reaches the web: `deploy/publicar.sh` leaves the whole `admin/` folder
> out of every upload, and the server only answers requests coming from this Mac.

---

## TASK 1 — Add a new project

1. In the admin, click **+ Add project**. A new card appears at the bottom.
2. Fill in the fields:
   - **Number** (e.g. `07`), **Category key** + **Category label**, **Tags**,
     **Title**, **Description**.
   - **Page slug** — the page's filename. Leave it blank to auto-fill from the title,
     or type your own (lowercase, words separated by hyphens, e.g. `07-elections`).
     This becomes `projects/<slug>.html`.
   - **Status** and **Type** — see TASK 5 and TASK 6. A new row starts as a *planned
     article*; change it before you forget, because Type decides what kind of page you get.
3. **Set the cover image:** click **Choose a cover** and pick a picture. It is renamed
   `<slug>-cover.<ext>`, written into `images/`, and the path is filled in for you.
4. Click **create the page** at the foot of the card. `projects/<slug>.html` appears —
   a blank canvas for an article, the topic shell plus a starter manifest for a topic.
   It refuses to overwrite a page that already exists, so the button is always safe.
5. Press **Save** (`⌘S`).
6. Open `projects/<slug>.html` in your editor and build the page — see **TASK 4**.
7. Commit, and publish — see **Publishing** at the bottom.

After this, the new card shows on the home page, links to the new page, and the
← Prev / Next → links on the neighbouring pages update on their own.

---

## TASK 2 — Change a cover, title, tags, or description (no page rewrite)

1. Open the admin. Click the card to expand it, and edit the fields.
2. To swap the cover: use **Choose a cover** again — the new file is written into
   `images/` under the same name-from-slug rule.
3. Press **Save** (`⌘S`).
4. Commit, and publish.

(You do **not** touch the page file for data-only edits like these.)

---

## TASK 3 — Reorder or remove a project

**Reorder:** drag a card by the `⠿` handle into the position you want, then **Save**.
The cards **and** the Prev/Next order both follow the new order.

**Remove:** click **remove project** at the foot of the card, then **Save**. The row
leaves `projects.json`; the page and the cover stay on disk, on purpose. Delete
`projects/<slug>.html` yourself if you really want it gone — the admin never deletes a
page you might have spent a week designing.

---

## TASK 4 — Design or edit a project page

Each `projects/<slug>.html` is a **blank canvas**. Open it in your editor.

**Edit ONLY the part between these two markers:**

```html
<!-- ▼▼▼ YOUR UNIQUE PROJECT DESIGN GOES HERE ▼▼▼ -->
<main class="placeholder"> ... </main>
<!-- ▲▲▲ END OF YOUR DESIGN ▲▲▲ -->
```

- Replace the `<main>` with your write-up, images, charts, whatever you like.
- Add styles in the `<style>` block in the `<head>`, or link a separate stylesheet,
  e.g. `<link rel="stylesheet" href="07-elections.css">` (put the CSS file in
  `projects/`). Each page can look completely different from the others.
- Put any images the page uses in `images/` and reference them as `../images/yourpic.webp`.

**Do NOT touch these — they run the shared header and navigation:**

```html
<link rel="stylesheet" href="../css/header.css">   <!-- shared header styling -->
<div id="site-header"></div>                        <!-- top nav, injected -->
<div id="project-nav"></div>                         <!-- prev/next bar, injected -->
<script src="../js/header.js"></script>              <!-- makes both work -->
```

Commit and push when done.

---

## TASK 5 — Set a project's status

Every project has a **Status** in the admin (field `status` in `projects.json`):

| Status | On the site | Orb |
|---|---|---|
| `completed` | shown, labelled "Completed" | *solving* (gold) |
| `in-progress` | shown, labelled "In progress" | *connecting* |
| `idea` | shown, labelled **"Planned"** | *breathing* |

**Status no longer hides anything.** All three appear on the home page and in the
counts, and the status legend filters by them. What decides whether a card is a
link is whether `projects/<slug>.html` exists: no page, and the card reads
"forthcoming" and cannot be clicked.

That is deliberate. A topic is worth showing while it is still an idea — its
scope and its index of ways in are readable work in their own right. An article
you are not ready to show simply has no page yet.

> **To keep something genuinely unpublished, leave its page out of
> `projects/`.** A row in `projects.json` with no page is inert and safe. A page
> that exists is reachable by anyone who guesses its URL, whatever its status
> says.
>
> Inside a topic manifest the old rule still holds: a publication with
> `"status": "idea"` is hidden from the topic page entirely.

---

## TASK 6 — The four things that decide where a project shows up

Every project row carries four independent settings. They do different jobs and
none of them is cosmetic.

| Axis | Values | What it decides |
|---|---|---|
| **Status** | completed · in progress · planned | The orb and the word on the card. A label, never a gate. |
| **Type** | standalone article · topic | Which kind of page it has, and which group it falls into. |
| **Highlighted** | on / off, **three at most** | Whether it is lifted to the top of the home page. |
| **Local** | on / off | Whether the project exists on the published site at all. |

### Local only

`"local": true` on a project row keeps that work on this Mac and off
`portfolio.jimenascurto.com`. Both halves of that are real, and they are two
different mechanisms, so neither can be forgotten:

- **The card.** `js/gallery.js` draws it here, with a dashed *LOCAL ONLY* tag at
  its top right, and does not draw it on the live site at all. It is dropped
  before anything counts it, so the project count, the filters and the group
  headings never hint that something is missing. "Here" means `file://`,
  `localhost`, `127.0.0.1` or a `.local` / `.test` host. Anything else is
  treated as public, which is the safe way round: a new domain hides the
  local-only work by default rather than exposing it.
- **The files.** `deploy/publicar.sh` reads the same flag and adds
  `projects/<slug>.html`, `data/topics/<slug>.json`, `css/topics/<slug>.css` and
  `images/<slug>-*` to its exclude list, so the page is not reachable by typing
  its URL either. The rehearsal prints which slugs it is holding back.

Today exactly one project uses it: **01 Mapping the Rhetoric**, parked while the
Congress work is rebuilt. It is a normal project here in every other respect.

> If you ever publish from somewhere other than `deploy/publicar.sh`, this second
> half does not happen. Use the script (or the admin's Publish tab, which runs it).

### Highlighted projects

The home page's §01 has three groups, in this order:

1. **Highlighted Projects** (up to three), chosen by hand. Either type may be here.
2. **Topics** — the recurrent publications.
3. **Selected Works** — the standalone articles.

Ticking **Highlighted** on a project row moves it into the first group *and takes
it out of the group it would otherwise sit in*, so no card is ever on the page
twice. The admin refuses a fourth tick and tells you which three are spending the
slots; a publication inside a topic cannot be highlighted at all, because it does
not appear on the home page in the first place. If `projects.json` is edited by
hand past three, the site shows the first three and the admin says so on load.

### Reading Politics

Right above Highlighted Projects sits **Reading Politics**: one project per
country, each a hub of readings with its own branding. Tick **Reading Politics**
on a project row (`"readingPolitics": true`) to put it there. It wins over
Highlighted, so a country never appears twice and never spends a highlight slot,
and on the live site the group shows whatever the hubs' status.

Today it holds **Reading Spanish Politics** and **Reading Argentine Politics**.

**The two projects are drawn as newspapers.** Each one is a tilted front page with the
project's name on a coloured band, one finding as the headline, and its other readings as
stories. The lead chart is printed on the paper and runs off its edge into the dark page.
`js/politics-press.js` draws them and `css/politics-press.css` styles them; `"flag": "es"` /
`"ar"` on the project row picks the edition.

- **The words** (headlines and decks, English and Spanish) are in
  `data/politics-press.json`. **Read them again whenever a poll snapshot is updated**: the
  lines, the big figure and the worry labels follow the data on their own, the headlines do not.
- **The small facts** (91 polls, 85 speeches): poll counts are read from the snapshot named in
  `"count"`; the rest come from `facts` in `data/topics/<slug>.json`.
- **A new reading** needs a story in `data/politics-press.json` to appear on the front page.
- **Under the mouse** (2026-12-30, Jimena wanted it obvious that they can be clicked): the
  sheet straightens, lifts and leans after the pointer, and a label at the cursor says what a
  click opens (the edition, or the one story underneath). Touch screens and reduced motion
  get neither; the small arrow on each story is always there. The same day the sheets went
  from 800px to 640px wide at most (`--pp-width`), because they felt too big.
- **Kept short on a computer** (2026-12-30, Jimena asked for as little height as possible): from
  1200px up the Argentine sheet overlaps the end of the Spanish one (`--overlap`), and from 901px
  only the first story of each paper shows its count. Phones keep the full stacked layout.
- Without `js/politics-press.js` the group falls back to the old flag cards in `js/gallery.js`.
Both hubs are drawn by the same `js/spanish-politics.js` and
`css/spanish-politics.css`; a hub names its own manifest on its mount
(`<main id="sp" data-manifest="../data/topics/<slug>.json">`) and its country
in the manifest's `country` field. The first Argentine reading, *Milei, month by month*
(`projects/10-milei.html`, `css/ar-milei.css`, `js/ar-milei.js`), draws from
`data/argentina/milei.json`, written by `build/milei_snapshot.py` in the project
folder (the events and the Di Tella series it carries are curated there, in
`data/eventos_milei.json` and `data/series_externas.json`). The second, *The vote, month by month*
(`projects/10-intencion-de-voto.html`), wears the first reading's stylesheet plus
`css/ar-voto.css`, and draws `data/argentina/voto.json` with `js/ar-voto.js`; its
snapshot is written by `build/voto_snapshot.py` from `data/eventos_voto.json` and
`data/referencias_voto.json`. The third, *The 2027 race, month by month*
(`projects/10-presidencial-2027.html`), wears both stylesheets and draws
`data/argentina/r2027.json` with `js/ar-2027.js`, written by `build/r2027_snapshot.py`
from `data/eventos_2027.json`. `css/ar-reading.css` is no longer worn by any page; it
stays on the local-only list so it is never published as a stray file. Their data lives outside this repo, in
`~/Desktop/Portfolio/Reading Argentine Politics/data/encuestas.sqlite`.

### The two project types

The type difference, in full:

| | **Standalone article** | **Topic** (recurrent publication) |
|---|---|---|
| What it is | One finished piece of work | A bank of publications, each with its own page |
| Type field | `article` | `series` |
| Card on the home page | **Square**, under *Selected Works* | **Wide**, under *Topics* |
| Its page | A blank canvas you design | The topic shell, driven by a manifest (TASK 7) |
| Card says | "read →" | "enter the topic →" |

A third thing exists: a **publication of a topic**. That is an `article` whose
**Part of topic** field holds a topic's slug. It never appears on the home page —
it lives inside its topic, and its ← Prev / Next → links run between the other
publications of that same topic, with a middle link back up to the topic.

> The data still calls a topic a `series`, because the admin and every saved
> `projects.json` speak that word. Only the wording on the site changed.

**Status is a label, not a gate.** `completed`, `in progress` and `planned` all
show on the home page. What decides whether a card is a *link* is simply whether
`projects/<slug>.html` exists — a project with no page reads "forthcoming" and
stays inert. That is why a topic can be on the site from the day it is an idea:
the scope and the index are worth reading before any publication exists.

---

## TASK 7 — Add or change a topic's manifest

A topic page is nearly empty HTML. Everything it **says** lives in
**`data/topics/<slug>.json`** — and that file has its own tab in the admin.
Everything it **looks like** beyond the shared shell lives in
`css/topics/<slug>.css`.

Open **Topics**, pick the topic in the left rail, and every part of the manifest is a
panel: *Masthead*, *Scope*, *Method*, *The corpus*, *Gateway*, *Sections*,
*Categories*, *Facets*, *Publications*. Add and remove rows with the buttons,
reorder with ▲ ▼, then **Save**.

### The model: sections, then categories

A topic has **two levels**, and it may use one or both.

```
SECTION      the first choice the reader makes
             a country · a road through the collection · a branch of philosophy
   └─ CATEGORY   the kinds of piece that section holds
                 post-election analysis · tracking · party leaders · …
        └─ PUBLICATION   names one section and one category
```

A topic with **no sections** — *Mapping the Rhetoric* — puts its categories
straight on the page and skips the first choice entirely.

**The rule about empty things**, and it is the important one:

- A **category** with nothing published in it is **never printed. Anywhere.**
  Not as a heading, not as an empty list. The page only ever shows what is
  really there. When *every* category on a page is empty, the page says so once,
  properly, and prints what it is waiting for as a quiet index.
- A **section** is **always** listed in the gateway, empty or not — that is what
  keeps the structure of a topic walkable before any of it is written. An empty
  one is marked quiet and says "laid out" rather than "open".

The practical consequence: **categories can be as aspirational as you like.**
An empty one costs the reader nothing, so declare the shape of a topic on day one.

### The manifest, key by key

```jsonc
{
  "title", "subtitle"       what the masthead says
  "accent"                  one hex — tints every rule and swatch on the page
  "layout"                  how the gateway is DRAWN (below)
  "question"                the standfirst, set large against the accent rule
  "scope"                   an array of paragraphs — why this is a topic
  "method"                  [{ name, note }] — the sidebar's method list
  "corpus"                  [{ k, v }] — the little facts grid
  "gateway"                 the wording around the first choice (below)
  "sections"                the first level (below)
  "categories"              the second level (below)
  "facets"                  extra taxonomy a page's own script may read (below)
  "publications"            what has actually been published (below)
}
```

### Layouts — how the gateway is drawn

`"layout"` picks the picture the first choice is drawn as. Each one is a script at
`js/topics/<layout>.js`, loaded by the page *before* `js/topic.js`:

| layout | Used by | The gateway is… |
|---|---|---|
| `map` | Electoral Analysis | A world map. Countries with a section are coloured; hovering one says what is in it. |
| `roads` | Museo del Prado | Seven routes curving out of one origin to seven plates. |
| `branches` | Nobody today (Moral Drift until 30 December 2026) | Three cards, each with its own schematic drift figure. |
| `chamber` | Mapping the Rhetoric | *No gateway* — the categories are the page. The hemicycle is the background. |

> **Reading Spanish Politics is not in this table.** It does not use the topic
> shell at all: it has its own pages, its own stylesheet and its own face. See
> *A project with its own branding*, below.

A layout whose script is missing degrades to a plain index of sections, so a
half-finished layout never breaks a page.

### Sections — the first choice

```jsonc
"sections": [
  { "key": "es",                    // used by publications and by the URL: …#/es
    "label": "Spain",
    "full": "España",               // the small line under the name
    "color": "#c60b1e",             // takes over the page when this section is open
    "color2": "#f1bf00",            // optional — the other half of the flag bar
    "iso": "ES",                    // the "map" layout only: ISO 3166-1 alpha-2
    "note": "General · autonómicas · europeas",
    "blurb": "the paragraph on the card and at the top of its page",
    "categories": [ … ] }           // optional — overrides the topic's list
]
```

Opening a section is `#/<key>` on the same page — one document, two views.
Its `color` becomes the page's accent while it is open, which is what makes the
Spain page red and the *By symbology* page crimson without a line of per-page CSS.

**Own categories.** A section may carry its own `categories`, which replace the
topic's for that section only. The Prado's roads use this: *by era* holds periods,
*by painter* holds painters. Everywhere else, leave it empty and the topic's list
applies to every section.

### Categories — the kinds of piece

```jsonc
"categories": [
  { "key": "post-election",              // what a publication names
    "label": "Post-election analysis",   // the heading
    "note": "with official results",     // the small line beside it
    "blurb": "one or two lines underneath" }
]
```

### Publications

```jsonc
"publications": [
  { "slug": "09-generales-2023",   // → projects/09-generales-2023.html
    "num": "01", "title": "…", "desc": "…",
    "status": "completed",         // "idea" hides it everywhere
    "date": "2026",
    "section": "es",               // which country / road / branch
    "category": "post-election" }  // which heading it appears under
]
```

A publication becomes a link only once its page exists. The admin flags one that
names no section or no category, because such a publication has nowhere to appear.

**Two lists, one job:** a publication listed here also needs a row in
`data/projects.json` (Type = *standalone article*, Part of topic = the topic's
slug) if you want its ← Prev / Next → bar to chain properly. The manifest drives
the topic page; `projects.json` drives navigation.

### Facets — extra taxonomy

`"facets"` is a place to keep structured data a topic's *own script* wants. The
shared engine never prints it. Today exactly one thing uses it: the Congress
hemicycle is drawn from the `party` facet's colours and seat counts.

```jsonc
"facets": {
  "party": {
    "label": "Parliamentary group",
    "order": ["PP", "PSOE"],                       // display order
    "values": {
      "PSOE": { "label": "PSOE", "full": "Partido Socialista…",
                "color": "#E30613", "seats": 121 }
    }
  }
}
```

> The party colours and seat counts in `01-congress.json` are typed by hand from
> the current legislature. If one is wrong, it is one line in that file — and the
> hemicycle redraws itself from it, because the picture is generated, not drawn.

---

## TASK 8 — Start a new topic

1. In the admin, add a project and set **Type = topic (recurrent publication)**.
2. Give it a title and a slug, then click **create the page**. You get *two* files at
   once: `projects/<slug>.html` (the shell) and `data/topics/<slug>.json` (a starter
   manifest with two categories and no publications).
3. Switch to **Topics** — the new topic is in the rail. Fill in the scope, the accent,
   the categories, and the sections if the topic has any.
4. Pick a **Layout** in *Masthead*. `chamber` (no gateway) is the default and needs
   nothing else; the other three each want their script to already exist.
5. Optionally write `css/topics/<slug>.css` to give the topic its own look. The page
   already links it; until the file exists the topic simply wears the shared shell,
   which is a complete, finished page. Write it against
   `body[data-layout="<layout>"]`, which `js/topic.js` sets from the manifest.
6. **Save**, then commit. The topic is live, with an honest empty state, before a
   single publication exists.

### Adding a publication to a topic

A publication needs a row in **two** places, and the admin keeps them together:

1. In **Topics → Publications**, click **+ add publication** and fill it in. Give it the
   slug its page will have.
2. Click **add its row to projects.json** on that publication — it creates the matching
   project row with *Part of topic* already pointing at this topic, so the ← Prev / Next →
   bar chains between the topic's publications rather than the home page's projects.
3. In **Projects**, find that new row and click **create the page**.
4. **Save.** Until the page exists the publication reads *forthcoming* and cannot be
   clicked, so nothing on the site ever leads to a 404.

---

## TASK 9 — Change the home masthead

The home page opens with one row: the name, one sentence and the EN / ES switch.
The English is in `index.html` (`<section class="hero">`), the Spanish in
`js/i18n.js` under `hero.role` and `hero.tagline`. Keep it to one sentence or two:
its job is to leave the Work section on the first screen.

The rotating paintings that used to sit here were retired on 30 December 2026.
`js/paintings.js` and `images/hero-*.webp` are still in the folder, but no page
loads them.

---

## TASK 10 — Change the English or the Spanish

The English text lives in **`index.html`** — that is the original. Edit it there.

The Spanish lives in **`js/i18n.js`**, in one list near the top, keyed by the
`data-i18n="…"` attribute on the English element. To translate something new:

1. In `index.html`, put `data-i18n="some.key"` on the element.
2. In `js/i18n.js`, add `"some.key": "el español",` to the list.

Anything without a Spanish entry simply stays in English, so a half-finished
translation never breaks the page. Project cards come from `data/projects.json`
and are **not** translated yet — they read in English in both languages.

**Reading Spanish Politics works differently**, because its pages load nothing from
the rest of the site (see *A project with its own branding*). Its five pages share
**`js/sp-i18n.js`**, which keeps the same choice under the same key, so a visitor who
picks ES on the home page lands on the hub in Spanish, and the other way round.

- **Words written in a page's HTML** carry their Spanish on the same element:
  `<p data-es="Texto">Text</p>`, or `data-es-html` when the Spanish holds markup
  (`<i>`, `<a>`), and `data-es-alt`, `data-es-aria`, `data-es-title`,
  `data-es-content` for those attributes. Edit the pair together.
- **Words the page's script draws** (headings written by rule, chart labels, the
  tooltips) are in that page's own script, each as an English and Spanish pair.
- **Words that come from data**: the hub manifest gives each object an `es` block
  holding only its Spanish words (`"es": {"label": "…"}`); a snapshot carries its
  labels in both languages, written by its build script.
- `?lang=es` (or `?lang=en`) on a link opens the page in that language for that visit.

---

## Two rules that keep everything working

1. **The slug in `projects.json` must exactly match the page filename.**
   Slug `07-elections` ⇒ file must be `projects/07-elections.html`. If you rename one,
   rename the other. The admin keeps them in sync automatically; just don't rename a
   file by hand without updating its slug.
2. **Commit the JSON and the page file together.** A card whose page file is missing
   reads *forthcoming*; a page file with no matching card gets no Prev/Next links. The
   Projects tab counts both for you: the legend at the top says how many rows are
   without a page.

---

## Publishing

Two separate acts, in whichever order you like.

**Onto the web.** The live site is the IONOS web space behind
`portfolio.jimenascurto.com`. From the admin's **Publish** tab: click
**Rehearse** first — it lists exactly what would be uploaded and writes nothing — read
the list, then click **Publish to IONOS**. On a normal day the list is the handful of
files you actually touched. If it lists hundreds and you changed one, stop and find out
why. The same thing from a terminal, if you prefer:

```bash
bash deploy/publicar.sh --ensayo   # rehearsal
bash deploy/publicar.sh            # for real
```

Full details, including what is never uploaded and what to do when it complains, are in
**PUBLICAR.md**.

**Why a visitor never sees yesterday's version.** `.htaccess` at the root of the
repository goes up with everything else and tells browsers how long they may trust a
saved copy: pages, scripts, styles, data and drawn covers are checked with the server
before every use (a tiny "not modified" answer when nothing changed), pictures after
at most an hour, fonts after a week. Without it Apache sends no rule and a browser
guesses, which once kept a days-old version on screen. Leave it in place; if you ever
replace a picture under the same name, it can take up to an hour to show.

**Into history.** GitHub is your way back, and IONOS never looks at it:

```bash
cd /Users/jimenasanchezcurto/Desktop/GAD3/JimenaSCurto.github.io
git add -A
git status          # check what you changed is staged
git commit -m "Add/update project: <short description>"
git push
```

## Quick reference — which files do what

| File | Role | Edit by hand? |
| --- | --- | --- |
| `data/projects.json` | Project list + order | No — use the admin |
| `data/topics/<slug>.json` | One topic: scope, sections, categories, publications | No — use the admin's Topics tab |
| `data/maps/world-110m.svg` | The world map the Electoral topic is entered through | No — generated once |
| `projects/<slug>.html` | One project's page | Yes — the body only |
| `images/` | Covers & pictures | Drop files in |
| `admin/edit.html`, `admin/admin.js` | The control panel | No |
| `admin/servidor.py` | The local server behind it — never uploaded | No |
| `admin/Abrir admin.command` | Double-click launcher for the two above | No |
| `deploy/publicar.sh` | Sends the folder to IONOS — see PUBLICAR.md | No |
| `js/header.js`, `css/header.css` | Shared header + nav | No |
| `js/gallery.js` | Home-page cards | No |
| `js/politics-press.js`, `css/politics-press.css` | The two newspapers in Reading Politics | No |
| `data/politics-press.json` | Their headlines, in English and Spanish | Yes |
| `js/topic.js`, `css/topic.css` | The topic page shell — shared by all four | No |
| `js/topics/<layout>.js` | How one kind of gateway is drawn | No |
| `css/topics/<slug>.css` | One topic's own look | Yes — see TASK 7 |
| `build/surveys_29n.py` | Writes `data/spain/surveys-29n.json` from the portfolio's copy of the Observatorio | Yes |
| `build/copy_observatorio.py` | Refreshes that copy from the Observatorio, on request only | No |
| `build/observatorio/` | The copy itself (method code and CIS data), never uploaded or committed | No |
| `js/sp-i18n.js`, `css/sp-lang.css` | English / Spanish on the five Reading Spanish Politics pages | No |
| `js/surveys-29n.js`, `css/surveys-29n.css` | The *Keeping up with the Surveys* screen | Yes |
| `js/spanish-politics.js`, `css/spanish-politics.css` | The *Reading Spanish Politics* hub | Yes |
| `css/archivo.css`, `assets/fonts/` | Archivo, self-hosted; that project's only face | No |
| `DESIGN.md` | Both visual worlds, and which files each governs | No |
| `js/orbs.js` | Status orbs | No |
| `js/paintings.js` | Retired hero paintings, loaded by no page | No |
| `js/i18n.js` | The Spanish half of the site | Yes — see TASK 10 |

---

## Pictures that are not yours

Any cover that came from somewhere else carries its source **on the picture**, the
way a newspaper prints a credit under a photograph. Two fields do it:

```jsonc
// in data/projects.json, on the project row
"img":          "images/02-spanish-politics-cover.webp",
"imgCredit":    "The Objective (illustration generated with AI)",
"imgCreditUrl": "https://theobjective.com/…"
```

and, on a *Reading Spanish Politics* reading, `coverCredit` / `coverCreditUrl` on
its section in the manifest. A topic may also list anything borrowed in a `credits` block in its
manifest, which prints in the aside under *The corpus*:

```jsonc
"credits": [
  { "what": "Cover illustration", "who": "The Objective (generated with AI)",
    "where": "From Daniel Capó's column of 21 October 2026, used with credit",
    "url": "https://…" }
]
```

**The credit sits on the picture, in a corner, whole.** Every borrowed picture
carries its credit on the image itself, on a dark chip so it reads on light and dark
pictures alike, and it wraps rather than truncating: a credit cut off is not a
credit. The credit names its kind or the work: «Photo: …», «Illustration: …»,
«Collage: …», or for a painting the painter, the title, the year and the collection.
Where it lives: the home cards (`.card-credit`, bottom-left of the plate), the Spanish and Argentine hubs
(`.sp-credit`, top-left under the state pill) and
the Off the Record wall (`.plate-credit`, top-left). Pictures drawn here (the `.svg`
covers) and the *Lady Macbeth* charts are Jimena's own and carry no credit.

**A picture with no credit says so, in red.** The card and the plate both print
*CREDIT PENDING* where the source should be, because a borrowed picture going up
silently is the one failure worth making impossible to miss. A `.svg` cover is
assumed to be drawn here and is never asked for a credit.

Every cover in *Reading Spanish Politics* but one is borrowed and credited, on its card
and in the hub's *Pictures* list (*Spain on Air* is drawn here, by its build script):

- the topic's own: The Objective's (AI-generated, from Daniel Capó's column);
- *Keeping up with the Surveys*: a collage by **Mario Trigo** over a photograph by
  **Darío Ribelo**, made for Pere Ortín's «Maricarmen convoca elecciones»
  (Catalunya Plural, 7 October 2026);
- *Citizen's Worries*: Jacques-Louis David's *Tennis Court Oath* drawing (1791),
  public domain;
- *Spaniards Born Abroad*: Ventura Álvarez Sala's *Emigrantes* (1908), Museo del
  Prado, public domain (the photograph is the Prado's);
- *Who Votes for Each Party*: Norman Rockwell's *Breakfast Table Political
  Argument*, the *Saturday Evening Post* cover of 30 October 1948. **This one is
  still under copyright** (© SEPS, licensed through Curtis Licensing): the credit
  names it, but a credit is not a licence.

The topic *Reading Argentine Politics* itself wears a photo composite by RTVE's
data unit (**DatosRTVE**), from «Encuestas en Argentina: los últimos sondeos dan
ganador al ultraderechista Milei, aunque habría segunda vuelta» (14 October 2023).
RTVE names no photographer for the photographs inside it, so the credit is RTVE's.
In *Reading Argentine Politics*, *Milei, month by month* wears an illustration by
**Alejandra Svriz** for The Objective, made for Manuel Llamas's column «Sánchez vs
Milei, comparaciones odiosas» (23 November 2023), credited on its plate and in the
hub's *Pictures* list. It too is still under copyright. *The vote, month by month* wears a photograph by
**Carlos Luján for Europa Press** (Milei at Vox's «Viva 24» in Madrid, 19 May 2024),
taken from AS's lead image for «Veda electoral en las Elecciones Legislativas 2025»
(24 October 2025), credited the same way and also under copyright. Because Milei's face sits
where a title would land, that hub sets its card text under the plate at every
width (`body.sp-stack` in `css/spanish-politics.css`).

Each borrowed picture has a `.webp.json` beside it in `images/` recording where it
came from and what was done to it. A credit that names two people and a paper is
long, which is why `.tp-plate-credit` is set at 8px and tight: it has to fit whole.
If you ever lengthen one, check it on the plate rather than trusting the ellipsis.

---

## A project with its own branding

Most project pages wear the site's world: the parchment, Cormorant, the shared
header. **Reading Spanish Politics does not.** Its two pages are a separate piece
of design with their own face and their own palette, and they load none of the
site's stylesheets or scripts:

```
projects/02-spanish-politics.html          the hub
  css/archivo.css                          the face, self-hosted, shared
  css/spanish-politics.css                 near-black, the title set to the measure
  js/spanish-politics.js                   reads data/topics/02-spanish-politics.json

projects/02-keeping-up-with-the-surveys.html   the reading
  css/archivo.css
  css/surveys-29n.css                      pale ground, white cards
  js/surveys-29n.js                        reads data/spain/surveys-29n.json

projects/02-citizens-worries.html          the second reading
  css/archivo.css
  css/citizens-worries.css                 newsprint, weights hanging from a beam
  js/citizens-worries.js                   reads data/spain/worries-23j-29n.json
                                           and data/spain/worries-depth.json

projects/02-born-abroad.html               the third reading
  css/archivo.css
  css/born-abroad.css                      the dashboard's light, one screen, a globe
  js/born-abroad.js                        reads data/spain/born-abroad.json
                                           and data/spain/born-abroad-globe.json

projects/02-who-votes.html                 the fourth reading
  css/archivo.css
  css/who-votes.css                        both of its pages
  js/who-votes-kit.js, js/who-votes.js     reads data/spain/who-votes-29n.json
projects/02-people-like-you.html           its second page, opened from its button
  js/who-votes-kit.js, js/people-like-you.js   reads data/spain/people-like-you.json

projects/02-spain-on-air.html              the fifth reading
  css/spain-on-air.css                     its whole look, its own typeface (Anybody) included
  js/spain-on-air.js                       reads data/spain/spain-on-air.json
```

All six also load `js/sp-i18n.js` and `css/sp-lang.css`: the EN / ES switch at
the right of each page's top bar (see TASK 10).

One face (**Archivo**, variable, served from `assets/fonts/`), two lights: the hub
near-black, the dashboard pale. That is what makes them one project while they
look nothing like each other, and nothing like the rest of the site.

**What this means in practice.**

- `js/topic.js`, `css/topic.css` and `js/header.js` are not involved. Editing them
  cannot change these two pages, and changing these two pages cannot break the
  other topics. The old `dossier` gateway layout was deleted when the hub stopped
  using the shell.
- The hub still says only what **`data/topics/02-spanish-politics.json`** says, so
  the admin's Topics tab still owns the content. It reads `title`, `subtitle`,
  `credits`, `correction`, and each `sections` entry (`label`, `full`, `cover`,
  `coverAlt`, `coverCredit`, `coverCreditUrl`, `page`, `facts`, `preview`). Each of
  those carries its Spanish in an `es` block beside it; the admin edits the English
  and keeps the `es` blocks as they are, so change a Spanish line in the file itself.
- A reading's figures on the hub card are read **live from the reading's own data
  file** (`preview.data`), so the card cannot claim 82 polls on a week the
  snapshot says 94. The `facts` in the manifest are the fallback if that file
  cannot be read.
- There is no prev/next bar on either page. The hub is reached from the home page;
  the reading is reached from the hub, and goes back to it from the top left.
- The design system behind all of this is recorded in **DESIGN.md**, which
  describes both worlds and says which files each one governs.

---

## The portfolio's own copy of the Observatorio

The four Spanish politics snapshots below are written by scripts in `build/` that run
the Observatorio's method on the Observatorio's data. They do **not** read the
Observatorio itself: they read the portfolio's own copy, in **`build/observatorio/`**,
so the two projects can change independently. Editing the Observatorio (its code, its
CIS data, its polls) changes nothing here until you decide it should; editing the copy
changes nothing there.

```
build/observatorio/
  backend/observatorio/       the method: settings, storage, CIS, domain, ingest, core,
                              and their config/ (the copy's own; edit it here freely)
  herramientas/               cis_contraste_provincial.py
  backend/datos_app/          cis.sqlite, observatorio.sqlite, observatorio_datos.sqlite,
                              partidos.json (about 140 MB)
  COPIED.json                 when the data and the code were last copied
```

The one bridge between the two is **`build/copy_observatorio.py`**, and it only runs when
you run it:

```bash
python3 build/copy_observatorio.py --dry-run   # say what would be copied
python3 build/copy_observatorio.py             # take the Observatorio's newer data
python3 build/copy_observatorio.py --code      # ...and its method code too
```

By default it copies **data only**, so any change you made to the method in the copy
survives; `--code` replaces the copy's method with the Observatorio's. It never writes
inside the Observatorio, and never copies `secretos.json`. After a copy, re-run the
build scripts below and publish.

`build/observatorio/` is in `.gitignore` (the CIS database is over GitHub's 100 MB limit,
and the Observatorio's code is not the portfolio's to publish), and `deploy/publicar.sh`
never uploads `build/`. So the copy lives on this Mac only: on a fresh clone, run
`python3 build/copy_observatorio.py --code` once before any build.

---

## The 29-N polling snapshot

*Keeping up with the Surveys* is a static page on a shared web space, so it cannot
query anything. It reads one file:

```
data/spain/surveys-29n.json      one row per published poll, plus the 2023 result
```

written by **`build/surveys_29n.py`**, which reads the poll base in the portfolio's
copy of the Observatorio (see above) and prints a summary of what it found:

```bash
python3 build/surveys_29n.py --dry-run   # print the summary, write nothing
python3 build/surveys_29n.py             # write the snapshot
```

To catch up with new polls: `python3 build/copy_observatorio.py`, then this script,
then publish. The
window is fixed in the script: from the convocation (5 October 2026) to the last
day a poll may legally be published (23 November 2026, five days before the vote,
LOREG art. 69.7). The page itself does the arithmetic, and the one decision worth
knowing is at the top of `js/surveys-29n.js`: a week's figure is each house's
**last** poll of that week averaged across houses, so a daily tracking poll cannot
outvote six other houses.

---

## The worries snapshot (23-J to 29-N)

*Citizen's Worries* reads two files (the home page's worries chart reads the first too):

```
data/spain/worries-23j-29n.json  the twelve most named worries, by year, by study, by age,
                                 by birthplace, and split by electorate
data/spain/worries-depth.json    what the later sections add: combinations of answers, worries
                                 for oneself, sex, income, town size, communities, 2023 voters
```

The second is written by **`build/worries_depth_29n.py`**, which explains each key at its
top. Always run it after the first: the page refuses to draw if the two follow different
worries. The first is written by **`build/worries_29n.py`**, which runs the Observatorio's aggregation of
«España tras el 23J» (`backend/observatorio/cis/foto_actual.py`, in the portfolio's copy)
on the CIS microdata with its corrected weights. The data service checks its schema when
it opens a database, so the script copies the three databases it needs into a temporary
folder, works there, and deletes the copies: not even the portfolio's copy is written.

```bash
python3 build/worries_29n.py --dry-run   # print the summary, write nothing
python3 build/worries_29n.py             # write the snapshot
python3 build/worries_depth_29n.py       # then the deeper figures
```

**The worries page** (redesigned 30 December 2026, approved by Jimena on a canvas of
mockups). Newsprint ground `#e3e5e1`; the three picks are red, teal and black; threads end
in square blocks sized by area; titles are left-aligned; boxes have no border but the bar
their threads hang from. The words and rules are in `js/citizens-worries.js`; the layout is
the `<template>` in the page. Under 1260px wide it shows one worry at a time (at 760 to 1240
the three columns collided). When either data file or the page's css or js changes, raise
the `?v=` dates in the page and at the foot of the script, or returning visitors may mix
versions. Study 3481 (September 2024) is left out: it asked for one problem, not three.

Re-run both if a new CIS study lands before 29-N. Year 3 is always the twelve months that
end with the latest study, so the page moves with it; every headline on the page is a
rule over the data (top of `js/citizens-worries.js`), so a rebuilt snapshot cannot leave
a stale sentence behind. The study dates in the source note at the foot are the exception:
they are typed, in `common()`. The cover, David's 1791 drawing of the Tennis Court Oath
(public domain, origin in `images/02-citizens-worries-cover.webp.json`), is used by the
hub's card and is no longer on the page itself.

---

## The born-abroad snapshot (Españoles nacidos fuera)

*Españoles nacidos fuera* reads two files and the hub shows one picture, all written by
**`build/born_abroad_29n.py`**:

```
data/spain/born-abroad.json        the countries, their regions and continents, each with
                                   its recalled 23-J vote and its vote in each half
data/spain/born-abroad-globe.json  the globe: about 11,000 land dots from data/maps/
                                   world-110m.svg, and each country's centre
images/02-born-abroad-cover.svg    a drawn plate from the same globe (the hub now shows
                                   Álvarez Sala's Emigrantes instead; kept as an alternative)
```

It runs chapter 3 of «España tras el 23J» from the portfolio's copy of the Observatorio,
on temporary copies of its databases, as the worries script does.

```bash
python3 build/born_abroad_29n.py --dry-run   # print the summary, write nothing
python3 build/born_abroad_29n.py             # write the snapshot and the plate
```

Who is shown is a rule, not a list: a country needs 80 interviews (the Observatorio's own
listing) and 40 decided voters in each half of the window. A rebuild can add or drop a
country by itself. The world map is Natural Earth, d3's Natural Earth projection fitted to
1000 x 520; the script inverts that projection to place the dots, so do not swap the map
file for one in another projection without changing `_ne_inverse`.

The page is one screen at 1100 x 700 and up, and stacks below that. A country can be
linked to: `02-born-abroad.html#VE` opens Venezuela.

---

## The Who Votes pages (Quién vota a cada partido)

Two linked pages, redesigned and approved by Jimena on 30 December 2026, with every
figure fitted to the count of 29 November 2026:

```
projects/02-who-votes.html          "Two Spaniards walk apart", the page every link opens
projects/02-people-like-you.html    "How do people like you vote?", opened by its big button
css/who-votes.css                   both pages
js/who-votes-kit.js                 both: party names, colours, order; draws the <template>
js/who-votes.js                     words and rules of the first   (English and Spanish pairs)
js/people-like-you.js               words and rules of the second  (English and Spanish pairs)
data/spain/who-votes-29n.json       figures of the first; the hub's card reads its dates and counts
data/spain/people-like-you.json     5,655 mixes of answers with their vote, 3,498 with opinions
```

The layout is the `<template>` in each page. Parties always go left to right: Podemos,
Frente Amplio, PSOE, others, PP, VOX, SALF (`LR` in the kit).

**The data** comes from `build/who_votes_fit/`; the order to run its scripts is at the top
of `pack.py`. It reweights the CIS interviews of November 2025 to October 2026 until every
party matches the official count in every region. It needs two things from the Observatorio
project that are not in this repository: the official count, and the copy of cis.sqlite with
study 3584. If a CIS post-electoral study appears, it is better evidence than this fit.

**After rebuilding.** The second page writes all its headlines from the data. The first does
not: its figures follow the file, but claims such as "almost double", "level under 35" or
"kept half" are typed in `steps()` and `words()`, so re-read them. Then raise the `?v=` dates
in both pages and at the foot of both scripts, and re-read the homepage's line in
`data/politics-press.json` and the card in `data/topics/02-spanish-politics.json`.

`build/who_votes_29n.py` and `data/spain/who-votes.json` belong to the page before this one
(pre-election, party by party). No page reads them now.

---

## The Christmas speeches (Spain on Air)

*Spain on Air* / *España en antena* reads one file, written by
**`build/spain_on_air.py`**; its cover is drawn from that file by **`build/spain_on_air_cover.py`**:

```
data/spain/spain-on-air.json         for the 85 speeches: source and recording links, farewell,
                                     quoted passages and word counts (never the full texts),
                                     and the label given to each «Dios», «fe» and «proteger»
images/02-spain-on-air-cover.svg     the cover: "patria" once per decade, each as tall as
                                     its number of mentions
```

```bash
python3 build/spain_on_air.py path/to/edition.json
python3 build/spain_on_air_cover.py      # redraws the cover; needs: pip install fonttools brotli
```

Since 30 December 2026 the words are green, with lights wound round them and a star, as a Christmas
tree (same script). The yellow version is in `raw/spain-on-air/cover-before-tree/`, on this Mac only.

An alternative cover ("patria" as a radio signal, one bar per speech) was drawn on 30 December 2026
and not used. Its four files are in `raw/spain-on-air/cover-signal-alternative/`, on this Mac only.

`edition.json` is the frozen export of the speeches analysis (studio/edition.json in its own
folder, outside this repo) and ends in 2025. Later speeches live in **`raw/spain-on-air/later.json`**
(2026 so far; `raw/` is neither committed nor uploaded): add the new one there, with its text, links and the four farewell flags, and run the
build; `LAST` and `SPANS` at the top of `js/spain-on-air.js` move with it.

**The full texts are not published** (Jimena, 26 December 2026): their reuse rights are unclear, and
she is asking the Casa Real about the 52 royal ones. The build keeps the 60-word farewells, the
sentences around the quotations in `js/spain-on-air.js` and a count of every word, so **run it again
after changing a quotation** or adding a phrase to `PAIRS`.

Rates and charts are computed in the browser from those counts, but the findings and the interpretation are written by hand in
`js/spain-on-air.js` and in the page, each as an English and Spanish pair, so **adding a year
means rereading those sentences**, and the 85 and 196,441 in the hub's manifest.

Speeches and quotations stay in Spanish in both versions. On the English page each selected
quotation carries a translation, kept in `EN` at the top of `js/spain-on-air.js`: a new
quotation needs its line there.

**The look** (chosen by Jimena, 30 December 2026): bordeaux red is Franco, yellow is Juan Carlos I,
cream is Felipe VI, and near-black is the needle and the year it is tuned to. The words on the dial
and their headlines are in `DIAL` at the top of `js/spain-on-air.js`. The version before this one is
in `raw/spain-on-air/before-redesign/`.

---

## Moral Drift (the philosophers project)

*Moral Drift* (`projects/08-philosophers.html`) replaced the old topic shell on 30 December 2026.
The finished product is **one HTML file kept outside this repo**, in
`~/Desktop/Portfolio/Vector Philosophy/Moral-Drift.html`, with its own `README.md` and `HANDOFF.md`.
Change the study there, rebuild it there (`python3 presentation/build.py`), then bring it here with:

```bash
python3 build/moral_drift.py
```

That script only reads the product. It writes the page, `css/moral-drift.css`, `js/moral-drift.js`,
`data/moral-drift/study.js`, `images/moral-drift/portraits.webp` and the Cormorant files in
`assets/fonts/`. **Do not edit those by hand.** What the portfolio adds is in the script: the shared
header (which scrolls away; the study's own bar stays), the opening question, the *About* section
with its three bars, the prev/next bar, share links that always name the public address, and no em
dashes in the interface (quotations keep theirs). It stops with a message if the product has changed
in a place it relies on.

- Its row in `data/projects.json` is an **article**, **completed** and **highlighted** (Jimena,
  30 December 2026). It takes the third and last highlight slot.
- `data/topics/08-philosophers.json`, `css/topics/08-philosophers.css` and `js/topics/branches.js`
  belonged to the old page and nothing loads them now. They are kept as a way back.
- The page says that the German alignment was made with Claude and has no independent reader yet.
  Keep that until someone has reviewed it.
- The three English books and Semple's Kant are long out of copyright; sources are named under
  *Sources & method*. The portraits are AI-generated and the page says so.

---

## House style: no em dashes

Nothing a reader sees on the site uses an em dash (—). Use **parentheses** for an
aside, and a comma, colon or semicolon only where parentheses would read badly.
Separators in titles, captions and labels use a middot (·); numeric and date ranges
use an en dash (–).

This applies to `index.html`, every `projects/<slug>.html`, the manifests under
`data/`, the Spanish strings in `js/i18n.js`, and the admin's own interface copy.
Code comments and the ASCII rules in file headers are exempt.
