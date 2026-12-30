#!/usr/bin/env python3
"""The deeper figures of *Citizen's Worries*, from the CIS microdata.

build/worries_29n.py writes the shares, the electorates and the study by study
series. This script writes what the page's later sections need on top of them:

    data/spain/worries-depth.json

Run it after worries_29n.py: it follows the same twelve worries, in the same
order, with the same weights, and leaves out the same studies.

    python3 build/worries_depth_29n.py              # write the file
    python3 build/worries_depth_29n.py --dry-run    # compute, write nothing

Keys (percentages; one value per worry unless said otherwise). All are for the
last twelve months, except `left` and `right`:

    left, right     share naming it on the left (Podemos, Sumar, PSOE) and on
                    the right (PP, VOX, SALF), one row per period (P1, P2, P3)
    first           share giving it as the FIRST of the three answers
    pair            row = those who name worry i, column = share also naming j
    trio            share naming all three of i < j < k, in that order (220)
    personal        share naming it among the problems that affect them most
    both            of those who name it for Spain, share naming it personally
    personalAge     `personal`, one row per age band
    ends            the two ends of sex, household income and town size
    regions         one row per community, CIS code 1 to 17
    spread          chi-square across the 17 communities, on effective sizes;
                    over 26.3 (16 degrees of freedom, 95%) they really differ
    loyalty         2023 PSOE and PP voters: would they repeat, among those who
                    name it (`with`) and the rest (`without`); `nw` = interviews
                    that name it; `to` = the two main alternatives today; `sig`
                    = 1 keeps more, -1 loses more, 0 inside the noise (Z_CLEAR)
"""
from __future__ import annotations

import argparse
import itertools
import json
import math
import os
import shutil
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import worries_29n as B  # noqa: E402

SALIDA = B.RAIZ / "data" / "spain" / "worries-depth.json"
#: The page makes 24 of these comparisons at once, so a difference is only called
#: clear past 97.5% rather than 95%. In December 2026 this decides one case, which
#: sat on the 95% line: 2023 PSOE voters who name politics in general.
Z_CLEAR = 2.24
#: Vote today, as the page names it: undecided, smaller parties, blank or spoilt.
DEST = {"ind": "u", "otros": "o", "bn": "b", "pp": "p", "vox": "v", "psoe": "s", "sumar": "m",
        "podemos": "d", "salf": "f", "abs": "a"}


