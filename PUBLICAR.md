# Publishing the portfolio to IONOS

How to push the local folder to the web space behind
**https://portfolio.jimenascurto.com** with one command, instead of copying
files by hand in the IONOS file manager.

> **This is the portfolio, and only the portfolio.**
> Argos (`argosdemoscopico.jimenascurto.com`) is a different project on a
> different machine, with its own key and its own deploy script. Nothing here
> touches it, and `deploy/publicar.sh` refuses to run if it is ever pointed at
> the Argos server by mistake.
>
> | | Portfolio (this repo) | Argos (Observatorio) |
> |---|---|---|
> | Address | `portfolio.jimenascurto.com` | `argosdemoscopico.jimenascurto.com` |
> | IONOS product | Shared web space | VPS S+ · `217.160.119.122` |
> | What it is | Static HTML/CSS/JS files | A Python service + a SQLite file |
> | How it is published | `bash deploy/publicar.sh` (this guide) | `bash despliegue/desplegar.sh`, in the other repo |
> | Credentials | Keychain: `portfolio-ionos` | Keychain: `observatorio-firma`, key `~/.ssh/observatorio_ionos` |
>
> They never share a command, a key or a host name. Keep it that way.

---

## The idea in one paragraph

Your site is just files. The IONOS web space is just a folder that a web server
reads. Copy-pasting is slow because *you* are doing the comparing: which file
changed, which is new, which folder it belongs in. `lftp` does that comparison
itself over SFTP — it looks at both sides, and uploads only what differs. The
first run takes a couple of minutes because everything is new; every run after
that takes seconds.

Nothing about your editing routine changes. `UPKEEP.md` still describes how to
add a project. This is only the last step: getting it onto the internet.

---

## One-time setup

You do steps 1–5 once. Ever.

### Step 1 — Install the uploader

```bash
brew install lftp
```

Check it landed:

```bash
lftp --version
```

### Step 2 — Get your SFTP credentials from IONOS

In the browser, not the terminal:

1. Log in at **ionos.es** → **Hosting** → your hosting package.
2. Find **SFTP & SSH** (sometimes under "Manage user" / "Usuarios SFTP").
3. Write down three things:
   - **Server / Host** — looks like `access-1234567890.webspace-host.com`
     (older packages show `home1234567890.1and1-data.host`).
   - **User** — looks like `u12345678` or `a1b2c3d4`.
   - **Password** — if you don't know it, set a new one there. Don't paste it
     into the terminal yet.

You also need to know **which folder on the web space is the portfolio**. In the
IONOS file manager, open the folder where your copy-pasted `index.html` lives
now and note the path. On most packages that is `/` when the domain points at
the root, or something like `/portfolio` when the subdomain points at a
subfolder. **Getting this wrong publishes your site into the wrong place**, so
check it before continuing.

### Step 3 — Put the password in the Keychain

So it is never written into a file in this repo:

```bash
security add-generic-password -s portfolio-ionos -a "u12345678" -w
```

Replace `u12345678` with your actual SFTP user. The command then asks for the
password twice, invisibly. That's it — macOS stores it, and the script reads it
from there.

To change it later, add `-U` to the same command.

### Step 4 — Write down the destination

```bash
cat > deploy/destino.conf <<'EOF'
SFTP_HOST=access-5021512701.webspace-host.com
SFTP_USER=su396472
REMOTE_DIR=/
EOF
```

Use your three real values from step 2. This file is listed in `.gitignore`, so
it stays on your Mac and never reaches GitHub. It contains no password.

### Step 5 — Say hello once, so the server is recognised

```bash
sftp su396472@access-5021512701.webspace-host.com
```

It will show a fingerprint and ask `Are you sure you want to continue
connecting?` — type `yes`, enter your password, and you are at an `sftp>`
prompt. While you are there, confirm you are looking at the right folder:

```
pwd
ls
```

You should see your current site — `index.html`, `css`, `images`, and so on. If
you don't, this is the moment to fix `REMOTE_DIR`. Then:

```
bye
```

This step matters for more than convenience: from now on your Mac knows what
that server's key looks like, and the upload will stop rather than proceed if it
ever changes.

---

## Publishing, every time

### From the admin

If the admin is already open (`python3 admin/servidor.py`), its **Publish** tab runs
exactly the commands below, with the same Keychain password and the same Argos guard:
**Rehearse (changes nothing)** first, read the list, then **Publish to IONOS**. The
output you would have seen in the terminal appears underneath. The checkbox next to the
buttons is `--limpiar`, and it carries the same warning as the section further down.

### From the terminal

Three commands, from the project folder.

```bash
cd /Users/jimenasanchezcurto/Desktop/GAD3/JimenaSCurto.github.io
```

**1. Rehearse.** Shows exactly what would be uploaded and writes nothing:

```bash
bash deploy/publicar.sh --ensayo
```

Read the list. On a normal day it should be the handful of files you actually
touched — a project page, `data/projects.json`, a new cover image. If it lists
hundreds of files and you only changed one, stop and find out why before going
on.

**2. Publish.**

