#!/usr/bin/env python3
"""Snapshot what Spaniards say worries them, from 23-J to 29-N, into the portfolio.

Runs the Observatorio's own «España tras el 23J» aggregation
(`backend/observatorio/cis/foto_actual.py`) on the CIS microdata, with its
corrected weights, from the portfolio's own copy of the Observatorio
(build/observatorio/, see build/copy_observatorio.py), and keeps only what
*Citizen's Worries* draws, in English with its Spanish in `es` blocks:

    data/spain/worries-23j-29n.json

READ ONLY. The Observatorio's data service checks its schema when it opens
a database, which is a write. So this script copies the three databases it
needs into a temporary folder, points the service there, and deletes the
copies on the way out. Nothing inside the copy is touched either (not even a
__pycache__: bytecode writing is switched off before the import).

    python3 build/worries_29n.py                 # write the snapshot
    python3 build/worries_29n.py --dry-run       # print the summary only
    python3 build/worries_29n.py --observatorio <path>

What the figures are:

* The question is the CIS's open one: «¿Cuál es, a su juicio, el principal
  problema que existe actualmente en España? ¿Y el segundo? ¿Y el tercero?»
  A worry counts if it appears in any of the three answers, and only among
  people whose edition offered it in its catalogue.
* Weights are the Observatorio's main estimator (`intencion_raking`): each
  edition raked to the 23-J vote recall, sex × age and education, then
  rescaled per study to its effective size so a large monographic study does
  not outvote seven barometers. An edition series uses the same rake
  unrescaled.
* Year 1 is fixed (field months Oct 2023 – Oct 2024). Year 3 is the twelve
  calendar months that end with the latest edition. Year 2 is in between.
* A study that takes only one answer instead of three is left out (one so
  far: 3481, September 2024), since its shares cannot be compared.
* An edition the Observatorio flags (red) is drawn in the series and kept
  out of every period figure.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "data" / "spain" / "worries-23j-29n.json"

#: The portfolio's own copy of the Observatorio (method code and data), made by
#: build/copy_observatorio.py. The builds never read the Observatorio itself, so
#: either can change without the other; --observatorio points elsewhere.
OBSERVATORIO = RAIZ / "build" / "observatorio"

#: The worries the page follows: the twelve the Observatorio details, which
#: are the twelve most named in Year 3. One list, so every chart on the page
#: carries the same worries and a reader can follow one through all of them.
N_WORRIES = 12

#: CIS codes to the page's English. `short` is what a chart can hold.
EN = {
    "7": ("Housing", "Housing"),
    "8": ("The economy", "The economy"),
    "18": ("Immigration", "Immigration"),
    "24": ("The Government and particular politicians", "The Government"),
    "9": ("Job quality", "Job quality"),
    "51": ("Politics in general", "Politics in general"),
    "11": ("Corruption and fraud", "Corruption"),
    "6": ("Healthcare", "Healthcare"),
    "1": ("Unemployment", "Unemployment"),
    "13": ("Politicians' conduct", "Politicians' conduct"),
    "20": ("Young people's prospects", "Young people"),
    "52": ("Extremism", "Extremism"),
    "22": ("Education", "Education"),
    "3": ("Crime and insecurity", "Crime"),
}

#: The same worries in the page's Spanish: the CIS's own wording, tidied
#: (no «los/as», no catalogue clauses). `short` is what a chart can hold.
ES = {
    "7": ("La vivienda", "Vivienda"),
    "8": ("Los problemas económicos", "Economía"),
    "18": ("La inmigración", "Inmigración"),
    "24": ("El Gobierno y partidos o políticos concretos", "Gobierno"),
    "9": ("La calidad del empleo", "Calidad del empleo"),
    "51": ("Los problemas políticos en general", "Política en general"),
    "11": ("La corrupción y el fraude", "Corrupción"),
    "6": ("La sanidad", "Sanidad"),
    "1": ("El paro", "Paro"),
    "13": ("El mal comportamiento de los políticos", "Conducta política"),
    "20": ("La falta de oportunidades para los jóvenes", "Juventud"),
    "52": ("Los extremismos", "Extremismos"),
    "22": ("La educación", "Educación"),
    "3": ("La inseguridad ciudadana", "Inseguridad"),
}

#: The Observatorio writes its red-flag reasons in Spanish. Each known
#: pattern gets an English twin; an unknown one keeps its Spanish in both,
#: rather than guess.
_MOTIVOS = [
    (r"Charco de indecisos ([\d,]+) % \(el rojo empieza en ([\d,]+) %\)",
     "Undecided pool {0}% (red starts at {1}%)"),
    (r"Sesgo de composición del (\w+) ([\d,]+) pt \(el rojo empieza en ([\d,]+) pt\)",
     "{0} composition bias {1} pt (red starts at {2} pt)"),
    (r"Voto a «otro partido» ([\d,]+) % \(el rojo empieza en ([\d,]+) %\)",
     "Vote for \u201canother party\u201d {0}% (red starts at {1}%)"),
]


def _motivo_en(es: str) -> str:
    import re
    for pat, en in _MOTIVOS:
        m = re.fullmatch(pat, es.strip())
        if m:
            return en.format(*[g.replace(",", ".") if any(c.isdigit() for c in g) else g for g in m.groups()])
    return es

#: The electorates (vote intention today), in the order the page stacks them.
GROUPS = ["podemos", "sumar", "psoe", "pp", "vox", "salf", "otros", "abs", "ind"]
PERIODS = ("P1", "P2", "P3")


def _copias(obs: Path, tmp: Path) -> dict[str, str]:
    """Copy the databases the service opens, and return the environment that
    points it at the copies."""
    app = obs / "backend" / "datos_app"
    for f in ("observatorio.sqlite", "observatorio_datos.sqlite", "cis.sqlite"):
        shutil.copy2(app / f, tmp / f)
    (tmp / "copias").mkdir()
    (tmp / "exportaciones").mkdir()
    return {
        "OBSERVATORIO_BASE_DATOS": str(tmp / "observatorio.sqlite"),
        "OBSERVATORIO_DATOS_MIGRADOS": str(tmp / "observatorio_datos.sqlite"),
        "OBSERVATORIO_CIS": str(tmp / "cis.sqlite"),
        "OBSERVATORIO_COPIAS": str(tmp / "copias"),
        "OBSERVATORIO_EXPORTACIONES": str(tmp / "exportaciones"),
    }


def _r(x, d=1):
    return None if x is None or x != x else round(float(x), d)


def build(obs: Path) -> dict:
    tmp = Path(tempfile.mkdtemp(prefix="worries-29n-"))
    try:
        os.environ.update(_copias(obs, tmp))
        sys.path.insert(0, str(obs / "backend"))
        sys.path.insert(0, str(obs / "herramientas"))
        import numpy as np
        from cis_contraste_provincial import _base
        from observatorio.cis import foto_actual as FA
        from observatorio.cis.servicio import ServicioCIS

        # The edition series carries as many worries as the page follows.
        FA.SERIE_PROBLEMAS = max(FA.SERIE_PROBLEMAS, N_WORRIES)
        FA.DETALLE_PROBLEMAS = max(FA.DETALLE_PROBLEMAS, N_WORRIES)

        base = _base()
        svc = ServicioCIS(tmp / "cis.sqlite", solo_lectura=True)
        M = FA.marco(svc, base)
        if M is None:
            raise SystemExit("The Observatorio returned no CIS frame.")
        # A study that takes one answer instead of three cannot be compared with
        # the rest (3481, the Latinobarómetro of September 2024): every worry
        # would seem to halve that month. It is left out of everything here.
        t0 = M["t"]
        single = []
        for i, e in enumerate(M["meta"]):
            if e["problemas"] and not np.any(np.not_equal(t0["problema2"][t0["ed"] == i], None)):
                e["problemas"] = False
                single.append(e["estudio"])
        print(f"left out, one answer instead of three: {', '.join(map(str, single)) or 'none'}")
        mk = FA._mascaras(M)
        a3 = FA.agg3(M, mk)
        meta = FA._meta(svc, M)
        t = M["t"]
        con = np.array([e["problemas"] for e in M["meta"]])[t["ed"]]

        probs = a3["probs"]
        top = probs["top"][:N_WORRIES]
        keys = [x["k"] for x in top]

        periods = []
        for P in PERIODS:
            eds = [e for e in M["meta"] if e["P"] == P and e["problemas"] and not e["red"]]
            m = mk[P] & con
            periods.append({
                "key": P,
                "from": min(e["mes"] for e in eds),
                "to": max(e["mes"] for e in eds),
                "editions": len(eds),
                "interviews": int(m.sum()),
            })

        nace = t["nace"]
        born_n = {
            "spain": int((mk["ALL"] & con & (nace == 0)).sum()),
            "abroad": int((mk["ALL"] & con & (nace == 1)).sum()),
        }

        worries = []
        for x in top:
            k = x["k"]
            d = probs["detail"][k]
            conc = {}
            for P in PERIODS:
                if P not in d:
                    continue
                z = d[P]
                conc[P] = {
                    "D": z["D"],
                    "rate": {g: z["rate"].get(g) for g in GROUPS},
                    "comp": {g: z["comp"].get(g) for g in GROUPS},
                    "base": {g: z["base"].get(g) for g in GROUPS},
                }
            name, short = EN.get(k, (x["label"], x["label"]))
            es_name, es_short = ES.get(k, (x["label"], x["label"]))
            worries.append({
                "k": k,
                "name": name,
                "short": short,
                "es": {"name": es_name, "short": es_short},
                "cis": x["label"],
                "share": {P: x[P] for P in PERIODS},
                "concentration": conc,
                "age": d.get("ageRate"),
                "born": {"spain": probs["born"]["1"].get(k), "abroad": probs["born"]["2"].get(k)},
            })

        series = []
        for s in probs["series"]:
            series.append({
                "study": s["e"],
                "date": s["mes"],
                "family": s["fam"],
                "flagged": bool(s["red"]),
                "v": {k: s.get(k) for k in keys if s.get(k) is not None},
            })

        flagged = [{"study": e["estudio"], "month": e["mes"], "reason": _motivo_en(e["motivo"]),
                    "es": {"reason": e["motivo"]}}
                   for e in meta["rojas"]
                   if any(s["study"] == e["estudio"] for s in series)]

        return {
            "meta": {
                "built": dt.date.today().isoformat(),
                "source": "CIS microdata (barometers and monographic studies that ask the problems question)",
                "es": {"source": "Microdatos del CIS (barómetros y estudios monográficos que hacen la pregunta de problemas)"},
                "estimator": meta["estimador"],
                "familyWeights": meta["ponderacion"],
                "latest": meta["ultima"],
                "studies": probs["studies"]["n"],
                "families": probs["studies"]["fams"],
                "periods": periods,
                "bornInterviews": born_n,
                "flagged": flagged,
                "anchors": {"election2023": "2023-07-23", "election2026": "2026-11-29"},
                "rules": {"year1": meta["reglas"]["p1"], "monthsYear3": meta["reglas"]["meses_p3"]},
            },
            "groups": GROUPS,
            "worries": worries,
            "series": series,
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
    print(f"studies with the problems question: {m['studies']} ({', '.join(m['families'])})")
    for p in m["periods"]:
        print(f"  {p['key']}  {p['from']} – {p['to']}  {p['editions']:>2} editions  {p['interviews']:>7,} interviews")
    print(f"  latest edition: {m['latest']['estudio']} ({m['latest']['inicio']})")
    print(f"  flagged, drawn but not counted: {', '.join(str(f['study']) for f in m['flagged']) or 'none'}")
    for w in out["worries"]:
        s = w["share"]
        c = w["concentration"]
        print(f"  {w['short']:<22} {s['P1']:>5} → {s['P3']:>5} %   D {c['P1']['D']:>5} → {c['P3']['D']:>5}")
    if a.dry_run:
        return
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"wrote {SALIDA.relative_to(RAIZ)} ({SALIDA.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
