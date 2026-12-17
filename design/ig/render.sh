#!/bin/sh
# renderiza cada design/ig/html/*.html em design/saida/ig/*.png (1080x1350)
B="$(cd "$(dirname "$0")/../.." && pwd -W 2>/dev/null || pwd)"; mkdir -p "$B/design/saida/ig"
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"; P="${TMP:-/tmp}/cade-ig-perfil"
for f in "$B"/design/ig/html/*.html; do n=$(basename "$f" .html)
  "$CH" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$P" --virtual-time-budget=1500 --window-size=1080,1350 --screenshot="$B/design/saida/ig/$n.png" "file:///$f" >/dev/null 2>&1
done; ls "$B/design/saida/ig" | wc -l
