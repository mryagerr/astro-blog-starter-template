#!/usr/bin/env python3
"""Sort a Search Console page list before anyone decides what to do with it.

usage: gsc_triage.py EXPORT.zip|Table.csv [--ref origin/main]     (from the repository root)

Get the file in Search Console: Pages, click the reason, Export, CSV.

For every address: what it is, when Google last read it, and how much of that text is still
live. A low "same" means Google judged an older version. Then the listed articles are compared
with all the others, so that a cause is shown instead of guessed.
"""
import argparse
import csv
import difflib
import io
import math
import re
import statistics
import subprocess
import sys
import zipfile
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

FOLDER = "src/content/blog/"


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True).stdout


def read_export(path):
    if path.suffix == ".zip":
        with zipfile.ZipFile(path) as z:
            if "Table.csv" not in z.namelist():
                sys.exit(f"{path.name} has no Table.csv, only {z.namelist()}. Click the reason first, then export.")
            text = z.read("Table.csv").decode("utf-8-sig")
    else:
        text = path.read_text(encoding="utf-8-sig")
    rows = [r for r in csv.reader(io.StringIO(text)) if r and r[0].startswith("http")]
    return [(urlparse(r[0]).path, r[1] if len(r) > 1 else "") for r in rows]


def body(text):
    text = re.sub(r"\A---\n.*?\n---\n", "", text, flags=re.S)
    return re.sub(r"<!--.*?-->", "", text, flags=re.S)


def words(text):
    return re.findall(r"[a-z0-9’'%$.]+", body(text).lower())


def similarity(texts):
    """For each article, its most similar other article (TF-IDF cosine, prose only)."""
    counts = {s: Counter(w for w in words(re.sub(r"```.*?```", "", t, flags=re.S)) if len(w) > 2) for s, t in texts.items()}
    seen_in = Counter(w for c in counts.values() for w in c)
    vectors = {}
    for s, c in counts.items():
        v = {w: (1 + math.log(n)) * math.log(len(texts) / seen_in[w]) for w, n in c.items()}
        length = math.sqrt(sum(x * x for x in v.values())) or 1
        vectors[s] = {w: x / length for w, x in v.items()}
    return {s: max((sum(x * vectors[o].get(w, 0) for w, x in v.items()), o) for o in texts if o != s)
            for s, v in vectors.items()}


def redirect_target(path, rules):
    for line in rules.splitlines():
        parts = line.split()
        if len(parts) >= 2 and not line.startswith("#"):
            pattern = re.sub(r":\w+", "[^/]+", re.escape(parts[0]).replace(r"\:", ":")).replace(r"\*", ".*")
            if re.fullmatch(pattern, path):
                return parts[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("export", type=Path)
    parser.add_argument("--ref", default="origin/main", help="branch that is live (default: origin/main)")
    args = parser.parse_args()
    ref = args.ref
    files = [f for f in git("ls-tree", "-r", "--name-only", ref, FOLDER).split("\n") if re.search(r"\.mdx?$", f)]
    if not files:
        sys.exit(f"No articles at {ref}. Fetch it first, or pass --ref.")
    file_of = {re.sub(r"\.mdx?$", "", f.removeprefix(FOLDER)): f for f in files}
    live = {slug: git("show", f"{ref}:{f}") for slug, f in file_of.items()}
    rules = git("show", f"{ref}:public/_redirects")
    pages = git("ls-tree", "-r", "--name-only", ref, "src/pages/")
    closest = similarity(live)
    links_in = Counter(target for slug, text in live.items()
                       for target in set(re.findall(r"\]\((?:https://[^/)]+)?/article/([^/)#]+)", body(text))) if target != slug)
    facts = {slug: {
        "words": len(words(text)),
        "sources": len([u for u in re.findall(r"\]\((https?://[^)]+)\)", body(text)) if "lowhangingdata.com" not in u]),
        "links in": links_in[slug],
        "images": len(re.findall(r"!\[[^\]]*\]\(", body(text))),
        "closest": closest[slug][0],
    } for slug, text in live.items()}

    listed, other = [], []
    for path, crawled in read_export(args.export):
        slug = re.fullmatch(r"/article/([^/]+)/", path)
        if slug and slug[1] in live:
            listed.append((slug[1], crawled))
        elif target := redirect_target(path, rules):
            other.append((path, crawled, f"redirects to {target}: nothing to fix"))
        elif re.search(r"\.\w{2,4}$", path):
            other.append((path, crawled, "a file, not a page: nothing to fix"))
        elif f"src/pages{path.rstrip('/')}" in pages or path == "/":
            other.append((path, crawled, "a page outside the blog collection: read it by hand"))
        else:
            other.append((path, crawled, "not on the site any more"))

    print(f"{len(listed) + len(other)} addresses: {len(listed)} articles, {len(other)} others")
    for path, crawled, what in other:
        print(f"  {path}  (read {crawled or '?'})  {what}")
    print(f"\n{'article':52}{'read':>11}{'same':>6}{'words':>7}{'sources':>9}{'links in':>10}{'images':>8}  closest article")
    no_history = False
    for slug, crawled in listed:
        commit = git("rev-list", "-1", "--first-parent", f"--before={crawled}T23:59:59Z", ref).strip() if crawled else ""
        then = git("show", f"{commit}:{file_of[slug]}") if commit else ""
        same = f"{difflib.SequenceMatcher(None, words(then), words(live[slug]), autojunk=False).ratio():.0%}" if then else "?"
        no_history |= not then
        f = facts[slug]
        print(f"{slug[:51]:52}{crawled:>11}{same:>6}{f['words']:>7}{f['sources']:>9}{f['links in']:>10}{f['images']:>8}  "
              f"{f['closest']:.2f} {closest[slug][1]}")
    if no_history:
        print('"?" means that the history in this clone does not go back that far. Get it with: git fetch --unshallow')

    names = {slug for slug, _ in listed}
    rest = [f for slug, f in facts.items() if slug not in names]
    if listed and rest:
        print(f"\n{'median':12}{'listed':>10}{'others':>10}")
        for key in ("words", "sources", "links in", "images", "closest"):
            print(f"{key:12}{statistics.median(facts[s][key] for s in names):>10.4g}{statistics.median(f[key] for f in rest):>10.4g}")
        print(f"No outside source: {sum(facts[s]['sources'] == 0 for s in names)} of {len(names)} listed, "
              f"{sum(f['sources'] == 0 for f in rest)} of {len(rest)} others")


if __name__ == "__main__":
    main()
