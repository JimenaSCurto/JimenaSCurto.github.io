---
version: 1
slug: "projects-02-citizens-worries-html"
primary_target: "projects/02-citizens-worries.html"
related_targets: []
---

Scope: *Citizen's Worries, from 23-J to 29-N*, the second reading of *Reading Spanish Politics*
(`projects/02-citizens-worries.html`). It reinvents chapter 4 of the Observatorio console page
«España tras el 23J» (4.1, 4.3, 4.4, 4.5) with the corrected CIS barometers. Mode: Read.

Audience: recruiters skimming for proof, politics readers who came for the subject, peers who
will check the method. Each needs the finding before the method.

Constraints: the dashboard's light, pinned by the user. Data is a static snapshot written by
`build/worries_29n.py`. No build step. The cover is a public-domain drawing whose credit is
non-negotiable. No emojis, no kicker labels above headings.

## Direction contract

THESIS: a reading made of four figures that each answer one question, joined by one shared
focus: the worry you follow is lit in every figure at once. It refuses the console's tabbed
report, where charts sit side by side with rule-written keys under them.

OWN-WORLD: the dashboard's light. Ground #EEF0F3, white cards at 12px with a 1px #E3E6EB edge
and the lift shadow, Archivo only, 11px uppercase muted labels, 700 tabular figures. Worries
are ink: the followed one in Ink #15181d at 2.6px, every other at 22% ink. Party colours
appear only where the question is whose (the split index, the scatter's endpoints), with
darkened ink for party text. Headlines are findings, set in 800 at display size.

STORY: the reader sees what Spain worries about and how it moved over three years, whether
each worry belongs to everyone or to one electorate and which, and who carries it by age and
by birthplace; they can pick any worry and follow it down the page.

FIRST VIEWPORT: nav; left column, the title "Citizen's / Worries" in Archivo 800 near 120px
with "from 23-J to 29-N" in 300 beneath, a two-line lede, and the evidence strip (23 Jul 2023
to 29 Nov 2026, one tick per study, three years marked); right column, the David drawing as a
12px plate with its credit under it. Signature interaction: the follow row docks under the nav
once scrolled, and hovering any worry anywhere previews it in every figure.

FORM: seed: none (pinned). "first i want to see the 2 graphs in 4.1 just with the aestehtic
reinvention / Then, I want to see 4.3 ... Then comes 4.4 ... and then 4.5"; light pinned:
"Pale, like the dashboard"; 4.3 pinned: "Split the index".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
