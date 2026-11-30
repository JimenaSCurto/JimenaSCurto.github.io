#!/usr/bin/env python3
"""Snapshot who votes for each party into the portfolio.

Runs the Observatorio's chapter 1 of «España tras el 23J» («Quién vota a cada
partido», `backend/observatorio/cis/foto_actual.py`, agg1) on the CIS microdata
with its corrected weights, and keeps what *Who Votes for Each Party* (*Quién
vota a cada partido*) draws, with every label in English and Spanish:

    data/spain/who-votes.json

It reads the portfolio's own copy of the Observatorio (build/observatorio/,
made by build/copy_observatorio.py), never the Observatorio itself. As in
build/worries_29n.py, the three databases are copied again to a temporary
folder, the service is pointed there, and those copies are deleted.

    python3 build/who_votes_29n.py               # write the snapshot
    python3 build/who_votes_29n.py --dry-run     # print the summary only

What the figures are, in the Observatorio's words made English:

* Every figure is cumulative and reweighted: one edition of 4,000 interviews
  cannot carry these crossings; many editions together can. Three periods are
  read so change shows and noise is not mistaken for it.
* Weights: the main estimator (raked to 23-J recall, sex by age and education),
  each study rescaled to its effective size and its family's reliability.
* Year 1 is fixed (Oct 2023 – Oct 2024); Year 3 is the twelve months ending with
  the latest study; Year 2 is in between. Flagged studies stay out.
* A group's "vote" is its decided vote over seven options; "comp" is what share
  of a party's voters fall in that group; "sh" is the group's share of adults.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from worries_29n import OBSERVATORIO, _copias  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "data" / "spain" / "who-votes.json"
PORTADA = RAIZ / "images" / "02-who-votes-cover.svg"

#: As data/spain/surveys-29n.json carries them, so the plate matches the page.
COLOUR = {"podemos": "#7B2D8E", "sumar": "#D63384", "psoe": "#D62B2B", "pp": "#1C7CD6", "vox": "#63B22F",
          "salf": "#333333", "otros": "#8A929E", "abs": "#AEB5BF", "ind": "#D3D7DD"}
ORDER = ["podemos", "sumar", "psoe", "pp", "vox", "salf", "otros", "abs", "ind"]


def cover(data: dict) -> str:
    """The hub's plate: every adult as one bar, Year 1 above flowing into
    Year 3 below, as the page opens. Drawn, not borrowed."""
    W, H, L, R = 1600, 1000, 90, 1510
    y1, h1, y3, h3 = 110, 34, 330, 300
    def spans(P):
        tot = sum(data["size"][P][k]["sh"] for k in ORDER)
        acc, out = L, []
        for k in ORDER:
            w = data["size"][P][k]["sh"] / tot * (R - L)
            out.append((k, acc, w))
            acc += w
        return out
    a, b = spans("P1"), spans("P3")
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
             '<rect width="100%" height="100%" fill="#eef0f3"/>']
    for (k, x1, w1), (_, x3, w3) in zip(a, b):
        c = COLOUR[k] if k != "ind" else "#9aa3b0"
        parts.append(f'<path d="M{x1 + 1:.1f},{y1 + h1}L{x1 + w1 - 3:.1f},{y1 + h1}L{x3 + w3 - 5:.1f},{y3}L{x3 + 1:.1f},{y3}Z" fill="{c}" fill-opacity="0.16"/>')
    for k, x, w in a:
        parts.append(f'<rect x="{x:.1f}" y="{y1}" width="{max(0, w - 4):.1f}" height="{h1}" rx="4" fill="{COLOUR[k]}"/>')
    for k, x, w in b:
        parts.append(f'<rect x="{x:.1f}" y="{y3}" width="{max(0, w - 6):.1f}" height="{h3}" rx="10" fill="{COLOUR[k]}"/>')
    parts.append("</svg>")
    return "\n".join(parts)

#: Every label the page prints for a trait or a group, in both languages, so
#: the reading switches between English and Spanish without a word of either
#: living only in the script. (The prose rules that put them in sentences
#: are grammar, so they stay in js/who-votes.js.)
LABELS = {
    "traits": {
        "edad": ("Age", "Edad"),
        "sexo": ("Sex", "Sexo"),
        "estudios": ("Education", "Estudios"),
        "clase": ("Class, as they place themselves", "Clase, según cada cual se sitúa"),
        "ocupacion": ("Occupation", "Ocupación"),
        "religion": ("Religion", "Religión"),
        "ingresos": ("Household income", "Ingresos del hogar"),
        "tamuni": ("Size of town", "Tamaño del municipio"),
        "ideologia": ("Ideology, 1 to 10", "Ideología, de 1 a 10"),
        "nacimiento": ("Birthplace", "Lugar de nacimiento"),
        "sexedad": ("Sex and age", "Sexo y edad"),
        "ccaa": ("Region of Spain", "Comunidad autónoma"),
    },
    "groups": {
        "otros": ("Other parties", "Otros partidos"),
        "abs": ("Would not vote", "No votaría"),
        "ind": ("Undecided", "Indecisos"),
    },
    "cats": {
        "18-24": ("18–24", "18–24"), "25-34": ("25–34", "25–34"), "35-44": ("35–44", "35–44"),
        "45-54": ("45–54", "45–54"), "55-64": ("55–64", "55–64"), "65+": ("65 and over", "65 y más"),
        "hombre": ("Men", "Hombres"), "mujer": ("Women", "Mujeres"),
        "basico": ("Basic schooling", "Estudios básicos"), "bach": ("Upper secondary", "Bachillerato"),
        "fp": ("Vocational training", "Formación profesional"), "sup": ("University", "Universitarios"),
        "alta_media_alta": ("Upper or upper-middle", "Alta o media alta"), "media_media": ("Middle", "Media"),
        "media_baja": ("Lower-middle", "Media baja"), "trabajadora": ("Working class", "Trabajadora"),
        "baja": ("Low or poor", "Baja o pobre"),
        "alta_cualif": ("Managers and professionals", "Directivos y profesionales"),
        "tecnicos_admin": ("Technicians and clerks", "Técnicos y administrativos"),
        "servicios": ("Services and sales", "Servicios y comercio"),
        "manual": ("Manual and farm work", "Trabajo manual y agrario"),
        "parado": ("Unemployed", "Parados"), "estudiante": ("Students", "Estudiantes"),
        "domestico": ("Home duties", "Labores del hogar"), "jubilado": ("Retired", "Jubilados"),
        "cat_pract": ("Practising Catholic", "Católicos practicantes"),
        "cat_nopract": ("Non-practising Catholic", "Católicos no practicantes"),
        "otra": ("Another religion", "Otra religión"),
        "agn_indif": ("Agnostic or indifferent", "Agnósticos o indiferentes"), "ateo": ("Atheist", "Ateos"),
        "<1100": ("Under €1,100", "Menos de 1.100 €"), "1100-1800": ("€1,100–1,800", "1.100–1.800 €"),
        "1800-2700": ("€1,800–2,700", "1.800–2.700 €"), "2700-3900": ("€2,700–3,900", "2.700–3.900 €"),
        ">3900": ("Over €3,900", "Más de 3.900 €"),
        "<10k": ("Under 10,000", "Menos de 10.000"), "10-50k": ("10,000–50,000", "10.000–50.000"),
        "50-100k": ("50,000–100,000", "50.000–100.000"), "100-400k": ("100,000–400,000", "100.000–400.000"),
        ">400k": ("Over 400,000", "Más de 400.000"),
        "1-2": ("1–2, left", "1–2, izquierda"), "3-4": ("3–4", "3–4"), "5-6": ("5–6, centre", "5–6, centro"),
        "7-8": ("7–8", "7–8"), "9-10": ("9–10, right", "9–10, derecha"), "no_ubica": ("No placement", "No se ubica"),
        "es": ("Born in Spain", "Nacidos en España"), "origen": ("Born abroad, by descent", "Nacidos fuera, de origen"),
        "adquirida": ("Born abroad, naturalised", "Nacidos fuera, nacionalizados"),
        "H 18-34": ("Men 18–34", "Hombres 18–34"), "H 35-54": ("Men 35–54", "Hombres 35–54"),
        "H 55+": ("Men 55 and over", "Hombres de 55 y más"), "M 18-34": ("Women 18–34", "Mujeres 18–34"),
        "M 35-54": ("Women 35–54", "Mujeres 35–54"), "M 55+": ("Women 55 and over", "Mujeres de 55 y más"),
    },
}

#: The Observatorio writes why an edition is flagged in Spanish. Each known
#: alarm gets its English twin; an unknown one is kept in Spanish and said.
_ALARMAS = [
    (r"Charco de indecisos ([\d,]+) % \(el rojo empieza en ([\d,]+) %\)",
     "Undecided pool {0}% (red starts at {1}%)"),
    (r"Sesgo de composición del PSOE ([\d,]+) pt \(el rojo empieza en ([\d,]+) pt\)",
     "PSOE composition bias {0} pt (red starts at {1} pt)"),
    (r"Voto a «otro partido» ([\d,]+) % \(el rojo empieza en ([\d,]+) %\)",
     "Vote for «another party» {0}% (red starts at {1}%)"),
]


def _motivo(es: str) -> dict:
    for pat, en in _ALARMAS:
        m = re.fullmatch(pat, es.strip())
        if m:
            return {"en": en.format(*(g.replace(",", ".") for g in m.groups())), "es": es}
    print(f"  warning: no English for the flag reason «{es}»; kept in Spanish", file=sys.stderr)
    return {"en": es, "es": es}


def _labels() -> dict:
    return {part: {k: {"en": en, "es": es} for k, (en, es) in rows.items()} for part, rows in LABELS.items()}


#: The traits the page reads, in the order it reads them.
TRAITS = ["edad", "sexo", "estudios", "clase", "ocupacion", "religion", "ingresos", "tamuni",
          "nacimiento", "ideologia", "sexedad", "ccaa"]


def build(obs: Path) -> dict:
    import tempfile
    import shutil
    tmp = Path(tempfile.mkdtemp(prefix="who-votes-29n-"))
    try:
        os.environ.update(_copias(obs, tmp))
        sys.path.insert(0, str(obs / "backend"))
        sys.path.insert(0, str(obs / "herramientas"))
        from cis_contraste_provincial import _base
        from observatorio.cis import foto_actual as FA
        from observatorio.cis.servicio import ServicioCIS

        base = _base()
        svc = ServicioCIS(tmp / "cis.sqlite", solo_lectura=True)
        M = FA.marco(svc, base)
        if M is None:
            raise SystemExit("The Observatorio returned no CIS frame.")
        a1 = FA.agg1(M)
        meta = FA._meta(svc, M)

        periods = []
        for P in ("P1", "P2", "P3"):
            p = meta["periodos"].get(P)
            if not p:
                continue
            n = sum(v["n"] for v in a1["size"][P].values())
            periods.append({"key": P, "from": p["desde"], "to": p["hasta"], "editions": p["ediciones"],
                            "families": p["familias"], "interviews": n})

        profiles = {}
        for P in ("P1", "P2", "P3"):
            profiles[P] = {}
            for v in TRAITS:
                x = a1["profiles"][P].get(v)
                if not x:
                    continue
                cats = {}
                for cc, c in (x.get("cats") or {}).items():
                    cats[cc] = {"n": c["n"], "sh": c["sh"], "vote": c["vote"], "comp": c.get("comp"),
                                "ind": c.get("ind"), "abs": c.get("abs")}
                # Comunidad autónoma is read only for its V: the page has no map.
                profiles[P][v] = {"V": x.get("V"), "cats": cats if v != "ccaa" else {}}

        return {
            "meta": {
                "built": dt.date.today().isoformat(),
                "source": "CIS microdata, reweighted by the Observatorio (main estimator)",
                "estimator": meta["estimador"],
                "familyWeights": meta["ponderacion"],
                "latest": meta["ultima"],
                "studies": a1["nStudies"],
                "interviews": a1["nRows"],
                "periods": periods,
                "flagged": [dict(f, reason=_motivo(f.get("motivo", ""))) for f in meta["rojas"]],
                "rules": {"year1": meta["reglas"]["p1"], "monthsYear3": meta["reglas"]["meses_p3"],
                          "designEffect": meta["reglas"]["efecto_diseno"]},
            },
            "labels": _labels(),
            "size": a1["size"],
            "profiles": profiles,
            "ideo": a1["ideo"],
            "ref23": a1.get("ref23"),
        }
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--observatorio", type=Path, default=OBSERVATORIO)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    out = build(a.observatorio)
    m = out["meta"]
    print(f"studies {m['studies']}, interviews {m['interviews']:,}")
    for p in m["periods"]:
        print(f"  {p['key']} {p['from']} – {p['to']}: {p['editions']} studies, {p['interviews']:,} interviews")
    for k, v in out["size"]["P3"].items():
        print(f"  {k:<8} {out['size']['P1'][k]['sh']:>5} → {v['sh']:>5} % of adults")
    print("  V, Year 3:", {k: out["profiles"]["P3"][k]["V"] for k in out["profiles"]["P3"]})
    if a.dry_run:
        return
    SALIDA.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    PORTADA.write_text(cover(out), encoding="utf-8")
    for p in (SALIDA, PORTADA):
        print(f"wrote {p.relative_to(RAIZ)} ({p.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
