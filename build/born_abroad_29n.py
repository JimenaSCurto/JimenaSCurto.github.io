#!/usr/bin/env python3
"""Snapshot how Spaniards born abroad vote, country by country, into the portfolio.

Runs the Observatorio's own chapter 3 of «España tras el 23J» («Españoles nacidos
fuera», `backend/observatorio/cis/foto_actual.py`, agg2) on the CIS microdata with
its corrected weights, adds each group's recalled 23-J vote, and keeps only what
*Españoles nacidos fuera* draws:

    data/spain/born-abroad.json      the countries, their regions and continents
    data/spain/born-abroad-globe.json  a dotted globe: land dots, country index, centroids
    images/02-born-abroad-cover.svg  the hub plate, drawn from the same globe

Every label (countries, regions, continents, the communities they live in) is
carried in English with its Spanish beside it in an `es` block, so the page
switches language without retyping a name.

READ ONLY, as build/worries_29n.py: the three databases are copied to a temporary
folder, the service is pointed there, and the copies are deleted on the way out.

    python3 build/born_abroad_29n.py               # write the snapshot
    python3 build/born_abroad_29n.py --dry-run     # print the summary only

Who is shown. The CIS samples Spanish nationals only, so "born abroad" means
Spaniards born outside Spain, by descent or by naturalisation. A country enters
when the Observatorio lists it (80 interviews or more, its own threshold) AND it
has at least 40 decided voters in each half of the window, the number below
which the Observatorio calls a vote share "indicative". Every view on the page
then rests on enough people.

23-J. The vote people recall from 23 July 2023, among those who recall voting
for a party, set against the decided vote in each half of the window. At 23-J
Podemos ran inside Sumar and SALF did not stand, so the comparison uses five
blocs: PSOE, PP, VOX, Sumar + Podemos, and the rest (SALF included).
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import os
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from worries_29n import OBSERVATORIO, _copias  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "data" / "spain" / "born-abroad.json"
GLOBO = RAIZ / "data" / "spain" / "born-abroad-globe.json"
PORTADA = RAIZ / "images" / "02-born-abroad-cover.svg"
MAPA = RAIZ / "data" / "maps" / "world-110m.svg"

MIN_DECIDIDOS_MITAD = 40

#: The CIS country names to ISO 3166 and the page's English. The Spanish the
#: page prints is the CIS name, except where ES_NOMBRE shortens it.
PAISES = {
    "Venezuela": ("VE", "Venezuela"), "Colombia": ("CO", "Colombia"), "Argentina": ("AR", "Argentina"),
    "Ecuador": ("EC", "Ecuador"), "Francia": ("FR", "France"), "Cuba": ("CU", "Cuba"),
    "Marruecos": ("MA", "Morocco"), "Perú": ("PE", "Peru"), "Alemania": ("DE", "Germany"),
    "Suiza": ("CH", "Switzerland"), "Bolivia": ("BO", "Bolivia"), "Uruguay": ("UY", "Uruguay"),
    "República Dominicana": ("DO", "Dominican Republic"), "Brasil": ("BR", "Brazil"),
    "México": ("MX", "Mexico"), "Chile": ("CL", "Chile"), "Rumanía": ("RO", "Romania"),
    "Reino Unido": ("GB", "United Kingdom"), "Honduras": ("HN", "Honduras"), "Bélgica": ("BE", "Belgium"),
    "Rusia": ("RU", "Russia"), "Estados Unidos de América": ("US", "United States"),
    "Paraguay": ("PY", "Paraguay"), "Portugal": ("PT", "Portugal"), "Nicaragua": ("NI", "Nicaragua"),
    "Ucrania": ("UA", "Ukraine"),
    # Below the Observatorio's listing threshold: named in the snapshot only.
    "Guinea Ecuatorial": ("GQ", "Equatorial Guinea"), "China": ("CN", "China"),
    "Países Bajos": ("NL", "Netherlands"), "El Salvador": ("SV", "El Salvador"),
    "Italia": ("IT", "Italy"), "Argelia": ("DZ", "Algeria"), "Andorra": ("AD", "Andorra"),
    "Bulgaria": ("BG", "Bulgaria"), "Polonia": ("PL", "Poland"), "Guatemala": ("GT", "Guatemala"),
}
ES_NOMBRE = {"Estados Unidos de América": "Estados Unidos"}
#: Where the Spanish name is too long for the country list, its short form.
ES_CORTO = {"República Dominicana": "R. Dominicana"}
#: Each region in both languages: its label, and the form a sentence takes
#: ("against the Maghreb", «frente al Magreb»).
REGIONS = {
    "UE": ("European Union", "the European Union", "Unión Europea", "la Unión Europea"),
    "Resto de Europa": ("Rest of Europe", "the rest of Europe", "Resto de Europa", "el resto de Europa"),
    "Magreb": ("The Maghreb", "the Maghreb", "Magreb", "el Magreb"),
    "Resto de África": ("Rest of Africa", "the rest of Africa", "Resto de África", "el resto de África"),
    "Andinos": ("Andean countries", "the Andean countries", "Países andinos", "los países andinos"),
    "Cono Sur y Brasil": ("Southern Cone and Brazil", "the Southern Cone and Brazil",
                          "Cono Sur y Brasil", "el Cono Sur y Brasil"),
    "Caribe, Centroamérica y México": ("Caribbean, Central America and Mexico",
                                       "the Caribbean, Central America and Mexico",
                                       "Caribe, Centroamérica y México", "el Caribe, Centroamérica y México"),
    "Asia, Norteamérica y Oceanía": ("Asia, North America and Oceania", "Asia, North America and Oceania",
                                     "Asia, Norteamérica y Oceanía", "Asia, Norteamérica y Oceanía"),
}
CONTINENTS = {"Europa": ("Europe", "Europa"), "África": ("Africa", "África"),
              "América Latina": ("Latin America", "América Latina"),
              "Asia, Norteamérica y Oceanía": ("Asia, North America and Oceania", "Asia, Norteamérica y Oceanía")}
#: The autonomous communities, English and Spanish, keyed by the CIS code.
CCAA = {"1": ("Andalusia", "Andalucía"), "2": ("Aragon", "Aragón"), "3": ("Asturias", "Asturias"),
        "4": ("Balearic Islands", "Baleares"), "5": ("Canary Islands", "Canarias"),
        "6": ("Cantabria", "Cantabria"), "7": ("Castile-La Mancha", "Castilla-La Mancha"),
        "8": ("Castile and León", "Castilla y León"), "9": ("Catalonia", "Cataluña"),
        "10": ("Valencian Community", "Comunidad Valenciana"), "11": ("Extremadura", "Extremadura"),
        "12": ("Galicia", "Galicia"), "13": ("Madrid", "Madrid"), "14": ("Murcia", "Murcia"),
        "15": ("Navarre", "Navarra"), "16": ("Basque Country", "País Vasco"), "17": ("La Rioja", "La Rioja"),
        "18": ("Ceuta", "Ceuta"), "19": ("Melilla", "Melilla")}


def _pais(cis: str) -> tuple[str | None, dict]:
    """A CIS country name as the snapshot carries it: ISO, then the English
    name with its Spanish beside it."""
    iso, en = PAISES.get(cis, (None, cis))
    es = {"name": ES_NOMBRE.get(cis, cis)}
    if cis in ES_CORTO:
        es["short"] = ES_CORTO[cis]
    return iso, {"name": en, "es": es}
MADRID = (40.42, -3.70)
#: As data/spain/surveys-29n.json carries them, so the plate matches the page.
PARTY_COLOUR = {"podemos": "#7B2D8E", "sumar": "#D63384", "psoe": "#D62B2B", "pp": "#1C7CD6",
                "vox": "#63B22F", "salf": "#333333", "otros": "#8A929E"}


def _r(x, d=1):
    return None if x is None or x != x else round(float(x), d)


def _ficha(f: dict | None) -> dict | None:
    """The console's card for a group, trimmed to what the page reads."""
    if not f:
        return None
    return {"n": f["n"], "decn": f["decn"], "vote": f["vote"], "ind": f["ind"], "abs": f["abs"],
            "adq": f.get("adq"), "age": f.get("age"),
            "live": [[str(c), v] for c, v in (f.get("topcc") or [])]}


