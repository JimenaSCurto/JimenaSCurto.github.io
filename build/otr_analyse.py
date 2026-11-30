#!/usr/bin/env python3
"""
Off the Record — turn one artist's cached material into the page's data file.

Pure local compute, no network. build/otr_fetch.py does the downloading.

    python3 build/otr_analyse.py <slug>
    python3 build/otr_analyse.py <slug> --no-lyrics     audio and metadata only
    python3 build/otr_analyse.py <slug> --topics 6      how many themes to look for

Reads   raw/off-the-record/<slug>/{tracks,audio,lyrics,tags}/
Writes  data/off-the-record/<slug>-tracks.json

The lyrics themselves never leave raw/. They are copyrighted; the numbers
derived from them are not the work and are what the page actually needs.

Two honesty rules run through this file:
  · a measurement that could not be taken is null, never zero, and every
    aggregate carries the n it was computed from;
  · every computed block names the method that produced it, so the page can
    say where a number came from.
"""

import argparse
import json
import math
import re
import sys
import warnings
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "data" / "off-the-record"
CACHE = RAIZ / "raw" / "off-the-record"

SR = 22050
VENTANA_TTR = 60        # tokens per window: raw type-token ratio is length-biased
PARADAS = RAIZ / "build" / "otr_stopwords.txt"


def stopwords():
    """Vocal filler, transcription markers, and slurs.

    The third group matters: this artist's early records use racial and
    homophobic slurs heavily, and an unfiltered topic model would print one as
    a theme heading on a portfolio page. Filtering what the model may NAME a
    theme is not pretending the words are absent; the page can still report
    that the early work is saturated with them, in prose that frames it."""
    if not PARADAS.exists():
        return []
    return [l.strip() for l in PARADAS.read_text("utf-8").splitlines()
            if l.strip() and not l.startswith("#")]


def slugify(s):
    out = "".join(c.lower() if c.isalnum() else "-" for c in s)
    while "--" in out:
        out = out.replace("--", "-")
    return out.strip("-")


# ── audio ─────────────────────────────────────────────────────────────

def audio_features(mp3, cache_dir):
    """librosa over one 30-second preview. Cached: this is the slow part."""
    import librosa

    key = mp3.stem
    cached = cache_dir / f"{key}.json"
    if cached.exists():
        return json.loads(cached.read_text("utf-8"))

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            y, sr = librosa.load(str(mp3), sr=SR, mono=True)
    except Exception as e:                                   # noqa: BLE001
        print(f"    could not decode {mp3.name}: {e}")
        return None
    if y.size < sr:                       # under a second of audio is not a track
        return None

    tempo_raw, beats = librosa.beat.beat_track(y=y, sr=sr)
    tempo_raw = float(tempo_raw if not hasattr(tempo_raw, "__len__") else tempo_raw[0])

    # How steady was the grid it found? The share of beat gaps within 12% of
    # the median gap. A steady loop scores near 1; a rubato or beatless
    # passage scores low, and the page should decline to print a number.
    conf = None
    if beats is not None and len(beats) > 4:
        import numpy as _np
        gaps = _np.diff(librosa.frames_to_time(beats, sr=sr))
        if gaps.size:
            med = float(_np.median(gaps))
            conf = round(float((abs(gaps - med) <= med * 0.12).mean()), 2) if med else None

    # librosa reliably doubles or halves hip-hop tempos. Keep the raw value and
    # also fold it into the range a listener would actually count in, so the
    # page can plot the sane one without the original being lost.
    tempo = tempo_raw
    while tempo >= 150:
        tempo /= 2
    while tempo and tempo < 60:
        tempo *= 2

    rms = float(librosa.feature.rms(y=y).mean())
    centroid = float(librosa.feature.spectral_centroid(y=y, sr=sr).mean())
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr).mean(axis=1)
    NOTAS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

    out = {
        "tempo": round(tempo, 1),
        "tempoRaw": round(tempo_raw, 1),
        # RMS is amplitude, so it carries the master's loudness as well as the
        # performance. Fine for comparing tracks inside one record, shakier
        # across fifteen years of changing mastering. The page says so.
        # Raw mean RMS. Deliberately NOT squashed into 0-1 here: a fixed
        # multiplier clipped three quarters of this catalogue at the ceiling.
        # It is normalised against the artist's own range once the whole
        # corpus is known, which also makes the claim the honest one:
        # loud *for Tyler*, not loud in the abstract.
        "rms": round(rms, 5),
        "tempoConfidence": conf,
        "brightness": round(min(1.0, centroid / 5000.0), 3),
        "key": NOTAS[int(chroma.argmax())],
    }
    cache_dir.mkdir(parents=True, exist_ok=True)
    cached.write_text(json.dumps(out), "utf-8")
    return out