def build(obs: Path) -> dict:
    keys = [w["k"] for w in json.loads(B.SALIDA.read_text(encoding="utf-8"))["worries"]]
    tmp = Path(tempfile.mkdtemp(prefix="worries-depth-"))
    try:
        os.environ.update(B._copias(obs, tmp))
        sys.path[:0] = [str(obs / "herramientas"), str(obs / "backend")]
        import numpy as np
        from cis_contraste_provincial import _base
        from observatorio.cis import analisis as AN
        from observatorio.cis import foto_actual as FA
        from observatorio.cis.servicio import ServicioCIS

        svc = ServicioCIS(tmp / "cis.sqlite", solo_lectura=True)
        M = FA.marco(svc, _base())
        t, w = M["t"], M["t"]["w"]
        three = []
        for i, e in enumerate(M["meta"]):       # one answer instead of three: out
            three.append(bool(e["problemas"] and np.any(np.not_equal(t["problema2"][t["ed"] == i], None))))
        con = np.array(three)[t["ed"]]
        mk = {p: x & con for p, x in FA._mascaras(M).items()}
        m = mk["P3"]

        # The personal problems are not in the Observatorio's table: read them
        # study by study, with the same rows kept (a valid vote answer).
        cols = {c: [] for c in AN.CLAVES_PERSONAL}
        for e in M["meta"]:
            keep = np.array([FA._voto10(x) for x in svc.columna(e["estudio"], "intencion")]) >= 0
            for c in cols:
                x = svc.columna(e["estudio"], c)
                x = np.array(list(x), dtype=object) if x is not None else np.full(len(keep), None, dtype=object)
                cols[c].append(x[keep])
        cols = {c: np.concatenate(x) for c, x in cols.items()}
        asked = np.array([svc.columna(e["estudio"], "personal1") is not None for e in M["meta"]])[t["ed"]]

        names, offered = zip(*(FA._menciona(M, k) for k in keys))
        own = [np.logical_or.reduce([cols[c] == k for c in cols]) for k in keys]
        N, v = range(len(keys)), t["v"]

        def raw(a, b):
            return 100 * float(w[a & b].sum()) / float(w[b].sum())

        def r(a, b, d=1):
            return round(raw(a, b), d)

        def row(who):
            return [r(names[i], who & offered[i]) for i in N]

        code = FA.I10
        side = {"left": [code[x] for x in ("podemos", "sumar", "psoe")], "right": [code[x] for x in ("pp", "vox", "salf")]}
        age, reg = t["c:edad"], t["c:ccaa"]

        spread = []
        eff = np.array([FA._kish(w[m & (reg == q)]) for q in range(17)])
        for i in N:
            y = np.array([raw(names[i], m & (reg == q)) / 100 for q in range(17)])
            b = float((eff * y).sum() / eff.sum())
            spread.append(round(float((eff * (y - b) ** 2).sum()) / (b * (1 - b)), 1))

        loyalty = []
        for party in ("psoe", "pp"):
            c, g = code[party], m & (t["rec"] == FA.IREC[party])
            z = {"with": [], "without": [], "nw": [], "n": int(g.sum()), "to": [], "sig": []}
            for i in N:
                a, b = g & names[i], g & ~names[i]
                pa, pb = raw(v == c, a), raw(v == c, b)
                na, nb = FA._kish(w[a]), FA._kish(w[b])
                se = math.sqrt(pa * (100 - pa) / na + pb * (100 - pb) / nb)
                z["with"].append(round(pa, 1))
                z["without"].append(round(pb, 1))
                z["nw"].append(int(a.sum()))
                top = sorted(((raw(v == x, a), k) for k, x in code.items() if x != c), reverse=True)[:2]
                z["to"].append([[DEST[k], round(s, 1)] for s, k in top])
                z["sig"].append(0 if abs(pa - pb) <= Z_CLEAR * se else 1 if pa > pb else -1)
            loyalty.append(z)

        def ends(var, a, b):
            return [row(m & (t["c:" + var] == q)) for q in (a, b)]

        return {
            "keys": keys,
            "interviews": int(m.sum()),
            **{s: [row(mk[p] & np.isin(v, c)) for p in B.PERIODS] for s, c in side.items()},
            "first": [r(t["problema1"] == k, m) for k in keys],
            "pair": [[r(names[j], m & names[i]) for j in N] for i in N],
            "trio": [r(names[a] & names[b] & names[c], m, 2) for a, b, c in itertools.combinations(N, 3)],
            "personal": [r(own[i], m & asked) for i in N],
            "both": [r(own[i], m & asked & names[i]) for i in N],
            "personalAge": [[r(own[i], m & asked & (age == a)) for i in N] for a in range(6)],
            "ends": {"sex": ends("sexo", 1, 0), "income": ends("ingresos", 0, 4), "town": ends("tamuni", 0, 4)},
            "regions": [row(m & (reg == q)) for q in range(17)],
            "spread": spread,
            "loyalty": loyalty,
        }
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--observatorio", type=Path, default=B.OBSERVATORIO)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    out = build(a.observatorio)
    print(f"{len(out['keys'])} worries, {out['interviews']:,} interviews in the last twelve months")
    if a.dry_run:
        return
    SALIDA.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    SALIDA.chmod(0o644)
    print(f"wrote {SALIDA.relative_to(B.RAIZ)} ({SALIDA.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
