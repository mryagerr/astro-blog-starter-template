#!/usr/bin/env python3
"""Check the built site: links, anchors, images, titles, sitemap and leaked notes.

usage: check_site.py [dist] [--site https://lowhangingdata.com]     (after: npx astro build)

Prints only problems, and exits with 1 if there are any.
"""
import argparse
import collections
import html
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

BUILT_ON_REQUEST = {"/search/", "/rss.xml"}      # server-rendered, so there is no file in dist


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids, self.links, self.images, self.h1 = set(), [], [], 0
        self.title = self.description = self.canonical = None
        self._in_title = False
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "a" and a.get("href"):
            self.links.append(html.unescape(a["href"]))
        elif tag == "img":
            self.images.append((a.get("src") or "", a.get("alt")))
        elif tag == "h1":
            self.h1 += 1
        elif tag == "title" and self.title is None:
            self._in_title = True
        elif tag == "meta" and a.get("name") == "description":
            self.description = a.get("content")
        elif tag == "link" and a.get("rel") == "canonical":
            self.canonical = a.get("href")

    def handle_data(self, data):
        if self._in_title:
            self.title = (self.title or "") + data

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("dist", nargs="?", type=Path, default=Path("dist"))
    parser.add_argument("--site", default="https://lowhangingdata.com")
    args = parser.parse_args()
    dist, site = args.dist, args.site.rstrip("/")
    texts = {"/" + f.relative_to(dist).as_posix().removesuffix("index.html"): f.read_text(encoding="utf-8")
             for f in dist.rglob("*.html")}
    if not texts:
        sys.exit(f"No pages in {dist}. Build first: npx astro build")
    pages = {path: Page(text) for path, text in texts.items()}
    problems = []

    def report(page, what, detail=""):
        problems.append(f"{page}: {what} {detail}".rstrip())

    internal = 0
    for path, page in pages.items():
        for link in page.links:
            target = link.removeprefix(site) or "/"
            if re.match(r"[a-z]+:|//", target):
                continue
            internal += 1
            where, _, anchor = target.partition("#")
            where = where.split("?")[0] or path
            if where not in pages and where not in BUILT_ON_REQUEST and not (dist / where.lstrip("/")).is_file():
                report(path, "links to a page that does not exist:", link)
            elif anchor and where in pages and anchor not in pages[where].ids:
                report(path, "links to a heading that does not exist:", link)
        for src, alt in page.images:
            if src.startswith("/") and not (dist / src.lstrip("/")).is_file():
                report(path, "image missing:", src)
            if alt is None:
                report(path, "image without alt text:", src)
        if path != "/404.html":
            if page.h1 != 1:
                report(path, f"has {page.h1} main headings")
            if not page.description:
                report(path, "has no description")
            if page.canonical and page.canonical != site + path:
                report(path, "canonical address differs:", page.canonical)
        if re.search(r"TODO\(\w+\)", texts[path]):
            report(path, "a TODO note reached the published page")
    for field in ("title", "description"):
        for value, count in collections.Counter(getattr(p, field) for p in pages.values()).items():
            if value and count > 1:
                report("site", f"{count} pages share the {field}:", value)

    sitemap = dist / "sitemap.xml"
    listed = re.findall(r"<loc>([^<]+)</loc>", sitemap.read_text(encoding="utf-8")) if sitemap.exists() else []
    for address in listed:
        if address.removeprefix(site) not in pages:
            report("sitemap", "lists a page that does not exist:", address)
    for path in pages:
        if path.endswith("/") and site + path not in listed:
            report("sitemap", "leaves out", path)

    print(f"{len(pages)} pages, {internal} internal links, {len(listed)} addresses in the sitemap")
    print("\n".join(problems) or "No problems found.")
    sys.exit(bool(problems))


if __name__ == "__main__":
    main()
