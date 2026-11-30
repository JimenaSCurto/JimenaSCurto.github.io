#!/usr/bin/env python3
"""
Local admin server for the portfolio.

    python3 admin/servidor.py

Serves the site at http://127.0.0.1:8731 and opens the admin console. Unlike
`python3 -m http.server`, it also accepts a handful of write calls from the
console, so editing a project saves straight into data/, projects/ and
images/ instead of going through the Downloads folder.

It is a local tool and nothing else:
  · it binds to 127.0.0.1 only — nothing outside this Mac can reach it
  · it refuses any request whose Host/Origin is not localhost, so a web page
    you happen to have open cannot talk to it
  · every write is confined to data/, data/topics/, projects/ and images/
    inside this repo, with names it has validated itself
  · admin/ is excluded from deploy/publicar.sh, so none of this reaches IONOS

Endpoints (all under /api/, all JSON):

    GET    /api/estado            everything the console needs to start
    PUT    /api/proyectos         write data/projects.json
    PUT    /api/tema/<slug>       write data/topics/<slug>.json
    DELETE /api/tema/<slug>       delete data/topics/<slug>.json
    POST   /api/pagina            create projects/<slug>.html (never overwrites)
    POST   /api/imagen            write images/<name> from a base64 body
    POST   /api/publicar          run deploy/publicar.sh, with or without --ensayo
"""

import base64
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8731

SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9._-]*$")
IMG_EXT = {".webp", ".png", ".jpg", ".jpeg", ".svg", ".gif", ".avif"}
MAX_BODY = 32 * 1024 * 1024          # 32 MB — comfortably above any cover
ANFITRIONES = {"localhost", "127.0.0.1", "[::1]", "::1"}


def seguro(nombre: str) -> str:
    """A filename we are willing to write. Anything else stops here."""
    nombre = (nombre or "").strip()
    if not SLUG_RE.match(nombre) or ".." in nombre or "/" in nombre or "\\" in nombre:
        raise ValueError(f"unsafe name: {nombre!r}")
    return nombre


def escribir(destino: Path, datos: bytes) -> None:
    """Write a file atomically, so a crash can never leave half a JSON file."""
    destino.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(destino.parent), prefix=".tmp-")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(datos)
        os.replace(tmp, destino)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def volcar(obj, nivel=0, ancho=160) -> str:
    """
    Pretty-print JSON the way these files are written by hand: 2-space indent,
    real accents, but a small leaf object or array kept on one line, so
    { "name": "…", "note": "…" } does not explode into five.
    """
    esp, esp2 = "  " * nivel, "  " * (nivel + 1)
    if isinstance(obj, dict):
        if not obj:
            return "{}"
        hojas = not any(isinstance(v, (dict, list)) for v in obj.values())
        plano = "{ " + ", ".join(
            f"{json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}"
            for k, v in obj.items()) + " }"
        if hojas and len(plano) + len(esp) <= ancho:
            return plano
        filas = [f"{esp2}{json.dumps(k, ensure_ascii=False)}: {volcar(v, nivel + 1, ancho)}"
                 for k, v in obj.items()]
        return "{\n" + ",\n".join(filas) + "\n" + esp + "}"
    if isinstance(obj, list):
        if not obj:
            return "[]"
        hojas = not any(isinstance(v, (dict, list)) for v in obj)
        plano = json.dumps(obj, ensure_ascii=False)
        if hojas and len(plano) + len(esp) <= ancho:
            return plano
        filas = [f"{esp2}{volcar(v, nivel + 1, ancho)}" for v in obj]
        return "[\n" + ",\n".join(filas) + "\n" + esp + "]"
    return json.dumps(obj, ensure_ascii=False)


def json_bonito(obj) -> bytes:
    """The repo's house style, with a trailing newline."""
    return (volcar(obj) + "\n").encode("utf-8")


