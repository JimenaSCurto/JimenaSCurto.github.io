---
version: 1
slug: "projects-02-spanish-politics-html"
primary_target: "projects/02-spanish-politics.html"
related_targets: ["projects/02-keeping-up-with-the-surveys.html"]
---

Scope: the two pages of *Reading Spanish Politics* (`projects/02-spanish-politics.html`
and `projects/02-keeping-up-with-the-surveys.html`). They carry their own branding and
do not inherit the site's Night Edition world. Hub mode: Experience. Dashboard mode: Operate.

Audience: recruiters skimming for proof, and readers of Spanish politics who came for the
subject. Both need the work itself in the first viewport, not a description of it.

Constraints: the dashboard's existing layout is fixed (masthead, timeline, chart beside
rail, table, side panel) and is restyled only. Both covers are borrowed and their credits
are non-negotiable. No build step; static files on a shared web space.

## Direction contract

THESIS: this project is an instrument, not an essay. The hub refuses the portfolio-project
page (scope paragraphs, a method sidebar, prose standing in front of the work) and spends
its whole first viewport on the name and the one door. The dashboard refuses the parchment
broadsheet and becomes a working analytics surface.

OWN-WORLD: one face, two lights. Archivo throughout, self-hosted, variable. Radius 12px on
both sides, 8px on the parts inside a card. HUB: ground #0B0B0C, title in Archivo 800 at
-0.045em measured and scaled to fill the column, labels 11px uppercase at +0.17em, covers
as plates, hairlines at rgba(255,255,255,.12) for structure and .22 under a link.
DASHBOARD: ground #EEF0F3, cards #FFFFFF with a 1px #E3E6EB border and
0 1px 2px rgba(16,24,40,.06), labels 11px uppercase grey over figures in Archivo 700
tabular. THE ONLY HUE ON EITHER PAGE IS BORROWED: the parties' own colours and the two
cover images. No status green, no deficit red, no accent of our own. A party's colour is
darkened per-use for small text until it clears 4.5:1, because the brand colour and the
legible colour are not the same colour.

STORY: the visitor reads the name, understands this is a standing body of work on Spanish
politics, and goes straight into the one reading that exists. Inside it they scrub a
timeline and watch the campaign replay.

FIRST VIEWPORT: hub, title fitted edge to edge across the column at the top third,
subtitle on a single line beneath a full-width rule, then the reading as one full-bleed
plate: the cover fills it, the name, its line and its facts sit over the plate's lower
left under a scrim, the opening control is a drawn arrow in a circle at the top-right
shoulder, and the picture credit is set under the plate. Dashboard unchanged in layout;
first viewport is masthead, timeline, chart and the column of party cards.

FORM: seed: none (pinned). Pinned by the user: "use someting like this:
https://onepagelove.com/paul-michel" for the hub, and for the dashboard "you may take ideas
from" a Figma analytics dashboard, "only taken to account the aesthetics I do like how the
dashboard layout looks like now do not change that".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
