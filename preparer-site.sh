#!/usr/bin/env bash
# Rassemble dans "site-en-ligne" uniquement les fichiers que les clientes doivent voir.
# Les agents, les réglages et les notes restent en dehors.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf site-en-ligne
mkdir site-en-ligne
cp -- *.html *.js *.css *.xml *.txt *.png *.ico *.jpg *.jpeg *.webmanifest _headers _redirects site-en-ligne/
cp -r css img produit site-en-ligne/
if [ -d medias ]; then cp -r medias site-en-ligne/; fi # fichiers d'essai
for f in index.html collection.html lives.html legal.html 404.html script.js style.css sitemap.xml robots.txt; do
  test -s "site-en-ligne/$f" || { echo "Fichier manquant : $f"; exit 1; }
done
node cloudflare/copier-medias.mjs site-en-ligne
echo "Site prêt : $(find site-en-ligne -type f | wc -l) fichiers"