class Admin(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(RAIZ), **kw)

    # ── plumbing ────────────────────────────────────────────────────────
    def log_message(self, fmt, *args):
        if self.path.startswith("/api/"):
            sys.stderr.write("  %s %s\n" % (self.command, self.path))

    def local(self) -> bool:
        """Only this Mac's own browser, talking to this Mac's own name."""
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]")
        if host not in {h.strip("[]") for h in ANFITRIONES}:
            return False
        origen = self.headers.get("Origin")
        if origen:
            sin = origen.split("//", 1)[-1].rsplit(":", 1)[0].strip("[]")
            if sin not in {h.strip("[]") for h in ANFITRIONES}:
                return False
        return True

    def responder(self, obj, codigo=200):
        cuerpo = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(cuerpo)

    def fallo(self, mensaje, codigo=400):
        self.responder({"ok": False, "error": str(mensaje)}, codigo)

    def cuerpo(self):
        largo = int(self.headers.get("Content-Length") or 0)
        if largo > MAX_BODY:
            raise ValueError("body too large")
        return json.loads(self.rfile.read(largo) or b"{}")

    def end_headers(self):
        # The console must never read a cached projects.json it just wrote.
        if self.path.startswith("/api/") or self.path.endswith((".json", ".html", ".js", ".css")):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    # ── routing ─────────────────────────────────────────────────────────
    def do_GET(self):
        if self.path.startswith("/api/"):
            if not self.local():
                return self.fallo("not a local request", 403)
            if self.path.split("?")[0] == "/api/estado":
                return self.estado()
            return self.fallo("unknown endpoint", 404)
        if self.path in ("/", "/admin", "/admin/"):
            self.send_response(302)
            self.send_header("Location", "/admin/edit.html")
            self.end_headers()
            return
        return super().do_GET()

    def do_PUT(self):
        return self.api()

    def do_POST(self):
        return self.api()

    def do_DELETE(self):
        return self.api()

    def api(self):
        if not self.path.startswith("/api/"):
            return self.fallo("not an API path", 404)
        if not self.local():
            return self.fallo("not a local request", 403)
        ruta = self.path.split("?")[0]
        try:
            if self.command == "PUT" and ruta == "/api/proyectos":
                return self.guardar_proyectos()
            if ruta.startswith("/api/tema/"):
                slug = seguro(ruta[len("/api/tema/"):])
                if self.command == "PUT":
                    return self.guardar_tema(slug)
                if self.command == "DELETE":
                    return self.borrar_tema(slug)
            if self.command == "POST" and ruta == "/api/pagina":
                return self.crear_pagina()
            if self.command == "POST" and ruta == "/api/imagen":
                return self.guardar_imagen()
            if self.command == "POST" and ruta == "/api/publicar":
                return self.publicar()
        except ValueError as e:
            return self.fallo(e)
        except Exception as e:                       # noqa: BLE001 — report, don't crash
            return self.fallo(f"{type(e).__name__}: {e}", 500)
        return self.fallo("unknown endpoint", 404)

    # ── endpoints ───────────────────────────────────────────────────────
    def estado(self):
        proyectos = []
        p = RAIZ / "data" / "projects.json"
        if p.exists():
            proyectos = json.loads(p.read_text("utf-8"))

        temas = {}
        carpeta = RAIZ / "data" / "topics"
        if carpeta.is_dir():
            for f in sorted(carpeta.glob("*.json")):
                try:
                    temas[f.stem] = json.loads(f.read_text("utf-8"))
                except json.JSONDecodeError as e:
                    temas[f.stem] = {"_error": f"{f.name} is not valid JSON: {e}"}

        paginas = sorted(f.stem for f in (RAIZ / "projects").glob("*.html")) \
            if (RAIZ / "projects").is_dir() else []
        imagenes = sorted(
            f"images/{f.name}" for f in (RAIZ / "images").iterdir()
            if f.is_file() and f.suffix.lower() in IMG_EXT
        ) if (RAIZ / "images").is_dir() else []

        return self.responder({
            "ok": True,
            "live": True,
            "raiz": str(RAIZ),
            "projects": proyectos,
            "topics": temas,
            "pages": paginas,
            "images": imagenes,
            "deploy": self.destino(),
        })

    def destino(self):
        """What deploy/publicar.sh is pointed at — shown, never edited here."""
        conf = RAIZ / "deploy" / "destino.conf"
        if not conf.exists():
            return {"configured": False}
        valores = {}
        for linea in conf.read_text("utf-8").splitlines():
            if "=" in linea and not linea.strip().startswith("#"):
                k, v = linea.split("=", 1)
                valores[k.strip()] = v.strip()
        return {
            "configured": True,
            "host": valores.get("SFTP_HOST", ""),
            "user": valores.get("SFTP_USER", ""),
            "dir": valores.get("REMOTE_DIR", ""),
            "script": (RAIZ / "deploy" / "publicar.sh").exists(),
        }

    def guardar_proyectos(self):
        datos = self.cuerpo()
        if not isinstance(datos, list):
            raise ValueError("projects.json must be a JSON array")
        for fila in datos:
            if not isinstance(fila, dict):
                raise ValueError("every project must be an object")
            if fila.get("slug"):
                seguro(fila["slug"])
        escribir(RAIZ / "data" / "projects.json", json_bonito(datos))
        return self.responder({"ok": True, "wrote": "data/projects.json", "count": len(datos)})

    def guardar_tema(self, slug):
        datos = self.cuerpo()
        if not isinstance(datos, dict):
            raise ValueError("a topic manifest must be a JSON object")
        datos["slug"] = slug
        escribir(RAIZ / "data" / "topics" / f"{slug}.json", json_bonito(datos))
        return self.responder({"ok": True, "wrote": f"data/topics/{slug}.json"})

    def borrar_tema(self, slug):
        f = RAIZ / "data" / "topics" / f"{slug}.json"
        existia = f.exists()
        f.unlink(missing_ok=True)
        return self.responder({"ok": True, "deleted": existia})

    def crear_pagina(self):
        datos = self.cuerpo()
        slug = seguro(datos.get("slug", ""))
        html = datos.get("html") or ""
        destino = RAIZ / "projects" / f"{slug}.html"
        if destino.exists() and not datos.get("overwrite"):
            # A page you have designed is never overwritten by a generated stub.
            return self.responder({"ok": True, "created": False, "path": f"projects/{slug}.html"})
        escribir(destino, html.encode("utf-8"))
        return self.responder({"ok": True, "created": True, "path": f"projects/{slug}.html"})

    def guardar_imagen(self):
        datos = self.cuerpo()
        nombre = seguro(datos.get("name", ""))
        if Path(nombre).suffix.lower() not in IMG_EXT:
            raise ValueError(f"not an image extension: {nombre}")
        crudo = base64.b64decode((datos.get("data") or "").split(",", 1)[-1], validate=False)
        escribir(RAIZ / "images" / nombre, crudo)
        return self.responder({"ok": True, "path": f"images/{nombre}", "bytes": len(crudo)})

    def publicar(self):
        datos = self.cuerpo()
        guion = RAIZ / "deploy" / "publicar.sh"
        if not guion.exists():
            raise ValueError("deploy/publicar.sh is missing — see PUBLICAR.md")
        orden = ["bash", str(guion)]
        if datos.get("ensayo"):
            orden.append("--ensayo")
        if datos.get("limpiar"):
            orden.append("--limpiar")
        try:
            r = subprocess.run(orden, cwd=str(RAIZ), capture_output=True,
                               text=True, timeout=900)
            salida = (r.stdout or "") + (r.stderr or "")
        except subprocess.TimeoutExpired:
            return self.fallo("publicar.sh took longer than 15 minutes — run it in a terminal", 504)
        return self.responder({"ok": r.returncode == 0, "code": r.returncode,
                               "output": salida, "cmd": " ".join(orden[1:])})