# ── words ─────────────────────────────────────────────────────────────

PALABRA = re.compile(r"[a-z']+")


def limpiar(texto):
    """Strip the scaffolding LRCLIB leaves in: [Chorus], (x2), and so on."""
    t = re.sub(r"\[[^\]]*\]", " ", texto)
    t = re.sub(r"\((?:x\d+|repeat[^)]*)\)", " ", t, flags=re.I)
    return t


def mtld(fichas, umbral=0.72):
    """McCarthy & Jarvis. Length-robust, which raw TTR is not: this artist's
    tracks run from 14 seconds to five minutes, so a TTR chart would really be
    a song-length chart wearing a disguise."""
    def pasada(seq):
        factores, tipos, n = 0.0, set(), 0
        for w in seq:
            tipos.add(w); n += 1
            if n and len(tipos) / n <= umbral:
                factores += 1; tipos, n = set(), 0
        if n:
            factores += (1 - len(tipos) / n) / (1 - umbral)
        return len(seq) / factores if factores else None
    a, b = pasada(fichas), pasada(fichas[::-1])
    return round((a + b) / 2, 1) if a and b else None


def auto_repeticion(fichas, n=4):
    """1 - (unique n-grams / total). Measures hooks and choruses directly,
    which is a musical fact rather than a borrowed literary one."""
    if len(fichas) < n + 4:
        return None
    grams = [tuple(fichas[i:i + n]) for i in range(len(fichas) - n + 1)]
    return round(1 - len(set(grams)) / len(grams), 3)


def vocabulary(texto):
    lineas = [l.strip() for l in limpiar(texto).split("\n") if l.strip()]
    fichas = PALABRA.findall(limpiar(texto).lower())
    if len(fichas) < 40:
        return None
    # Windowed TTR: compare like with like, whatever the song's length.
    ventanas = [fichas[i:i + VENTANA_TTR]
                for i in range(0, len(fichas) - VENTANA_TTR + 1, VENTANA_TTR)]
    ttr = (sum(len(set(v)) / len(v) for v in ventanas) / len(ventanas)
           if ventanas else len(set(fichas)) / len(fichas))
    cuenta = Counter(fichas)
    repetido = sum(c for _, c in cuenta.most_common(10)) / len(fichas)
    return {
        "ttr": round(ttr, 3),
        "mtld": mtld(fichas) if len(fichas) >= 50 else None,
        "repeat": round(repetido, 3),
        "selfRepeat": auto_repeticion(fichas),
        "words": len(fichas),
        "lineLen": round(sum(len(PALABRA.findall(l.lower())) for l in lineas)
                         / max(len(lineas), 1), 2),
    }


def valence(texto, vader):
    if vader is None:
        return None
    lineas = [l.strip() for l in limpiar(texto).split("\n") if l.strip()]
    if not lineas:
        return None
    # Line by line rather than whole-song: VADER's rules are built for
    # sentence-length input and a 2000-character blob flattens to nothing.
    puntos = [vader.polarity_scores(l)["compound"] for l in lineas]
    return round(sum(puntos) / len(puntos), 3)