def build(obs: Path) -> tuple[dict, dict]:
    import tempfile
    import shutil
    tmp = Path(tempfile.mkdtemp(prefix="born-abroad-29n-"))
    try:
        os.environ.update(_copias(obs, tmp))
        sys.path.insert(0, str(obs / "backend"))
        sys.path.insert(0, str(obs / "herramientas"))
        import numpy as np
        from cis_contraste_provincial import _base
        from observatorio.cis import foto_actual as FA
        from observatorio.cis.servicio import ServicioCIS

        base = _base()
        svc = ServicioCIS(tmp / "cis.sqlite", solo_lectura=True)
        M = FA.marco(svc, base)
        if M is None:
            raise SystemExit("The Observatorio returned no CIS frame.")
        mk = FA._mascaras(M)
        a2 = FA.agg2(M, mk)
        t = M["t"]
        w = t["w"]
        nace, pais, reg = t["nace"], t["pais"], t["region"]
        nac = t["c:nacimiento"]
        ventana = mk["ALL"] & (nace >= 0)
        fuera = ventana & (nace == 1)
        cont = np.array([FA.CONTINENTE.get(x) if x else None for x in reg], dtype=object)
        rec = t["rec"]
        m1, m2, tramos = FA._mitades_nac(M, ventana)

        # The vote recalled from 23-J, among those who recall voting for a
        # party; and how many of the group could not, or did not, vote then.
        partido = [FA.IREC[k] for k in ("psoe", "pp", "vox", "sumar", "otros")]

        def recuerdo(m):
            ok = m & (rec >= 0)
            tot = float(w[ok].sum())
            if tot <= 0:
                return None
            vot = ok & np.isin(rec, partido)
            tv = float(w[vot].sum())
            share = {k: _r(100 * float(w[vot & (rec == FA.IREC[k])].sum()) / tv) if tv else None
                     for k in ("psoe", "pp", "vox", "sumar", "otros")}
            return {"vote": share, "n": int(vot.sum()),
                    "notVoted": _r(100 * float(w[ok & (rec == FA.IREC["abst"])].sum()) / tot),
                    "couldNot": _r(100 * float(w[ok & (rec == FA.IREC["nuevo"])].sum()) / tot)}

        def grupo(m, f):
            out = _ficha(f)
            if out is None:
                return None
            out["r23"] = recuerdo(m)
            out["halves"] = {"H1": _ficha(FA._ficha(t, m & m1)), "H2": _ficha(FA._ficha(t, m & m2))}
            return out

        groups = {
            "spain": grupo(ventana & (nace == 0), a2["es"]),
            "abroad": grupo(fuera, a2["fuera"]),
            "origin": grupo(ventana & (nac == 1), a2["origen"]),
            "naturalised": grupo(ventana & (nac == 2), a2["adquirida"]),
        }
        regions = {}
        for r, f in a2["reg"].items():
            g = grupo(fuera & (reg == r), f)
            en, ref, es, es_ref = REGIONS.get(r, (r, r, r, r))
            ce, cs = CONTINENTS.get(f.get("cont"), (f.get("cont"), f.get("cont")))
            g.update(name=en, ref=ref, continent=ce, es={"name": es, "ref": es_ref, "continent": cs})
            regions[r] = g
        continents = {}
        for c, f in a2["cont"].items():
            g = grupo(fuera & (cont == c), f)
            en, es = CONTINENTS.get(c, (c, c))
            g.update(name=en, es={"name": es})
            continents[c] = g

        countries, left_out = [], []
        for code, p in sorted(a2["pais"].items(), key=lambda x: -x[1]["n"]):
            iso, nombre = _pais(p["name"])
            h = p["halves"]
            enough = all(h.get(k) and h[k]["decn"] >= MIN_DECIDIDOS_MITAD for k in ("H1", "H2"))
            if not enough or not iso:
                left_out.append({**nombre, "n": p["n"], "decn": p["decn"],
                                 "halves": [h["H1"]["decn"] if h.get("H1") else 0, h["H2"]["decn"] if h.get("H2") else 0]})
                continue
            mc = fuera & (pais == code)
            g = grupo(mc, p)
            g.update(iso=iso, **nombre, region=p["region"], continent=p["cont"],
                     ideo=p.get("ideo"), madrid=p.get("madrid"), mad=_ficha(p.get("mad")),
                     split={k: {kk: _ficha(vv) for kk, vv in s.items()} for k, s in (p.get("split") or {}).items()})
            countries.append(g)

        eds = sorted({int(x) for x in np.unique(t["ed"][ventana])})
        meta = {
            "built": dt.date.today().isoformat(),
            "source": "CIS microdata, reweighted by the Observatorio (main estimator)",
            "es": {"source": "Microdatos del CIS, reponderados por el Observatorio (estimador principal)"},
            "estimator": FA.E.PRINCIPAL,
            "window": a2["window"],
            "halves": tramos,
            "studies": len(eds),
            "rules": {"listed": FA.MIN_PAIS, "decidedPerHalf": MIN_DECIDIDOS_MITAD,
                      "indicative": FA.MIN_ORIENTATIVO, "profile": FA.MIN_PERFIL_PAIS, "designEffect": FA.EFECTO_DISENO},
            "shareAbroad": a2.get("shareFuera"),
            "leftOut": left_out,
            "belowListing": [{**_pais(n)[1], "n": k} for n, k in a2.get("small") or []],
            # The places they live are carried as CIS codes; their names, once.
            "ccaa": {c: {"name": en, "es": {"name": es}} for c, (en, es) in CCAA.items()},
        }
        data = {"meta": meta, "groups": groups, "regions": regions, "continents": continents, "countries": countries}
        return data, {"isos": [c["iso"] for c in countries]}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ─────────────────────────────────────────────────────────────── the globe

