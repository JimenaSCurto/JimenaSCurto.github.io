#!/usr/bin/env python3
"""Snapshot the 29-N polling into the portfolio.

Reads the portfolio's own copy of the Observatorio's base (build/observatorio/,
made by build/copy_observatorio.py: the frozen ingest layer with its asientos
applied on top, which is the only honest count) and writes one
self-contained file:

    data/spain/surveys-29n.json

READ ONLY. This script never writes anything inside the Observatorio.
The portfolio is a static site on a shared web space, so the page that
reads this file cannot query a database: the snapshot is the contract.

    python3 build/surveys_29n.py                 # write the snapshot
    python3 build/surveys_29n.py --dry-run       # print the summary only
    python3 build/surveys_29n.py --observatorio <path>

The window is the one the page is about: from the day the election was
announced (4 October 2026) to the last day a poll may legally be
published (23 November 2026, since LOREG art. 69.7 bans publication in
the five days before the vote). Weeks run from the announcement, so the
first group starts on the day the campaign became real and the last one
is whatever is left before the ban.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import statistics as st
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "data" / "spain" / "surveys-29n.json"

#: The portfolio's own copy of the Observatorio (method code and data), made by
#: build/copy_observatorio.py. The builds never read the Observatorio itself, so
#: either can change without the other; --observatorio points elsewhere.
OBSERVATORIO = RAIZ / "build" / "observatorio"

ELECCION = "generales:2026-11-29"
REFERENCIA = "generales:2023-07-23"

#: The day the Prime Minister ANNOUNCED the election, which is where the
#: campaign starts for a reader. It is not the same day as the decree: he
#: announced it on Sunday 4 October (El Mundo, "Sánchez llama a las urnas",
#: elmundo.es/espana/encuestas/2026/10/04/), and the extraordinary Council
#: of Ministers signed Real Decreto 806/2026 the next day. Spain does this
#: routinely: in 2019 the announcement led the decree by seventeen days.
ANUNCIO = dt.date(2026, 10, 4)
DECRETO = dt.date(2026, 10, 5)
CONVOCATORIA = ANUNCIO
ULTIMO_PUBLICABLE = dt.date(2026, 11, 23)
ELECCION_FECHA = dt.date(2026, 11, 29)

#: The six tracks the chart draws: the five statewide forces plus
#: Podemos. Everything else measured in the window still travels in the
#: file and shows up in the "all parties" panel.
PISTAS = ["pp", "psoe", "vox", "fa", "salf", "podemos"]

#: Why a track has no 2023 figure to be compared against. A dash on
#: its own says nothing; the page prints these instead.
SIN_REFERENCIA = {
    "salf": "Did not stand in 2023 (it first ran at the 2024 European election).",
    "podemos": "Stood inside Sumar in 2023, so it has no result of its own to compare with.",
    "compromis": "Stood inside Sumar in 2023.",
    "adelante": "Did not stand in the 2023 general election.",
    "upc": "Did not stand in 2023 under this name.",
}

#: The same, in Spanish. The page switches language; the snapshot carries both.
SIN_REFERENCIA_ES = {
    "salf": "No se presentó en 2023 (concurrió por primera vez en las europeas de 2024).",
    "podemos": "En 2023 se presentó dentro de Sumar, así que no tiene resultado propio con el que compararse.",
    "compromis": "En 2023 se presentó dentro de Sumar.",
    "adelante": "No se presentó a las generales de 2023.",
    "upc": "No se presentó en 2023 con este nombre.",
}

#: Where a track's 2023 figure is really its predecessor's.
NOTA_REFERENCIA = {
    "fa": "Sumar's 2023 result. Frente Amplio is the coalition that took its place.",
}
NOTA_REFERENCIA_ES = {
    "fa": "El resultado de Sumar en 2023. Frente Amplio es la coalición que ocupó su lugar.",
}

#: Spanish month names for the week labels (the page's Spanish, not the
#: machine's locale, so the snapshot is the same on every computer).
MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"]
MES_LARGO = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
             "septiembre", "octubre", "noviembre", "diciembre"]

#: Frente Amplio stands in the series where Sumar stood. The houses
#: that break Compromís and UPC out of the FA total are put back on a
#: comparable footing by adding them in (which is what the coalition's
#: own total means). Ara Més and CHA are already folded in upstream.
SUCESION = {"fa": "sumar"}
FA_PARTES = ["compromis", "upc"]


def cargar_base(observatorio: Path):
    """The live base: the ingest layer with its asientos applied."""
    sys.path.insert(0, str(observatorio / "backend"))
    from observatorio.ajustes import Ajustes
    from observatorio.almacen.servicio import Rutas, Servicio

    a = Ajustes()
    return a, Servicio(
        Rutas(a.principal, a.secundario, a.base_datos,
              a.copias, a.exportaciones, a.datos_migrados)
    ).base


def catalogo_partidos(observatorio: Path, ajustes) -> dict:
    """Party names and colours: the config file, then the live registry
    on top of it (the registry wins, which is the console's own rule)."""
    salida: dict[str, dict] = {}

    base = observatorio / "backend" / "observatorio" / "config" / "partidos.json"
    if base.exists():
        d = json.loads(base.read_text("utf-8"))
        for p in d.get("partidos", []):
            if isinstance(p, dict) and p.get("id"):
                salida[p["id"]] = {"name": p.get("nombre"), "color": p.get("color")}

    registro = Path(ajustes.partidos)
    if registro.exists():
        d = json.loads(registro.read_text("utf-8"))
        filas = d.get("partidos", d) if isinstance(d, dict) else d
        pares = filas.items() if isinstance(filas, dict) else [
            (x.get("id"), x) for x in filas if isinstance(x, dict)
        ]
        for k, v in pares:
            if not k:
                continue
            fila = salida.setdefault(k, {"name": None, "color": None})
            if v.get("nombre"):
                fila["name"] = v["nombre"]
            if v.get("color"):
                fila["color"] = v["color"]

    return salida


#: Short forms for the rail and the table. Anything not named here uses
#: the catalogue's own name, which is always present.
CORTOS = {
    "pp": "PP", "psoe": "PSOE", "vox": "VOX", "fa": "Frente Amplio",
    "sumar": "Sumar", "podemos": "Podemos", "salf": "SALF", "erc": "ERC",
    "junts": "Junts", "bildu": "EH Bildu", "pnv": "PNV", "bng": "BNG",
    "cc": "CC", "compromis": "Compromís", "upc": "UPC", "upn": "UPN",
    "cup": "CUP", "pacma": "PACMA", "iu": "IU", "cha": "CHA",
    "adelante": "Adelante Andalucía",
}

#: Where the catalogue has no colour, the page still needs one.
RESERVA = "#8a7a6a"


def semanas() -> list[dict]:
    """Weeks of seven days from the announcement. The last one is short:
    it holds whatever is left before publication stops, which is the day
    the page is really about."""
    filas, i, inicio = [], 0, CONVOCATORIA
    while inicio <= ULTIMO_PUBLICABLE:
        i += 1
        fin = min(inicio + dt.timedelta(days=6), ULTIMO_PUBLICABLE)
        filas.append({
            "i": i,
            "key": f"w{i}",
            "from": inicio.isoformat(),
            "to": fin.isoformat(),
            "label": f"Week {i}",
            "short": rango_corto(inicio, fin),
            "days": (fin - inicio).days + 1,
            # The group that runs into the blackout, so the rail can mark
            # where the law stops the series rather than where data ran out.
            "final": fin == ULTIMO_PUBLICABLE,
            "es": {
                "label": f"Semana {i}",
                "short": rango_corto_es(inicio, fin),
                # The table's heading reads the week as a span of days.
                "span": tramo_es(inicio, fin),
            },
        })
        inicio = fin + dt.timedelta(days=1)
    return filas


def rango_corto(a: dt.date, b: dt.date) -> str:
    if a.month == b.month:
        return f"{a.day}–{b.day} {b.strftime('%b')}"
    return f"{a.day} {a.strftime('%b')} – {b.day} {b.strftime('%b')}"


def rango_corto_es(a: dt.date, b: dt.date) -> str:
    if a.month == b.month:
        return f"{a.day}–{b.day} {MES_CORTO[b.month - 1]}"
    return f"{a.day} {MES_CORTO[a.month - 1]} – {b.day} {MES_CORTO[b.month - 1]}"


def tramo_es(a: dt.date, b: dt.date) -> str:
    if a == b:
        return f"el {a.day} de {MES_LARGO[a.month - 1]}"
    if a.month == b.month:
        return f"del {a.day} al {b.day} de {MES_LARGO[b.month - 1]}"
    return f"del {a.day} de {MES_LARGO[a.month - 1]} al {b.day} de {MES_LARGO[b.month - 1]}"


def semana_de(fecha: dt.date, filas: list[dict]) -> int | None:
    for s in filas:
        if dt.date.fromisoformat(s["from"]) <= fecha <= dt.date.fromisoformat(s["to"]):
            return s["i"]
    return None


def construir(observatorio: Path) -> dict:
    ajustes, base = cargar_base(observatorio)
    catalogo = catalogo_partidos(observatorio, ajustes)
    filas = semanas()

    # A poll belongs to the week it was PUBLISHED in: the ban is about
    # publication, and "the polls out this week" is what a reader means.
    encuestas = {}
    for e in base.encuestas:
        if e.eleccion_id != ELECCION:
            continue
        fecha = e.fecha_publicacion or e.campo_fin
        if not fecha or not (CONVOCATORIA <= fecha <= ULTIMO_PUBLICABLE):
            continue
        encuestas[e.id] = (e, fecha)

    por_encuesta: dict[str, dict[str, float]] = {}
    for x in base.estimaciones:
        if x.encuesta_id in encuestas and x.porcentaje is not None:
            por_encuesta.setdefault(x.encuesta_id, {})[x.partido_id] = round(x.porcentaje, 2)

    sondeos = []
    for eid, (e, fecha) in sorted(encuestas.items(), key=lambda kv: kv[1][1]):
        est = dict(por_encuesta.get(eid, {}))
        if not est:
            continue
        partes = {k: est[k] for k in FA_PARTES if k in est}
        if "fa" in est:
            est["fa"] = round(est["fa"] + sum(partes.values()), 2)
        sondeos.append({
            "id": eid,
            "house": e.institucion,
            "medium": e.medio or None,
            "n": int(e.muestra) if e.muestra else None,
            "tracking": bool(e.es_tracking),
            "pub": fecha.isoformat(),
            "field": [
                e.campo_inicio.isoformat() if e.campo_inicio else None,
                e.campo_fin.isoformat() if e.campo_fin else None,
            ],
            "week": semana_de(fecha, filas),
            "est": est,
            # Kept so the table can say what a house actually printed.
            "faParts": partes or None,
        })

    medidos = sorted({p for s in sondeos for p in s["est"]})
    partidos = {}
    for pid in medidos:
        fila = catalogo.get(pid, {})
        partidos[pid] = {
            "name": fila.get("name") or CORTOS.get(pid) or pid.upper(),
            "short": CORTOS.get(pid) or fila.get("name") or pid.upper(),
            "color": fila.get("color") or RESERVA,
        }
    # The successor's track wears a colour close to the party it follows.
    if "fa" in partidos:
        partidos["fa"]["name"] = "Frente Amplio"

    referencia = {
        r.partido_id: round(r.porcentaje, 2)
        for r in base.resultados
        if r.eleccion_id == REFERENCIA and r.porcentaje is not None
    }
    # The reference for the successor's track is what its predecessor
    # polled, which is the comparison a reader is actually making.
    for sucesor, anterior in SUCESION.items():
        if sucesor not in referencia and anterior in referencia:
            referencia[sucesor] = referencia[anterior]

    for s in filas:
        s["polls"] = sum(1 for x in sondeos if x["week"] == s["i"])

    casas = sorted({s["house"] for s in sondeos})
    return {
        "meta": {
            "generated": dt.date.today().isoformat(),
            "election": {"date": ELECCION_FECHA.isoformat(),
                         "label": "General election, 29 November 2026",
                         "es": {"label": "Elecciones generales del 29 de noviembre de 2026"}},
            "convocation": {
                "date": ANUNCIO.isoformat(),
                "announced": ANUNCIO.isoformat(),
                "decreeDate": DECRETO.isoformat(),
                "decree": "Real Decreto 806/2026, de 5 de octubre",
                "boe": "2026-10-06",
                "url": "https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-20742",
                "note": "Announced on 4 October 2026; the extraordinary Council "
                        "of Ministers signed the decree the next day.",
                "es": {"note": "Anunciadas el 4 de octubre de 2026; el Consejo de "
                               "Ministros extraordinario firmó el decreto al día siguiente."},
            },
            "campaign": {"from": "2026-11-13", "to": "2026-11-27"},
            "blackout": {
                "from": (ULTIMO_PUBLICABLE + dt.timedelta(days=1)).isoformat(),
                "to": (ELECCION_FECHA - dt.timedelta(days=1)).isoformat(),
                "lastPublishable": ULTIMO_PUBLICABLE.isoformat(),
                "rule": "LOREG art. 69.7 (no poll may be published in the "
                        "five days before the vote)",
                "es": {"rule": "LOREG, art. 69.7 (ninguna encuesta puede publicarse "
                               "en los cinco días anteriores a la votación)"},
            },
            "source": {
                "name": "Observatorio de Precisión de Encuestas",
                "note": "Published polling, read from the primary source in "
                        "every case and stored poll by poll.",
                "es": {"note": "Encuestas publicadas, leídas siempre en su fuente "
                               "original y guardadas una a una."},
            },
            "counts": {"polls": len(sondeos), "houses": len(casas),
                       "parties": len(medidos)},
            "houses": casas,
            "tracks": PISTAS,
            "succession": SUCESION,
            "faParts": FA_PARTES,
        },
        "parties": partidos,
        "weeks": filas,
        "reference": {
            "label": "23J",
            "full": "General election, 23 July 2023",
            "date": "2023-07-23",
            "values": referencia,
            # Why a force has no figure there, and where a figure is
            # really its predecessor's. The page prints these rather
            # than leaving a mute dash.
            "missing": {k: v for k, v in SIN_REFERENCIA.items()
                        if k in medidos and k not in referencia},
            "notes": {k: v for k, v in NOTA_REFERENCIA.items() if k in medidos},
            "es": {
                "label": "23-J",
                "full": "Elecciones generales del 23 de julio de 2023",
                "missing": {k: v for k, v in SIN_REFERENCIA_ES.items()
                            if k in medidos and k not in referencia},
                "notes": {k: v for k, v in NOTA_REFERENCIA_ES.items() if k in medidos},
            },
        },
        "polls": sondeos,
    }


def resumen(d: dict) -> str:
    lineas = [
        f"polls      {d['meta']['counts']['polls']}",
        f"houses     {d['meta']['counts']['houses']}",
        f"parties    {d['meta']['counts']['parties']}",
        f"window     {d['meta']['convocation']['date']} → "
        f"{d['meta']['blackout']['lastPublishable']}",
        "",
        f"{'week':<6}{'dates':<18}{'polls':>6}   " + "  ".join(f"{p:>6}" for p in PISTAS),
    ]
    for s in d["weeks"]:
        fila = [f"w{s['i']:<5}{s['short']:<18}{s['polls']:>6}   "]
        for p in PISTAS:
            v = [x["est"][p] for x in d["polls"] if x["week"] == s["i"] and p in x["est"]]
            fila.append(f"{st.mean(v):>6.1f}" if v else f"{'·':>6}")
        lineas.append("  ".join(fila))
    return "\n".join(lineas)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--observatorio", type=Path, default=OBSERVATORIO)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    if not (args.observatorio / "backend").is_dir():
        print(f"No Observatorio at {args.observatorio}", file=sys.stderr)
        return 1

    d = construir(args.observatorio)
    print(resumen(d))

    if args.dry_run:
        print("\nRehearsal. Nothing written.")
        return 0

    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"\nWrote {SALIDA.relative_to(RAIZ)} "
          f"({SALIDA.stat().st_size / 1024:.0f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