def ya_en_marcha(puerto: int) -> bool:
    """True when the thing on this port is already this same admin server.

    Opening the console twice is a normal thing to do (a closed tab, a second
    window), and answering it with "port busy, I give up" is unhelpful: if our
    own server is there, the right move is simply to open the browser at it.
    """
    import urllib.request
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{puerto}/api/estado")
        with urllib.request.urlopen(req, timeout=1.5) as r:
            return "projects" in json.loads(r.read().decode("utf-8"))
    except Exception:
        return False


def main():
    puerto = PUERTO
    args = sys.argv[1:]
    for i, a in enumerate(args):
        if a in ("--puerto", "--port") and i + 1 < len(args):
            puerto = int(args[i + 1])
    abrir = sys.stdout.isatty() and "--sin-navegador" not in args

    # An admin already listening here is not an error; join it.
    if ya_en_marcha(puerto):
        url = f"http://127.0.0.1:{puerto}/admin/edit.html"
        print(f"The admin is already running  →  {url}")
        if abrir:
            webbrowser.open(url)
        return

    # Otherwise take this port, or the next free one, rather than stopping
    # at the first thing that happens to be using 8731.
    servidor = None
    for intento in range(puerto, puerto + 10):
        try:
            servidor = ThreadingHTTPServer(("127.0.0.1", intento), Admin)
            puerto = intento
            break
        except OSError:
            continue
    if servidor is None:
        print(f"Could not open any port between {puerto} and {puerto + 9}.\n"
              f"Something unusual is going on — try: python3 admin/servidor.py --puerto 9000",
              file=sys.stderr)
        sys.exit(1)

    url = f"http://127.0.0.1:{puerto}/admin/edit.html"
    print(f"Portfolio admin  \u2192  {url}")
    print(f"Serving          {RAIZ}")
    print("Saves land straight in data/, projects/ and images/. Ctrl+C to stop.\n")
    # Opened for you when you run this yourself; left alone when something
    # else (an editor's preview, a script) started it.
    if abrir:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
