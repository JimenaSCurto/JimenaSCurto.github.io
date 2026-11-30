#!/usr/bin/env python3
"""
Off the Record — fetch one artist's raw material into the local cache.

Network only. This script downloads; build/otr_analyse.py does the thinking.
Nothing it writes is published: everything lands in raw/, which .gitignore
already excludes, because the 30-second previews and the lyrics are other
people's property. Only the numbers derived from them in otr_analyse.py are
ever committed.

    python3 build/otr_fetch.py <slug>                 fetch everything missing
    python3 build/otr_fetch.py <slug> --dry-run       say what it would do
    python3 build/otr_fetch.py <slug> --pin "Wolf"    find an album's Deezer id

Why pinning exists: searching Deezer by album title is wrong for a third of
this discography. "Wolf" returns a 38-track "Wolf + Instrumentals", "Goblin"
returns an 18-track deluxe against a real 15, and "Bastard" is not on Deezer
at all. So each release carries a hand-checked `deezerAlbum` id in
data/off-the-record/<slug>.json, or null when the record simply is not there.

Sources, all free and keyless:
  Deezer      api.deezer.com      track list, duration, ISRC, 30s preview
  LRCLIB      lrclib.net          lyrics
  MusicBrainz musicbrainz.org     release-group style tags
"""

import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "data" / "off-the-record"
CACHE = RAIZ / "raw" / "off-the-record"

UA = "OffTheRecord/0.1 (static portfolio; one artist at a time)"
PAUSA = 0.34          # Deezer and LRCLIB are generous; MusicBrainz is not
PAUSA_MB = 1.1        # MusicBrainz asks for one request a second


# ── plumbing ──────────────────────────────────────────────────────────

def get(url, *, binary=False, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
    return raw if binary else json.loads(raw.decode("utf-8"))


def slugify(s):
    keep = [c.lower() if c.isalnum() else "-" for c in s]
    out = "".join(keep)
    while "--" in out:
        out = out.replace("--", "-")
    return out.strip("-")


# ── pinning ───────────────────────────────────────────────────────────

def pin(artist_name, title):
    """Print the candidate Deezer albums so a human can choose the right one."""
    q = urllib.parse.quote(f'artist:"{artist_name}" album:"{title}"')
    try:
        res = get(f"https://api.deezer.com/search/album?q={q}&limit=8")
    except Exception as e:                                   # noqa: BLE001
        print(f"  search failed: {e}")
        return
    data = res.get("data") or []
    if not data:
        print(f'  no Deezer album matches "{title}" — it may not be on streaming')
        return
    print(f'  candidates for "{title}":')
    print(f"    {'id':<12} {'tracks':>6}  title")
    for a in data:
        print(f"    {a['id']:<12} {a.get('nb_tracks', '?'):>6}  {a.get('title', '?')}")
    print("\n  Put the right id in data/off-the-record/<slug>.json as "
          '"deezerAlbum", or null if none of these is the record.')


# ── fetching ──────────────────────────────────────────────────────────

def fetch_tracks(album_id, dest):
    if dest.exists():
        return json.loads(dest.read_text("utf-8"))
    res = get(f"https://api.deezer.com/album/{album_id}/tracks?limit=100")
    rows = res.get("data") or []
    # The list endpoint omits bpm and gain; the per-track endpoint has them,
    # though Deezer's bpm is almost always 0 for this catalogue, which is why
    # tempo is computed from the audio instead.
    out = []
    for t in rows:
        out.append({
            "n": t.get("track_position"),
            "disc": t.get("disk_number"),
            "title": t.get("title"),
            "dur": t.get("duration"),
            "isrc": t.get("isrc"),
            "preview": t.get("preview"),
        })
        time.sleep(PAUSA / 3)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=1), "utf-8")
    return out


def fetch_preview(track, dest_dir):
    """Download one 30-second preview. Returns 'got' | 'have' | 'none'."""
    url = track.get("preview")
    key = track.get("isrc") or slugify(track.get("title") or "untitled")
    dest = dest_dir / f"{key}.mp3"
    if dest.exists() and dest.stat().st_size > 20000:
        return "have"
    if not url:
        return "none"
    try:
        blob = get(url, binary=True, timeout=40)
    except Exception:                                        # noqa: BLE001
        return "none"
    if len(blob) < 20000:
        return "none"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(blob)
    return "got"


def fetch_lyrics(artist_name, track, dest_dir):
    """LRCLIB, keyless. Returns 'got' | 'have' | 'none'."""
    key = track.get("isrc") or slugify(track.get("title") or "untitled")
    dest = dest_dir / f"{key}.txt"
    if dest.exists():
        return "have"
    q = urllib.parse.urlencode({
        "artist_name": artist_name,
        "track_name": track.get("title") or "",
    })
    try:
        res = get(f"https://lrclib.net/api/search?{q}")
    except Exception:                                        # noqa: BLE001
        return "none"
    best = ""
    want = track.get("dur") or 0
    for r in res or []:
        words = r.get("plainLyrics") or ""
        if len(words) < 200:
            continue
        # Prefer a hit whose duration is close to the track we actually have,
        # which is how a live version or a remix gets rejected.
        if want and r.get("duration") and abs(r["duration"] - want) > 12:
            continue
        best = words
        break
    if not best:
        return "none"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(best, "utf-8")
    return "got"


