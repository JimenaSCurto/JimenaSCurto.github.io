---
version: 1
slug: "projects-02-who-votes-html"
primary_target: "projects/02-who-votes.html"
related_targets: []
---

Scope: *Quién vota a cada partido*, the fourth reading of *Reading Spanish Politics*
(`projects/02-who-votes.html`). It rebuilds all of chapter 1 of the Observatorio console page
«España tras el 23J» (1.1 to 1.7) with the corrected CIS data. Mode: Read.

Audience: recruiters skimming for proof, politics readers who came for the subject, peers
who will check the method. Each section must give its finding in one line before its chart.

Constraints: World 2 in the dashboard's light, like the other two readings; static snapshot
from `build/who_votes_29n.py`; no build step; no emojis; findings are rules over the data.

## Direction contract

THESIS: a census of electorates you can follow one at a time. Pick a party and every figure
on the page turns to it, in its own colour, while the others stay ink. Each section is a
finding set beside its chart, with two or three facts under it, not a chart with keys under
it. It refuses the console's tabbed chapter of dumbbells, matrices and rule-written keys.

OWN-WORLD: the dashboard's light. Ground #EEF0F3, white cards at 12px with the lift, Archivo
only, 11px uppercase muted labels over 700 figures. Hue is borrowed: the parties' colours, at
full strength only for the followed party; every other party is ink at a quarter of its
strength, named in Ink Two. Facts carry their numbers in bold Ink; direction in Ink and sign.

STORY: the reader sees how large each electorate is next to the undecided, then follows a
party through its portrait against the population, age, sex, the social map, what separates
the vote, and ideology, and leaves knowing who that party's voters are and how that changed.

FIRST VIEWPORT: nav; the title "Quién vota a cada partido" in Archivo 800 with "Who votes
for each party" in 300 beneath and a one-line lede; then the whole adult population as one
bar across the page, a Year 1 ghost above it, every electorate labelled, the undecided
included; then the follow row (party chips) docking under the top edge. Signature
interaction: choosing a party recolours every figure at once and rewrites each section's
finding and facts for that party.

FORM: seed: none (not rolled). The request arrived queued behind another build, with the
instruction to start only once that one was finished, so no decision round was held and the
user saw no structures. The form is the builder's: it extends the project's established long
read (Citizen's Worries: a follow row, findings set as rules over the data) with a rail beside
each card. The words that bound it: "Break down everything in the first section ... make it
smooth, connected, clear and deep and bold and with concise clean insights." In bars, a party
not followed is a pale tint of its own colour, at a quarter of its strength; in lines, ink.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
