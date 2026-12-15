#!/usr/bin/env bash
# Ignored Build Step Vercel: exit 0 = salta il deploy, exit 1 = build.
# I dati (CSV + locandine) arrivano a runtime da GitHub Pages, quindi un
# commit di soli dati non deve consumare un deploy Vercel (limite 100/giorno
# free). Qualsiasi altro file, diff incerto o commit con [deploy] nel
# messaggio (deploy raggruppato per SEO/anteprime) fa partire la build.
set -u

msg="$(git log -1 --pretty=%B 2>/dev/null || true)"
case "$msg" in *"[deploy]"*) echo "Commit [deploy]: build."; exit 1 ;; esac

base="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -z "$base" ] || ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  base="HEAD^"
fi
files="$(git diff --name-only "$base" HEAD 2>/dev/null)" || { echo "Diff incerto: build."; exit 1; }
[ -n "$files" ] || { echo "Nessun file nel diff: build."; exit 1; }

while IFS= read -r f; do
  case "$f" in
    web/data/*.csv|web/data/i18n/*|web/data/changelog.json|web/data/fonti.json|web/posters-src/*|web/public/posters/*) ;;
    *) echo "Cambia anche $f: build."; exit 1 ;;
  esac
done <<EOF
$files
EOF

echo "Solo dati (CSV/traduzioni/changelog/locandine): deploy Vercel saltato, dati da GitHub Pages."
exit 0
