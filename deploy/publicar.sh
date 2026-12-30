#!/usr/bin/env bash
#
# Publish the portfolio to the IONOS web space behind portfolio.jimenascurto.com
#
# This script belongs to the PORTFOLIO only. It has nothing to do with Argos
# (argosdemoscopico.jimenascurto.com), which lives on a different machine,
# uses a different key and is deployed with its own script. The guard below
# refuses to run if it is ever pointed at the Argos VPS.
#
#   bash deploy/publicar.sh              # upload changed files
#   bash deploy/publicar.sh --ensayo     # show what would happen, change nothing
#   bash deploy/publicar.sh --limpiar    # also delete remote files that no longer exist here
#
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RAIZ"

CONF="$RAIZ/deploy/destino.conf"
ARGOS_IP="217.160.119.122"   # NOT this project. Never.

ENSAYO=0
LIMPIAR=0
for arg in "$@"; do
  case "$arg" in
    --ensayo|--dry-run) ENSAYO=1 ;;
    --limpiar|--delete) LIMPIAR=1 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

# ---------------------------------------------------------------- destination
if [[ ! -f "$CONF" ]]; then
  cat >&2 <<EOF
No destination configured.

Create $CONF with the three values from the IONOS Cloud Panel:

  SFTP_HOST=access-XXXXXXXXX.webspace-host.com
  SFTP_USER=uXXXXXXXX
  REMOTE_DIR=/

See PUBLICAR.md, step 2.
EOF
  exit 1
fi

# shellcheck disable=SC1090
source "$CONF"
: "${SFTP_HOST:?SFTP_HOST missing in destino.conf}"
: "${SFTP_USER:?SFTP_USER missing in destino.conf}"
: "${REMOTE_DIR:?REMOTE_DIR missing in destino.conf}"

if [[ "$SFTP_HOST" == "$ARGOS_IP" || "$SFTP_HOST" == *argosdemoscopico* || "$SFTP_HOST" == *observatorio* ]]; then
  echo "REFUSING: $SFTP_HOST is the Argos server. This script publishes the portfolio only." >&2
  exit 1
fi

# ------------------------------------------------------------------ password
if ! CLAVE="$(security find-generic-password -s portfolio-ionos -a "$SFTP_USER" -w 2>/dev/null)"; then
  cat >&2 <<EOF
No password in the Keychain for $SFTP_USER.

Store it once (it will be asked for interactively, not typed into this window):

  security add-generic-password -s portfolio-ionos -a "$SFTP_USER" -w

See PUBLICAR.md, step 3.
EOF
  exit 1
fi

# ------------------------------------------------------------------ excludes
# Everything the live site does not need: source control, notes, tooling and
# the local-only admin console.
EXCLUDES=(
  --exclude-glob '.git/'
  --exclude-glob '.github/'
  --exclude-glob '.claude/'
  --exclude-glob '.agents/'
  --exclude-glob '.codex/'
  --exclude-glob '.impeccable/'
  --exclude-glob 'deploy/'
  --exclude-glob 'build/'
  --exclude-glob 'admin/'
  --exclude-glob 'raw/'
  --exclude-glob '.DS_Store'
  --exclude-glob '.gitignore'
  --exclude-glob '*.md'
)

# A note on what is NOT excluded, because it looks like tooling and is not:
#   assets/fonts/   the site's own typefaces. The two Reading Spanish Politics
#                   pages are unreadable without them, so they must go up.
#   data/           every page's content, including data/spain/, which is the
#                   whole of what the surveys reading knows.

# ------------------------------------------------------- local-only projects
# A project with "local": true in data/projects.json stays on this Mac. The
# gallery already refuses to draw its card anywhere but here; this makes the
# other half true as well, so the page is not reachable by typing its URL.
# Everything a local-only project owns by name goes on the exclude list:
# its page, its topic manifest, its topic stylesheet and its own images.
#
# Not uploading is NOT the same as not being there. A project that was public
# before it was marked local is still sitting on the web space, and a mirror
# that merely skips it leaves it reachable by anyone who types its URL. So
# every local-only slug is also DELETED from the server on each publish.
LOCALES=()
# Notes and guides are excluded from the upload, but an exclusion only stops
# the NEXT copy going up: anything published before the rule existed is still
# sitting there. These are taken down on every publish for the same reason.
BORRAR=(UPKEEP.md PUBLICAR.md README.md DESIGN.md PRODUCT.md .gitignore)

