#!/bin/sh
# Run by Vercel on every publish: rebuild the pages from assets/content, then collect the public files.
set -e
cd "$(dirname "$0")"
node _lab/build-sectors.js
node _lab/build-pages.js
python3 _lab/round7_patch.py
node _lab/apply-fonts.js
rm -rf public
mkdir public
cp *.html lenis.min.js three.min.js public/
cp -R assets public/assets
python3 _lab/share-tags.py public