def fetch_tags(artist_name, title, dest):
    """MusicBrainz release-group tags: the only decent free genre source."""
    if dest.exists():
        return json.loads(dest.read_text("utf-8"))
    q = urllib.parse.quote(f'artist:"{artist_name}" AND release:"{title}"')
    try:
        res = get(f"https://musicbrainz.org/ws/2/release-group/?query={q}&fmt=json&limit=1")
    except Exception:                                        # noqa: BLE001
        return []
    groups = res.get("release-groups") or []
    tags = [t["name"] for t in (groups[0].get("tags") or [])] if groups else []
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(tags, ensure_ascii=False, indent=1), "utf-8")
    time.sleep(PAUSA_MB)
    return tags


# ── the run ───────────────────────────────────────────────────────────

def run(slug, dry):
    perfil = DATOS / f"{slug}.json"
    if not perfil.exists():
        sys.exit(f"No artist file at {perfil}")
    artist = json.loads(perfil.read_text("utf-8"))
    nombre = artist["name"]
    base = CACHE / slug

    releases = artist.get("releases") or []
    print(f"\n  {nombre} — {len(releases)} releases")
    print(f"  cache: {base}")
    if dry:
        print("  (dry run: nothing is written)\n")

    print(f"\n  {'release':<26} {'pinned':>10} {'tracks':>7}  {'audio':>12} {'lyrics':>12}")
    print(f"  {'-'*26} {'-'*10} {'-'*7}  {'-'*12} {'-'*12}")

    faltan = []
    for r in releases:
        titulo = r["title"]
        album_id = r.get("deezerAlbum")

        if album_id is None:
            if "deezerAlbum" not in r:
                faltan.append(titulo)
                estado = "NOT SET"
            else:
                estado = "none"
            print(f"  {titulo[:26]:<26} {estado:>10} {'-':>7}  {'-':>12} {'-':>12}")
            continue

        if dry:
            print(f"  {titulo[:26]:<26} {album_id:>10} {r.get('tracks','?'):>7}  "
                  f"{'would fetch':>12} {'would fetch':>12}")
            continue

        pistas = fetch_tracks(album_id, base / "tracks" / f"{slugify(titulo)}.json")

        # Refuse to proceed on a count mismatch: that is the deluxe-edition trap.
        esperado = r.get("tracks")
        if esperado and len(pistas) != esperado:
            print(f"  {titulo[:26]:<26} {album_id:>10} {len(pistas):>7}  "
                  f"MISMATCH: the file says {esperado}")
            print(f"\n  Stopping. Deezer album {album_id} has {len(pistas)} tracks but "
                  f'"{titulo}" is recorded as {esperado}.')
            print(f'  Re-pin it:  python3 build/otr_fetch.py {slug} --pin "{titulo}"')
            sys.exit(1)

        a_got = a_have = a_none = 0
        l_got = l_have = l_none = 0
        for t in pistas:
            r1 = fetch_preview(t, base / "audio")
            a_got += r1 == "got"; a_have += r1 == "have"; a_none += r1 == "none"
            r2 = fetch_lyrics(nombre, t, base / "lyrics")
            l_got += r2 == "got"; l_have += r2 == "have"; l_none += r2 == "none"
            time.sleep(PAUSA)

        fetch_tags(nombre, titulo, base / "tags" / f"{slugify(titulo)}.json")

        print(f"  {titulo[:26]:<26} {album_id:>10} {len(pistas):>7}  "
              f"{f'{a_got+a_have}/{len(pistas)}':>12} {f'{l_got+l_have}/{len(pistas)}':>12}")

    if faltan:
        print(f"\n  {len(faltan)} release(s) have no deezerAlbum field yet:")
        for t in faltan:
            print(f'    python3 build/otr_fetch.py {slug} --pin "{t}"')
    print()


def main():
    ap = argparse.ArgumentParser(description="Fetch one artist's raw material.")
    ap.add_argument("slug")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--pin", metavar="TITLE",
                    help="find the Deezer album id for one release")
    a = ap.parse_args()

    if a.pin:
        perfil = DATOS / f"{a.slug}.json"
        if not perfil.exists():
            sys.exit(f"No artist file at {perfil}")
        nombre = json.loads(perfil.read_text("utf-8"))["name"]
        print()
        pin(nombre, a.pin)
        print()
        return

    run(a.slug, a.dry_run)


if __name__ == "__main__":
    main()