PARADAS_SET = set()
MINUSCULAS = set()     # every word seen lowercase anywhere in this artist


def entities(texto, nlp):
    if nlp is None:
        return None
    doc = nlp(limpiar(texto)[:6000])
    quiere = {"PERSON", "GPE", "LOC", "ORG", "PRODUCT", "WORK_OF_ART", "FAC"}
    vistos = []
    for e in doc.ents:
        if e.label_ not in quiere:
            continue
        t = e.text.strip()
        # spaCy reads a line break as a space, so it happily welds the last
        # word of one line to the first of the next. That is never a name,
        # and it is also how a slur got back into the output: the check
        # below tests every word, not just the whole string.
        if "\n" in t or len(t) < 3 or len(t) > 32:
            continue
        partes = [w.strip("'\u2019.,!?\"").lower() for w in t.split()]
        if any(w in PARADAS_SET for w in partes if w):
            continue
        # A real name is capitalised in the source. spaCy tags plenty of
        # lowercase slang as a person or a place, and on lyrics that is
        # noise rather than a finding.
        if not t[0].isupper():
            continue
        bajo = t.lower()
        if bajo in PARADAS_SET:
            continue
        # Transcribers capitalise the first word of every line, so "Down" and
        # "Time" arrive looking like proper nouns. If the same word appears
        # lowercase somewhere else in this artist's own corpus, the capital
        # was the line break talking, not a name. Multi-word entities are
        # exempt: "Golf Wang" is never an accident.
        if " " not in t and bajo in MINUSCULAS:
            continue
        vistos.append((t, e.label_))
    orden = Counter(vistos).most_common(8)
    return [{"name": n, "kind": k, "n": c} for (n, k), c in orden]


# ── the run ───────────────────────────────────────────────────────────

def cargar(slug):
    perfil = DATOS / f"{slug}.json"
    if not perfil.exists():
        sys.exit(f"No artist file at {perfil}")
    return json.loads(perfil.read_text("utf-8"))