#: The world map is d3's Natural Earth projection fitted to 1000 x 520:
#: scale 1000 / (2 pi 0.8707), centred on (500, 260). Measured, not assumed:
#: the fit against known latitude and longitude extents agrees to a pixel.
NE_K = 1000 / (2 * math.pi * 0.8707)


def _ne_inverse(x: float, y: float) -> tuple[float, float]:
    """(lon, lat) in degrees for a point of the Natural Earth map."""
    X, Y = (x - 500) / NE_K, (260 - y) / NE_K
    phi = Y
    for _ in range(25):
        p2 = phi * phi
        p4 = p2 * p2
        f = phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))) - Y
        df = 1.007226 + p2 * (0.015085 * 3 + p4 * (-0.044475 * 7 + 0.028874 * 9 * p2 - 0.005916 * 11 * p4))
        d = f / df
        phi -= d
        if abs(d) < 1e-9:
            break
    p2 = phi * phi
    lam = X / (0.8707 + p2 * (-0.131979 + p2 * (-0.013791 + p2 * p2 * p2 * (0.003971 - 0.001529 * p2))))
    return max(-180.0, min(180.0, math.degrees(lam))), math.degrees(phi)


def _poligonos():
    """Country rings from the portfolio's own world map, as lists of (lon, lat)."""
    s = MAPA.read_text(encoding="utf-8")
    out = []
    for iso, name, d in re.findall(r'data-iso="([^"]*)" data-name="([^"]*)" d="([^"]*)"', s):
        rings, cur = [], []
        for cmd, x, y in re.findall(r"([MLZ])\s*(-?[\d.]+)?\s*(-?[\d.]+)?", d):
            if cmd == "M":
                if len(cur) > 2:
                    rings.append(cur)
                cur = [_ne_inverse(float(x), float(y))]
            elif cmd == "L":
                cur.append(_ne_inverse(float(x), float(y)))
            elif cmd == "Z":
                if len(cur) > 2:
                    rings.append(cur)
                cur = []
        if len(cur) > 2:
            rings.append(cur)
        out.append((iso, name, rings))
    return out


