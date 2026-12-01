#!/bin/zsh
set -eu
app_dir="${0:A:h}"
if ! command -v python3 >/dev/null; then
  print -u2 'Python 3 est nécessaire pour lancer Orbite.'
  read -r '?Appuyez sur Entrée pour fermer…'
  exit 1
fi
if ! python3 "$app_dir/scripts/orbite-server.py"; then
  print -u2 'Impossible de lancer Orbite. Voir le message ci-dessus.'
  read -r '?Appuyez sur Entrée pour fermer…'
  exit 1
fi
