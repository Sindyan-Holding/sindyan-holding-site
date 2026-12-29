#!/usr/bin/env python3
"""Add link-preview (Open Graph / Twitter) tags to every page of the deployed Sindyan site.

Run by deploy-sindyan.sh on the copy in sindyan-site/ after it is synced from Draft 2, so the
generated pages in Draft 2 are never edited and rebuilds cannot wipe the tags.
Safe to run again: the block between the share-tags markers is replaced, not duplicated.

Usage: python3 share-tags.py <site folder>
"""
import html
import json
import os
import re
import sys

SITE = "https://www.sindyanholding.com"
IMAGE = SITE + "/assets/brand/og-image.png"
START, END = "<!-- share-tags -->", "<!-- /share-tags -->"


def attr(s):
    return html.escape(s or "", quote=True)


def main(root):
    copy = json.load(open(os.path.join(root, "assets/content/copy.json"), encoding="utf-8"))
    home_desc = re.sub(r"<[^>]+>", "", copy.get("hero", {}).get("subline", "")) or \
        "Companies grown with care and held with patience."
    pages = sorted(f for f in os.listdir(root) if f.endswith(".html"))
    for name in pages:
        path = os.path.join(root, name)
        s = open(path, encoding="utf-8").read()
        if "</head>" not in s:
            continue
        if 'http-equiv="refresh"' in s:          # redirect stubs (csr.html) are never shared
            continue
        s = re.sub(re.escape(START) + r".*?" + re.escape(END) + r"\n?", "", s, flags=re.S)
        t = re.search(r"<title>(.*?)</title>", s, re.S)
        title = html.unescape(t.group(1).strip()) if t else "Sindyan Holding"
        d = re.search(r'<meta name="description" content="([^"]*)"', s)
        desc = html.unescape(d.group(1)) if d else home_desc
        slug = "" if name == "index.html" else name[:-5]
        url = SITE + "/" + slug
        tags = [START]
        if not d:
            tags.append(f'<meta name="description" content="{attr(desc)}">')
        tags += [
            '<meta property="og:type" content="website">',
            '<meta property="og:site_name" content="Sindyan Holding">',
            f'<meta property="og:title" content="{attr(title)}">',
            f'<meta property="og:description" content="{attr(desc)}">',
            f'<meta property="og:url" content="{url}">',
            f'<meta property="og:image" content="{IMAGE}">',
            '<meta property="og:image:width" content="1200">',
            '<meta property="og:image:height" content="630">',
            '<meta property="og:image:alt" content="Sindyan Holding logo">',
            '<meta name="twitter:card" content="summary_large_image">',
            f'<meta name="twitter:title" content="{attr(title)}">',
            f'<meta name="twitter:description" content="{attr(desc)}">',
            f'<meta name="twitter:image" content="{IMAGE}">',
            '<link rel="apple-touch-icon" href="/assets/brand/sindyan-logo.png">',
            END,
        ]
        k = s.index("</head>")
        s = s[:k] + "\n".join(tags) + "\n" + s[k:]
        open(path, "w", encoding="utf-8").write(s)
        print(f"  share tags: {name} -> {url}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