def globe(isos: list[str], n_points: int = 42000) -> dict:
    import numpy as np
    from matplotlib.path import Path as MPath

    polys = _poligonos()
    # A Fibonacci sphere: evenly spread points, no seams at the poles.
    i = np.arange(n_points) + 0.5
    lat = np.degrees(np.arcsin(1 - 2 * i / n_points))
    lon = (np.degrees(np.pi * (1 + 5 ** 0.5) * i) % 360) - 180
    keep = lat > -60   # no Antarctica in the source map
    lat, lon = lat[keep], lon[keep]
    pts = np.column_stack([lon, lat])
    owner = np.full(len(pts), -1, dtype=int)
    names, codes = [], []
    for ci, (iso, name, rings) in enumerate(polys):
        codes.append(iso)
        names.append(name)
        for ring in rings:
            r = np.array(ring)
            lo, hi = r.min(axis=0), r.max(axis=0)
            box = (pts[:, 0] >= lo[0]) & (pts[:, 0] <= hi[0]) & (pts[:, 1] >= lo[1]) & (pts[:, 1] <= hi[1]) & (owner < 0)
            if not box.any():
                continue
            inside = MPath(r).contains_points(pts[box])
            idx = np.where(box)[0][inside]
            owner[idx] = ci
    land = owner >= 0
    dots = []
    for a, b, c in zip(lat[land], lon[land], owner[land]):
        dots += [round(float(a) * 10), round(float(b) * 10), int(c)]

    # A country's centre: the area-weighted centroid of its largest ring, so
    # France is not pulled into the Atlantic by French Guiana.
    def centre(rings):
        best = max(rings, key=lambda r: abs(_area(r)))
        a, cx, cy = 0.0, 0.0, 0.0
        for (x0, y0), (x1, y1) in zip(best, best[1:] + best[:1]):
            k = x0 * y1 - x1 * y0
            a += k
            cx += (x0 + x1) * k
            cy += (y0 + y1) * k
        a *= 0.5
        return (round(cy / (6 * a), 2), round(cx / (6 * a), 2)) if a else (best[0][1], best[0][0])

    centres = {iso: centre(rings) for iso, _, rings in polys if iso in set(isos) | {"ES"}}
    count = {iso: int((owner == ci).sum()) for ci, iso in enumerate(codes) if iso in set(isos) | {"ES"}}
    return {"countries": [{"iso": c, "name": n} for c, n in zip(codes, names)],
            "dots": dots, "centres": centres, "dotCount": count, "madrid": list(MADRID)}


