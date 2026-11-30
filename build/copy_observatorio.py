"""Give the portfolio its own copy of what its Spanish politics builds need
from the Observatorio, so the two can change independently.

The four builds (surveys_29n, worries_29n, born_abroad_29n, who_votes_29n)
read the copy in build/observatorio/, never the Observatorio itself. Editing
the Observatorio changes nothing here, and editing the copy changes nothing
there. This script is the one, deliberate bridge between them: run it only
when the portfolio should take the Observatorio's newer data.

    python3 build/copy_observatorio.py            # data only (the default)
    python3 build/copy_observatorio.py --code     # data and method code
    python3 build/copy_observatorio.py --dry-run  # say what would be copied

Data only is the default because the method code in build/observatorio/ is
the portfolio's own from the day it was copied: if you have changed it here,
--code would overwrite those changes with the Observatorio's.

What is copied, and why:

* Data (backend/datos_app/): the CIS microdata (cis.sqlite), the poll base
  (observatorio.sqlite) and the migrated reference data
  (observatorio_datos.sqlite), plus the party catalogue override
  (partidos.json). Each database is copied with SQLite's own backup, read
  only, so a copy taken while the Observatorio is writing is still whole.
* Code (backend/observatorio/ and herramientas/cis_contraste_provincial.py):
  the packages the builds import (settings, storage, CIS, domain, ingest,
  core) and the configuration they read (config/).

Never copied: secretos.json and the Observatorio's other databases. Nothing
is ever written inside the Observatorio.

build/observatorio/ is git-ignored (the databases are over GitHub's size
limit, and the Observatorio's code is not the portfolio's to publish), and
build/ is never uploaded by deploy/publicar.sh.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import shutil
import sqlite3
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
COPIA = RAIZ / "build" / "observatorio"
ORIGEN = Path("/Users/jimenasanchezcurto/Desktop/GAD3/Observatorio Precision Encuestas")

BASES = ("cis.sqlite", "observatorio.sqlite", "observatorio_datos.sqlite")
DATOS = ("partidos.json",)
PAQUETES = ("almacen", "cis", "config", "dominio", "ingesta", "nucleo")
MODULOS = ("__init__.py", "ajustes.py")
HERRAMIENTAS = ("cis_contraste_provincial.py",)
SIN = shutil.ignore_patterns("__pycache__", "*.pyc", ".DS_Store")


def _base(src: Path, dst: Path) -> None:
    """Copy one SQLite database through the backup API, opening the source
    read only, so the copy is consistent even mid-write."""
    tmp = dst.with_suffix(".sqlite.part")
    tmp.unlink(missing_ok=True)
    a = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
    b = sqlite3.connect(tmp)
    try:
        a.backup(b)
    finally:
        b.close()
        a.close()
    tmp.replace(dst)


def copiar(origen: Path, code: bool, dry: bool) -> list[str]:
    hecho = []
    app, dst_app = origen / "backend" / "datos_app", COPIA / "backend" / "datos_app"
    for f in BASES + DATOS:
        if not (app / f).is_file():
            raise SystemExit(f"Missing in the Observatorio: {app / f}")
    if code or not (COPIA / "backend" / "observatorio").is_dir():
        code = True
    if dry:
        hecho += [f"data  backend/datos_app/{f}" for f in BASES + DATOS]
        if code:
            hecho += [f"code  backend/observatorio/{p}" for p in MODULOS + PAQUETES]
            hecho += [f"code  herramientas/{h}" for h in HERRAMIENTAS]
        return hecho

    dst_app.mkdir(parents=True, exist_ok=True)
    for f in BASES:
        _base(app / f, dst_app / f)
        hecho.append(f"data  backend/datos_app/{f}  ({(dst_app / f).stat().st_size / 1e6:.0f} MB)")
    for f in DATOS:
        shutil.copy2(app / f, dst_app / f)
        hecho.append(f"data  backend/datos_app/{f}")

    if code:
        src_pkg, dst_pkg = origen / "backend" / "observatorio", COPIA / "backend" / "observatorio"
        dst_pkg.mkdir(parents=True, exist_ok=True)
        for m in MODULOS:
            shutil.copy2(src_pkg / m, dst_pkg / m)
            hecho.append(f"code  backend/observatorio/{m}")
        for p in PAQUETES:
            if (dst_pkg / p).exists():
                shutil.rmtree(dst_pkg / p)
            shutil.copytree(src_pkg / p, dst_pkg / p, ignore=SIN)
            hecho.append(f"code  backend/observatorio/{p}/")
        (COPIA / "herramientas").mkdir(exist_ok=True)
        for h in HERRAMIENTAS:
            shutil.copy2(origen / "herramientas" / h, COPIA / "herramientas" / h)
            hecho.append(f"code  herramientas/{h}")

    sello = COPIA / "COPIED.json"
    prev = json.loads(sello.read_text("utf-8")) if sello.is_file() else {}
    hoy = dt.datetime.now().isoformat(timespec="minutes")
    prev["data"] = hoy
    if code:
        prev["code"] = hoy
    prev["from"] = str(origen)
    sello.write_text(json.dumps(prev, indent=2) + "\n", "utf-8")
    return hecho


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--observatorio", type=Path, default=ORIGEN)
    ap.add_argument("--code", action="store_true", help="also replace the method code")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    if not (a.observatorio / "backend").is_dir():
        sys.exit(f"No Observatorio at {a.observatorio}")
    for line in copiar(a.observatorio.resolve(), a.code, a.dry_run):
        print(line)
    print("Rehearsal. Nothing copied." if a.dry_run else f"Copied into {COPIA.relative_to(RAIZ)}/")


if __name__ == "__main__":
    main()
