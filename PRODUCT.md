# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Four audiences arrive at the same pages, and all four are primary. Design cannot
optimise for one at the cost of another.

- **Recruiters and employers** assessing Jimena for a data analyst or research
  role. They skim, and they need proof of skill to be legible fast.
- **Academic and research peers** in NLP, political science and digital
  humanities, who read the methodology seriously and judge whether it holds up.
- **Journalists and readers of politics**, who come for the subject (Spanish
  politics, elections, the Prado collection) rather than for the author.
- **Clients and collaborators** weighing whether to commission analysis work.

The practical consequence: a project page has to be readable by someone who will
never run a model, and still survive the scrutiny of someone who would.

## Product Purpose

A personal portfolio for Jimena Sánchez Curto that presents computational
analysis work as finished, readable pieces rather than as repositories or
notebooks. Success is a visitor understanding what a project asked, how it was
answered, and what it found, without having to take any of it on trust.

## Positioning

Data method pointed at the humanities. NLP, network analysis and computer vision
are applied to parliamentary debate, paintings, philosophers and elections,
not to churn, funnels or sales. The pairing is the claim: a neighbouring data
portfolio cannot truthfully copy it, because the subject matter is the
differentiator as much as the technique.

## Operating Context

- The site is static HTML, CSS and JavaScript served by GitHub Pages. There is
  no build step and no framework: opening `index.html` in a browser works.
- `data/projects.json` is the source of truth for the home gallery and for the
  Previous / Next order between project pages. `js/gallery.js` renders the cards,
  `js/header.js` injects the shared nav and the prev/next bar.
- Each project is one page at `projects/<slug>.html`. The body is authored
  freely; the header and prev/next bar are injected.
- A "topic" project additionally reads its own manifest at
  `data/topics/<slug>.json`, drawn by `js/topics/<layout>.js` and styled by
  `css/topics/<slug>.css`.
- Content is added and edited through the local admin console at
  `admin/edit.html`, served by `admin/servidor.py` on `127.0.0.1:8731`. Saving
  writes `data/projects.json`, topic manifests, cover images into `images/` and
  new pages into `projects/`. `UPKEEP.md` documents the whole loop.
- The page is bilingual at runtime: English is the markup, `js/i18n.js` holds
  the Spanish, and a switch in the hero toggles between them.

## Capabilities and Constraints

Confirmed and binding:

- **No build step.** Plain HTML, CSS and JavaScript on GitHub Pages. No
  framework, no bundler, no CI build may be introduced.
- **Full EN/ES parity.** Every piece of user-facing copy exists in both English
  and Spanish through `js/i18n.js`. A new string without its Spanish is a defect.
- **The admin workflow is preserved.** Projects are added and edited through
  `admin/edit.html` and `admin/servidor.py`, never by hand-editing JSON or HTML.
  Any change to the data shape has to keep the console working.
- **Credits are never dropped.** Borrowed artwork and illustrations always carry
  their credit and source link (`imgCredit`, `imgCreditUrl`).

Project vocabulary: a project is either an `article` (one self-contained piece)
or a `series` / topic (a gateway page with its own manifest, sections and
categories). Status is one of `idea`, `in-progress` or `completed`, and is shown
to the visitor.

## Brand Commitments

- The name is Jimena Sánchez Curto; the stated role is data analyst working at
  the intersection of data, politics and the humanities.
- The site is bilingual English and Spanish, by commitment and not convenience.
- Project status is stated honestly, including `idea` and `in-progress`. Work in
  flight is shown as work in flight.

## Evidence on Hand

Eight real projects, in varying states of completion:

| № | Status | Type | Project |
|---|---|---|---|
| 01 | in progress | series | Mapping the Rhetoric (Spanish Congress discourse as a network) |
| 02 | in progress | series | Reading Spanish Politics |
| 02 | in progress | article | Keeping up with the Surveys |
| 03 | completed | article | A Linguistic Analysis of Lady Macbeth |
| 04 | idea | series | A Computational Analysis of el Museo del Prado |
| 06 | completed | article | Simulations in Parallel: The case of a drug cartel |
| 07 | idea | series | Electoral Analysis |
| 08 | idea | series | Vectorizing Philosophers |

Also on hand: real survey data and build scripts (`build/surveys_29n.py`), a
committed world map at `data/maps/world-110m.svg` (Natural Earth 1, one
`<path data-iso>` per country), Spanish electoral data under `data/spain/`, and
licensed or credited cover imagery in `images/`.

Absences that future work must not paper over: there are no testimonials, no
clients, no press coverage and no usage metrics. Several projects are ideas
without findings yet, and their pages must not imply otherwise.

## Product Principles

1. **The subject earns the method, not the reverse.** A project exists because a
   question about politics, art or language is worth answering, not because a
   technique was looking for a target.
2. **Two readers at once.** Every methodology section is written so a
   non-technical reader follows the argument and a technical reader can check it.
3. **State of work is stated.** Ideas are labelled ideas. Nothing in flight is
   dressed as finished.
4. **Attribution is not optional.** Borrowed images, data and sources carry
   their credit wherever they appear.
5. **The site stays hand-maintainable.** Any addition has to survive a person
   with the admin console and no build tooling.

## Accessibility & Inclusion

No formal standard has been set for this project yet. What is already true and
must be preserved: language is marked per element (`lang`, `data-i18n-aria`),
images carry real `alt` text that is kept in step with the active language, and
the language switch is an ARIA group with `aria-pressed` state.