```bash
bash deploy/publicar.sh
```

**3. Look at it.** Open https://portfolio.jimenascurto.com and reload past the
cache with **Cmd+Shift+R**. Images and CSS are the ones browsers hold on to
longest, so a plain refresh can show you yesterday's page.

And keep GitHub in step — this is separate, and still worth doing, because it is
your history and your way back:

```bash
git add -A
git commit -m "Short description of what changed"
git push
```

> Publishing and committing are two different acts. `git push` sends your
> history to GitHub; **IONOS never looks at GitHub**. `deploy/publicar.sh` sends
> the files to IONOS; **GitHub never sees that happen**. You can do either
> without the other. Do both, in whichever order you like.

---

## What gets uploaded, and what doesn't

Uploaded: `index.html`, `css/`, `js/`, `images/`, `data/`, `projects/` — the
site as a visitor needs it.

Deliberately left behind, because the live site doesn't need them and some of
them shouldn't be public at all:

| Not uploaded | Why |
|---|---|
| `admin/` | Your control panel and its local server. It runs on your Mac, against your local files, and answers nothing that isn't this Mac |
| `.git/` | The whole history of the repo, including anything ever deleted |
| `build/`, `raw/` | Image tooling and originals |
| `deploy/` | This script and your destination settings |
| `*.md` | `README.md`, `UPKEEP.md`, this file — notes to yourself |
| `.DS_Store` | Finder clutter |

If you ever *do* want one of these on the server, edit the `EXCLUDES` list near
the top of [deploy/publicar.sh](deploy/publicar.sh).

---

## When you delete or rename something

By default the script only adds and updates — it never deletes on the server. So
if you rename `projects/06-cartel.html` to `projects/06-poster.html`, the old
file stays live at its old address.

To make the server match your folder exactly:

```bash
bash deploy/publicar.sh --ensayo --limpiar   # read the deletion list first
bash deploy/publicar.sh --limpiar
```

**Always rehearse this one.** `--limpiar` deletes everything in `REMOTE_DIR`
that isn't in your local folder. If `REMOTE_DIR` is pointing somewhere broader
than the portfolio, that is exactly as bad as it sounds. The rehearsal prints
every deletion before any of them happen.

---

## When something goes wrong

| What you see | What it means |
|---|---|
| `No destination configured` | `deploy/destino.conf` is missing — step 4 |
| `No password in the Keychain` | Step 3, or `SFTP_USER` in the conf doesn't match the name you stored the password under |
| `Login failed: 530` / `Permission denied` | Wrong user or password. Reset it in the IONOS panel and redo step 3 with `-U` |
| `Host key verification failed` | The server's key changed. **Do not force it through.** Redo step 5 by hand and check IONOS hasn't moved your package |
| It uploads fine but the site looks unchanged | Cache. Cmd+Shift+R. If still stale, check `REMOTE_DIR` is really the folder the domain serves |
| Everything looks re-uploaded every run | Clock or timestamp drift between Mac and server. Harmless; add `--only-newer` to `OPCIONES` in the script if it bothers you |
| `command not found: lftp` | Step 1 |

A failed upload never leaves the site half-broken in any *interesting* way, but
it can leave it half-updated: if it stops partway, just run it again. It resumes
by comparing, so re-running is always safe.

---

## Appendix A — if your package includes SSH

Business-tier IONOS packages give you a real shell, and then `rsync` is faster
and doesn't need `lftp` at all. Test it:

```bash
ssh u12345678@access-1234567890.webspace-host.com
```

If you land at a prompt instead of being kicked out, you can use:

```bash
rsync -avz --dry-run \
  --exclude '.git/' --exclude '.claude/' --exclude 'deploy/' \
  --exclude 'build/' --exclude 'raw/' --exclude 'admin/' \
  --exclude '.DS_Store' --exclude '*.md' \
  ./ u12345678@access-1234567890.webspace-host.com:/
```

Drop `--dry-run` to do it for real, and add `--delete` for the equivalent of
`--limpiar`. Worth pairing with an SSH key (`ssh-keygen -t ed25519 -f
~/.ssh/portfolio_ionos` then `ssh-copy-id -i ~/.ssh/portfolio_ionos.pub …`) so
it stops asking for a password — **a new key, not the Argos one**.

## Appendix B — the option that removes this chore entirely

This repo is already a GitHub Pages site. You could point
`portfolio.jimenascurto.com` at GitHub instead of at the IONOS web space, and
then `git push` *is* publishing — no script, no SFTP, no second copy of
anything.

It takes two changes: a `CNAME` file in this folder containing
`portfolio.jimenascurto.com`, and a DNS record in the IONOS panel pointing that
subdomain at `jimenascurto.github.io` (a CNAME record, replacing today's A
record to `217.160.0.160`). Argos is unaffected — it is a separate subdomain
with its own A record.

The trade-off is that the files then live on GitHub's servers rather than in
your own web space, and the whole repo is public. Keeping IONOS, as this guide
does, keeps the hosting yours. Both are reasonable; the guide above assumes you
are keeping IONOS.