def _area(r):
    return 0.5 * sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]))


# ─────────────────────────────────────────────────────────────── the hub plate

def cover(g: dict, data: dict) -> str:
    """The hub's plate: the same dotted globe, turned to the Atlantic, every
    country on the page tied to Madrid by an arc. Drawn, not borrowed."""
    W, H = 1600, 1000
    lon0, lat0 = -34.0, 10.0
    R = 430
    cx, cy = 1030, 560
    L0, P0 = math.radians(lon0), math.radians(lat0)

    def proj(lat, lon, h=1.0):
        la, lo = math.radians(lat), math.radians(lon)
        x = math.cos(la) * math.sin(lo - L0)
        y = math.cos(P0) * math.sin(la) - math.sin(P0) * math.cos(la) * math.cos(lo - L0)
        z = math.sin(P0) * math.sin(la) + math.cos(P0) * math.cos(la) * math.cos(lo - L0)
        return cx + R * h * x, cy - R * h * y, z

    data_iso = {c["iso"] for c in data["countries"]}
    codes = [c["iso"] for c in g["countries"]]
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
             '<rect width="100%" height="100%" fill="#eef0f3"/>',
             f'<ellipse cx="{cx}" cy="{cy + R * 1.08:.0f}" rx="{R * 0.8:.0f}" ry="{R * 0.1:.0f}" fill="#101828" fill-opacity="0.07"/>',
             f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="#ffffff" stroke="#15181d" stroke-opacity="0.1"/>']
    d = g["dots"]
    for k in range(0, len(d), 3):
        x, y, z = proj(d[k] / 10, d[k + 1] / 10)
        if z <= 0:
            continue
        iso = codes[d[k + 2]]
        hot = iso in data_iso or iso == "ES"
        fill = "#15181d" if hot else "#9aa3b0"
        op = (0.35 + 0.65 * z) if hot else (0.18 + 0.4 * z)
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{2.1 if hot else 1.6}" fill="{fill}" fill-opacity="{op:.2f}"/>')
    ma = g["madrid"]
    for c in data["countries"]:
        la, lo = g["centres"][c["iso"]]
        pts = _arc(la, lo, ma[0], ma[1])
        path = []
        for j, (a, b, h) in enumerate(pts):
            x, y, z = proj(a, b, h)
            path.append(f'{"M" if j == 0 else "L"}{x:.1f},{y:.1f}')
        parts.append(f'<path d="{" ".join(path)}" fill="none" stroke="#15181d" stroke-opacity="0.45" stroke-width="1.5"/>')
    # Markers last, in the colour of the party each country's Spaniards
    # lead with now, sized by interviews: the page's own legend.
    for c in data["countries"]:
        la, lo = g["centres"][c["iso"]]
        x, y, z = proj(la, lo)
        if z <= 0:
            continue
        v = c["halves"]["H2"]["vote"]
        lead = max(v, key=lambda k: v[k] or 0)
        r = 4 + math.sqrt(c["n"]) / 4.2
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{PARTY_COLOUR.get(lead, "#8A929E")}" stroke="#ffffff" stroke-width="2.5"/>')
    x, y, _ = proj(*ma)
    parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="9" fill="#ffffff" stroke="#15181d" stroke-width="3"/>')
    parts.append("</svg>")
    return "\n".join(parts)