def run(slug, topics, con_letras):
    artist = cargar(slug)
    base = CACHE / slug
    if not base.exists():
        sys.exit(f"No cache at {base}. Run build/otr_fetch.py {slug} first.")

    global PARADAS_SET
    PARADAS_SET = set(stopwords())
    vader = nlp = None
    if con_letras:
        try:
            from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
            vader = SentimentIntensityAnalyzer()
        except ImportError:
            print("  vaderSentiment missing: no tone reading")
        try:
            import spacy
            nlp = spacy.load("en_core_web_sm")
        except Exception:                                    # noqa: BLE001
            print("  spaCy / en_core_web_sm missing: no named entities")

    albums, corpus, corpus_ref = {}, [], []

    print(f"\n  {artist['name']}")
    print(f"\n  {'release':<26} {'tracks':>6} {'audio':>7} {'lyrics':>7}")
    print(f"  {'-'*26} {'-'*6} {'-'*7} {'-'*7}")

    for r in artist.get("releases", []):
        titulo = r["title"]
        aid = r.get("deezerAlbum")
        pistas_f = base / "tracks" / f"{slugify(titulo)}.json"
        if aid is None or not pistas_f.exists():
            albums[titulo] = {
                "deezerAlbum": aid, "year": r["year"], "date": r["date"],
                "kind": r["kind"], "color": r["color"], "tags": [],
                "n": {"audio": 0, "lyrics": 0}, "mean": {}, "tracks": [],
                "absent": "not on streaming" if aid is None else "not fetched",
            }
            print(f"  {titulo[:26]:<26} {'-':>6} {'-':>7} {'-':>7}")
            continue

        pistas = json.loads(pistas_f.read_text("utf-8"))
        tags_f = base / "tags" / f"{slugify(titulo)}.json"
        tags = json.loads(tags_f.read_text("utf-8")) if tags_f.exists() else []

        filas, n_audio, n_letra = [], 0, 0
        for t in pistas:
            key = t.get("isrc") or slugify(t.get("title") or "untitled")
            fila = {"n": t.get("n"), "title": t.get("title"), "dur": t.get("dur"),
                    "isrc": t.get("isrc")}

            mp3 = base / "audio" / f"{key}.mp3"
            af = audio_features(mp3, base / "features") if mp3.exists() else None
            if af:
                fila.update(af); n_audio += 1
            else:
                fila.update({"tempo": None, "rms": None, "energy": None,
                             "brightness": None, "key": None,
                             "tempoConfidence": None})

            letra_f = base / "lyrics" / f"{key}.txt"
            if con_letras and letra_f.exists():
                texto = letra_f.read_text("utf-8")
                voc = vocabulary(texto)
                if voc:
                    fila.update(voc)
                    fila["valence"] = valence(texto, vader)
                    fila["_texto"] = texto          # named in the second pass
                    corpus.append(limpiar(texto))
                    corpus_ref.append((titulo, len(filas)))
                    n_letra += 1
            fila.setdefault("valence", None)
            fila.setdefault("ttr", None)
            filas.append(fila)

        albums[titulo] = {
            "deezerAlbum": aid, "year": r["year"], "date": r["date"],
            "kind": r["kind"], "color": r["color"], "tags": tags,
            "n": {"audio": n_audio, "lyrics": n_letra},
            "mean": {}, "tracks": filas,
        }
        print(f"  {titulo[:26]:<26} {len(filas):>6} {n_audio:>7} {n_letra:>7}")

    # Second pass: the lowercase vocabulary has to be complete before any
    # entity can be judged, so naming waits until every lyric is read.
    if nlp is not None:
        for a in albums.values():
            for t in a["tracks"]:
                for w in PALABRA.findall(limpiar(t.get("_texto", "")).replace("\n", " ")):
                    pass
        for a in albums.values():
            for t in a["tracks"]:
                texto = t.get("_texto")
                if not texto:
                    continue
                for linea in limpiar(texto).split("\n"):
                    for w in PALABRA.findall(linea[1:].lower()):
                        MINUSCULAS.add(w)
        for a in albums.values():
            for t in a["tracks"]:
                texto = t.pop("_texto", None)
                t["names"] = entities(texto, nlp) if texto else None
    else:
        for a in albums.values():
            for t in a["tracks"]:
                t.pop("_texto", None)
                t.setdefault("names", None)

    normalizar_energia(albums)

    temas = []
    if corpus and len(corpus) >= 8:
        temas = modelar_temas(corpus, corpus_ref, albums, topics)

    for a in albums.values():
        a["mean"] = promedios(a["tracks"])
        if a["tracks"]:
            a["themeWeights"] = promedio_temas(a["tracks"], len(temas))

    salida = {
        "slug": slug,
        "name": artist["name"],
        "generated": __import__("datetime").date.today().isoformat(),
        "_method": {
            "audio": (f"librosa {__import__('librosa').__version__} on Deezer's "
                      f"30-second previews at {SR} Hz. Tempo from beat_track, folded "
                      "into 60-150 BPM because librosa doubles and halves hip-hop; "
                      "the unfolded value is kept as tempoRaw. Energy is mean RMS, "
                      "so it carries mastering loudness as well as performance. "
                      "Brightness is mean spectral centroid over 5000 Hz. Energy is mean "
                      "RMS mapped onto this artist's own 5th-95th percentile, so it "
                      "reads as loud for Tyler rather than loud in the abstract, and "
                      "carries the master's loudness as well as the performance."),
            "lyrics": ("LRCLIB, cached locally and never published. Tone is "
                       "vaderSentiment per line, averaged. Vocabulary is type-token "
                       f"ratio over {VENTANA_TTR}-token windows. Themes are "
                       "TF-IDF + NMF fitted across the whole discography at once, so "
                       "a theme means the same thing on every record."),
            "caveat": ("Thirty seconds is not a song: the audio figures describe the "
                       "preview, which is usually the opening, not the whole track."),
        },
        "themes": temas,
        "albums": albums,
    }
    destino = DATOS / f"{slug}-tracks.json"
    destino.write_text(json.dumps(salida, ensure_ascii=False,
                                  separators=(",", ":")) + "\n", "utf-8")
    kb = destino.stat().st_size / 1024
    print(f"\n  wrote {destino.relative_to(RAIZ)}  ({kb:.0f} KB, "
          f"{len(temas)} themes)\n")


