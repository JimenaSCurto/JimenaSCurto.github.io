---
version: 1
slug: "projects-02-born-abroad-html"
primary_target: "projects/02-born-abroad.html"
related_targets: []
---

Scope: *Españoles nacidos fuera*, the third reading of *Reading Spanish Politics*
(`projects/02-born-abroad.html`). It reinvents chapter 3 of the Observatorio console page
«España tras el 23J» (3.1, 3.2, 3.4) with the corrected CIS data, country by country.
Mode: Experience inside an instrument: one screen, no page scroll where there is room.

Audience: recruiters skimming for proof, politics readers who came for the subject, peers
who will check the method. The first viewport must already be the instrument.

Constraints: light theme, the dashboard's light (pinned by the user). Static snapshot from
`build/born_abroad_29n.py`; no build step; no third-party globe library (the globe is drawn
on a canvas from the portfolio's own world map). Only the countries with enough data: 80
interviews (the Observatorio's listing) and 40 decided voters in each half of the window.

## Direction contract

THESIS: an atlas that answers back. The globe is the index: every country on the page is
tied to Madrid by an arc and wears the colour of the party its Spaniards lead with now;
touching one turns the world to it and rewrites the right half of the screen. It refuses
the console's long tabbed chapter of stacked bars and country cards read top to bottom.

OWN-WORLD: World 2's dashboard light. Ground #EEF0F3, white cards at 12px with a 1px
#E3E6EB edge and the lift shadow, Archivo only, 11px uppercase muted labels over 700
figures. The globe floats on the ground, not in a card: a white sphere, land as dots in
faint ink, the 18 countries in stronger ink, Spain ringed in Ink. Hue is borrowed: party
colours only for votes and for each country's marker (its leading party now); focus is Ink.

STORY: the visitor turns the globe, sees where Spaniards abroad lean, picks a country and
reads in one glance how its vote moved from 23-J to now, how it sits against its region,
its continent, all born abroad and the Spain-born, and who those voters are.

FIRST VIEWPORT: left 44%, the title "Españoles nacidos fuera" in Archivo 800 with a one-line
English subtitle and a two-line disclaimer, then the globe at full column height with a
legend row under it; right 56%, the overview (born abroad against Spain-born, then the 18
countries as clickable stacked rows grouped by continent). On selection the right half
becomes the country: header with facts, "From 23-J to now" slope, "Against its region and
continent" bars, "Inside" profiles and where they live. Signature interaction: click a
country (globe or row) and the globe turns to frame it and Madrid while the arc to Madrid
draws in Ink and the panel's bars and lines tween to the new values.

FORM: seed: none (pinned). "Onto the left of the page, make a earth globe that is
interactive and recoginises the countries we will include"; "When the user clicks on a
valid country, the rest of the page will show deep, integrated and lcear visuals"; "It is
not meant scroll up or down"; "I WANT IT LIGHT THEMED".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