def _arc(la1, lo1, la2, lo2, steps=48):
    """Great-circle points between two places, lifted off the surface in
    proportion to their distance."""
    def v(la, lo):
        la, lo = math.radians(la), math.radians(lo)
        return (math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la))
    a, b = v(la1, lo1), v(la2, lo2)
    dot = max(-1.0, min(1.0, sum(p * q for p, q in zip(a, b))))
    om = math.acos(dot)
    lift = 0.06 + 0.22 * om / math.pi
    out = []
    for s in range(steps + 1):
        f = s / steps
        if om < 1e-6:
            p = a
        else:
            k1, k2 = math.sin((1 - f) * om) / math.sin(om), math.sin(f * om) / math.sin(om)
            p = tuple(k1 * p1 + k2 * p2 for p1, p2 in zip(a, b))
        la = math.degrees(math.asin(max(-1, min(1, p[2]))))
        lo = math.degrees(math.atan2(p[1], p[0]))
        out.append((la, lo, 1 + lift * math.sin(math.pi * f)))
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--observatorio", type=Path, default=OBSERVATORIO)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    data, extra = build(a.observatorio)
    g = globe(extra["isos"])
    m = data["meta"]
    print(f"window {m['window']['desde']} – {m['window']['hasta']}, {m['studies']} studies; halves {m['halves']}")
    print(f"countries shown: {len(data['countries'])}; left out (too few decided in a half): "
          f"{', '.join(x['name'] for x in m['leftOut'])}")
    for c in data["countries"]:
        r = c["r23"]
        print(f"  {c['name']:<20} n={c['n']:>5} dec={c['decn']:>4}  23-J recall n={r['n'] if r else 0:>4}"
              f"  dots={g['dotCount'].get(c['iso'], 0):>3}  centre={g['centres'][c['iso']]}")
    print(f"globe: {len(g['dots']) // 3} land dots")
    if a.dry_run:
        return
    SALIDA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    GLOBO.write_text(json.dumps(g, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    PORTADA.write_text(cover(g, data), encoding="utf-8")
    for p in (SALIDA, GLOBO, PORTADA):
        print(f"wrote {p.relative_to(RAIZ)} ({p.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