def normalizar_energia(albums):
    """Map raw RMS onto 0-1 against this artist's own 5th-95th percentile.

    A fixed multiplier clipped 74% of this catalogue at 1.0, which is a chart
    of nothing. Scaling to the artist's own spread means a bar says "loud for
    Tyler", which is both readable and the more defensible claim."""
    todos = sorted(t["rms"] for a in albums.values() for t in a["tracks"]
                   if t.get("rms") is not None)
    if len(todos) < 8:
        return
    lo = todos[int(len(todos) * 0.05)]
    hi = todos[int(len(todos) * 0.95)]
    rango = (hi - lo) or 1.0
    for a in albums.values():
        for t in a["tracks"]:
            r = t.get("rms")
            t["energy"] = (None if r is None
                           else round(max(0.0, min(1.0, (r - lo) / rango)), 3))


def modelar_temas(corpus, ref, albums, k):
    """TF-IDF + NMF over the whole discography, so themes are comparable."""
    from sklearn.decomposition import NMF
    from sklearn.feature_extraction.text import TfidfVectorizer

    from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
    paradas = sorted(set(ENGLISH_STOP_WORDS) | set(stopwords()))
    # sublinear_tf matters here: a chorus repeats a word forty times, and
    # without log scaling the model learns hooks instead of subjects.
    vec = TfidfVectorizer(max_df=0.5, min_df=3, stop_words=paradas,
                          sublinear_tf=True, token_pattern=r"[a-z']{2,}",
                          max_features=4000, ngram_range=(1, 2))
    X = vec.fit_transform(corpus)
    k = max(2, min(k, X.shape[0] - 1))
    nmf = NMF(n_components=k, init="nndsvda", random_state=0, max_iter=600)
    W = nmf.fit_transform(X)
    H = nmf.components_
    nombres = vec.get_feature_names_out()

    temas = []
    for i, fila in enumerate(H):
        top = [nombres[j] for j in fila.argsort()[::-1][:8]]
        temas.append({"id": i, "terms": top, "label": " / ".join(top[:3])})

    for (titulo, idx), pesos in zip(ref, W):
        total = float(pesos.sum()) or 1.0
        albums[titulo]["tracks"][idx]["themeWeights"] = [
            round(float(p) / total, 3) for p in pesos]
    return temas


def promedios(filas):
    out = {}
    for campo in ("tempo", "energy", "brightness", "valence", "ttr", "mtld",
                  "repeat", "selfRepeat", "dur"):
        vals = [f[campo] for f in filas if f.get(campo) is not None]
        out[campo] = round(sum(vals) / len(vals), 3) if vals else None
    return out


def promedio_temas(filas, k):
    if not k:
        return []
    con = [f["themeWeights"] for f in filas if f.get("themeWeights")]
    if not con:
        return []
    return [round(sum(c[i] for c in con) / len(con), 3) for i in range(k)]


def main():
    ap = argparse.ArgumentParser(description="Analyse one artist's cache.")
    ap.add_argument("slug")
    ap.add_argument("--topics", type=int, default=5)
    ap.add_argument("--no-lyrics", action="store_true")
    a = ap.parse_args()
    run(a.slug, a.topics, not a.no_lyrics)


if __name__ == "__main__":
    main()