if command -v python3 >/dev/null 2>&1; then
  # One line per thing a local-only project owns: its slug-named files, found
  # on disk, plus anything listed in "localPaths" on its row for the files
  # that do not follow the slug convention.
  while IFS= read -r ruta; do
    [[ -z "$ruta" ]] && continue
    case "$ruta" in
      SLUG:*) LOCALES+=("${ruta#SLUG:}") ;;
      *)      EXCLUDES+=(--exclude-glob "$ruta")
              EXCLUDES+=(--exclude-glob "${ruta%/}/*")
              BORRAR+=("${ruta%/}") ;;
    esac
  done < <(python3 -c '
import json, os, sys, glob
raiz = sys.argv[2]
try:
    filas = json.load(open(sys.argv[1], encoding="utf-8"))
except Exception:
    sys.exit(0)
verdad = {True, 1, "true", "1", "yes"}
for p in filas:
    if not isinstance(p, dict) or p.get("local") not in verdad:
        continue
    s = p.get("slug")
    if s:
        print("SLUG:" + s)
        for pat in (f"projects/{s}.html", f"projects/{s}-*.html",
                    f"data/topics/{s}.json", f"css/topics/{s}.css",
                    f"images/{s}-*", f"js/{s}*.js"):
            for hit in sorted(glob.glob(os.path.join(raiz, pat))):
                print(os.path.relpath(hit, raiz))
    for x in p.get("localPaths") or []:
        print(x.rstrip("/"))
' "$RAIZ/data/projects.json" "$RAIZ")
else
  echo "WARNING: no python3, so local-only projects cannot be checked." >&2
  echo "         Everything in this folder will be uploaded." >&2
fi

OPCIONES=(--reverse --verbose --parallel=4 "${EXCLUDES[@]}")
[[ $LIMPIAR -eq 1 ]] && OPCIONES+=(--delete)
[[ $ENSAYO  -eq 1 ]] && OPCIONES+=(--dry-run)

# ------------------------------------------------------------------- upload
# The password goes in a 0600 file read by lftp, never on a command line where
# any other process on the Mac could read it out of the process list.
GUION="$(mktemp -t publicar)"
chmod 600 "$GUION"
trap 'rm -f "$GUION"' EXIT
# lftp needs these quoted for ITS parser, not for bash's. printf %q escapes
# glob characters (*.md becomes \*.md), which lftp then reads as a literal
# asterisk: that silently disabled every --exclude-glob containing a star,
# which is why .md files and whole directories kept going up. Single quotes
# protect the value without touching the glob.
lq() { printf "'%s'" "${1//\'/\'\\\'\'}"; }

{
  echo "set sftp:auto-confirm no"
  echo "set net:max-retries 3"
  echo "open -u ${SFTP_USER},${CLAVE} sftp://${SFTP_HOST}"
  printf 'mirror'
  for o in "${OPCIONES[@]}"; do printf ' %s' "$(lq "$o")"; done
  printf ' %s %s\n' "$(lq "$RAIZ")" "$(lq "$REMOTE_DIR")"
  # Take down anything a local-only project left on the server from a
  # publish made before it was marked local. -f so a file that was never
  # there is not an error.
  if [[ $ENSAYO -eq 0 ]]; then
    for f in "${BORRAR[@]}"; do
      printf 'rm -f %s\n' "$(lq "${REMOTE_DIR%/}/$f")"
    done
  fi
  echo "bye"
} > "$GUION"

echo "→ ${SFTP_USER}@${SFTP_HOST}:${REMOTE_DIR}"
[[ $ENSAYO  -eq 1 ]] && echo "  (rehearsal — nothing will be written)"
[[ $LIMPIAR -eq 1 ]] && echo "  (with --limpiar — remote files missing here WILL be deleted)"
if [[ ${#LOCALES[@]} -gt 0 ]]; then
  echo "  (local only, NOT uploaded: ${LOCALES[*]})"
  if [[ $ENSAYO -eq 0 ]]; then
    echo "  (and removed from the server: ${#BORRAR[@]} files)"
  fi
fi
echo

# lftp echoes the whole sftp:// URL it is working on, password included, for
# every file it touches. The password belongs in the Keychain and in the 0600
# script above, not in a terminal scrollback or in anything pasted from it.
lftp -f "$GUION" 2>&1 | sed -e "s|//${SFTP_USER}:[^@]*@|//${SFTP_USER}:***@|g"

echo
if [[ $ENSAYO -eq 1 ]]; then
  echo "Rehearsal finished. Nothing changed. Run without --ensayo to publish."
else
  echo "Published. Check https://portfolio.jimenascurto.com (Cmd+Shift+R to skip the cache)."
fi
