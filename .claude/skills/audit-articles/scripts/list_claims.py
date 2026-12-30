#!/usr/bin/env python3
"""List the sentences in an article that are most likely to need checking.

usage: list_claims.py ARTICLE.md [ARTICLE.md ...] [--unsourced]

Prints one line per sentence that holds a number, a count, an absolute, a statement about how
software behaves or an appeal to authority, with its line number and what backs it up:
  source  an outside link in the same paragraph (next to it, for tables and samples)
  site    only a link to another article on this site
  -       nothing
Of program code it reads only the comments (use run_blocks.py for the rest). Sample reports in
plain fences are included.

It is a start, not the full list. Of 151 sentences that earlier correction passes had changed,
it lists 66. The others say in plain words how something works or what someone did, so read
the article sentence by sentence as well.
"""
import argparse
import re
from pathlib import Path

WORD = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve"
THINGS = "steps?|stages?|ways?|reasons?|questions?|patterns?|causes?|rules?|levels?|roles?|types?|parts?|rows?|columns?|people|persons?"
KINDS = [
    ("number", re.compile(r"(?<![\w.])[$€£~]?\d[\d,]*(?:\.\d+)?(?:\s?(?:%|x\b|×|percent\b))?")),
    ("share", re.compile(rf"\b(?:{WORD})(?: \w+)? (?:in|out of|of) (?:every )?(?:{WORD}|hundred)\b|\bhalf\b|"
                         r"\b(?:a|one|two|three)[- ](?:third|quarter|fifth|tenth)s?\b|\bmajority\b|\btwice\b|\bdoubled?\b|\btripled?\b", re.I)),
    ("count", re.compile(rf"\b(?:{WORD}) (?:{THINGS})\b|^(?:{WORD})[.,]", re.I)),
    ("absolute", re.compile(r"\b(?:always|never|nobody|no one|everyone|everybody|impossible|inevitably|guaranteed?|"
                            r"only|entirely|completely|nothing|none|must|cannot|can't|"
                            r"most (?:\w+ )?(?:organi[sz]ations|companies|teams|analysts|people|stakeholders|executives|dashboards|projects))\b", re.I)),
    ("behavior", re.compile(r"\b(?:identical(?:ly)?|(?:in)?compatible|equivalent|interchangeable|drop-in|zero-copy|silently|automatically|by default|"
                            r"no (?:errors?|warnings?|copy|copies|server|setup)|without (?:any |an? )?(?:errors?|warnings?|loading|copying)|"
                            r"faster|slower|safer|cheaper|easier|(?:widely|easy to|easily) \w+)\b", re.I)),
    ("authority", re.compile(r"\bstudies\b|\b(?:a|the|this|that|one) (?:\w+ )?study\b|\bresearch(?:ers)?\b|\bsurveys?\b|\bevidence\b|"
                             r"\bproven\b|\bstatistics\b|\baccording to\b|\bcomes from\b|\boriginat(?:ed|es)\b|\bcoined\b|\binvented\b|\bexperts (?:say|agree|recommend|believe)\b|"
                             r"\b(?:canonical|classic|famous|textbook|(?:well|best)-known) (?:\w+ )?(?:example|case)s?\b", re.I)),
]
# Two or more capitalized words in the middle of a sentence: a real company, person or paper to look up.
NAME = re.compile(r"(?<=[a-z,;:—(] )((?:[A-Z][a-zA-Z&.]+)(?: (?:(?:and|of|for|the|&) )*[A-Z][a-zA-Z&.]+)+)")
COMMENT = re.compile(r"(?:^|\s)(?:#|--|//)\s+(.*)")          # a comment in Python, SQL, shell, YAML or JavaScript
ARTICLE_LINK = re.compile(r"\s*[-*] \*{0,2}\[[^\]]+\]\(/article/")
YEAR = re.compile(r"^(?:19|20)\d\d$")
OUTSIDE = re.compile(r"\]\(https?://(?!(?:www\.)?lowhangingdata\.com)|<https?://|href=\"https?://")
SITE = re.compile(r"\]\((?:/|#|https?://(?:www\.)?lowhangingdata\.com)")


def paragraphs(text):
    """Yield (first line number, lines, kind) with kind in prose, table, sample, comments, front."""
    lines = text.split("\n")
    i = 0
    if lines and lines[0].strip() == "---":
        end = lines.index("---", 1)
        for n in range(1, end):
            if re.match(r"(title|description):", lines[n]):
                yield n + 1, [lines[n]], "front"
        i = end + 1
    while i < len(lines):
        line = lines[i]
        fence = re.match(r"\s*(```+|~~~+)(\w*)", line)
        if fence:
            j = i + 1
            while j < len(lines) and not lines[j].strip().startswith(fence[1]):
                j += 1
            if fence[2].lower() in ("", "text", "txt"):
                yield i + 2, lines[i + 1:j], "sample"
            else:
                comments = [COMMENT.search(code) for code in lines[i + 1:j]]
                yield i + 2, [c[1] if c else "" for c in comments], "comments"
            i = j + 1
        elif not line.strip():
            i += 1
        else:
            j = i
            while j < len(lines) and lines[j].strip() and not re.match(r"\s*(```|~~~)", lines[j]):
                j += 1
            yield i + 1, lines[i:j], "table" if line.lstrip().startswith("|") else "prose"
            i = j


def clean(line):
    line = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", line)           # images are listed separately
    line = re.sub(r"\]\([^)]*\)", "]", line)                   # keep link text, drop the address
    line = re.sub(r"`[^`]*`", "`code`", line)
    line = re.sub(r"<[^>]+>", "", line)
    return re.sub(r"^\s*(?:[-*+]|\d+\.|#+|>)\s+", "", line)    # list, heading and quote marks


def kinds_in(sentence):
    found = []
    for kind, pattern in KINDS:
        hits = [m[0].strip() for m in pattern.finditer(sentence)]
        if kind == "number":
            hits = [h for h in hits if not YEAR.match(h)]      # a bare year is rarely the claim
        if hits:
            found.append((kind, hits[0]))
    return found


def audit(path, unsourced_only):
    text = re.sub(r"<!--.*?-->", lambda m: "\n" * m[0].count("\n"), path.read_text(encoding="utf-8"), flags=re.S)
    blocks = list(paragraphs(text))
    rows, names = [], {}
    for k, (start, lines, kind) in enumerate(blocks):
        nearby = "\n".join(lines)
        if kind in ("table", "sample", "comments"):
            nearby = "\n".join("\n".join(b[1]) for b in blocks[max(0, k - 1):k + 2])
        backing = "source" if OUTSIDE.search(nearby) else "site" if SITE.search(nearby) else "-"
        for offset, line in enumerate(lines):
            if ARTICLE_LINK.match(line):                       # an entry under "Related Articles"
                continue
            heading = line.startswith("#")
            line = clean(line)
            if kind == "prose" and not heading and backing != "source":
                for name in NAME.findall(line):
                    names.setdefault(name, start + offset)
            pieces = [line] if kind in ("table", "sample", "comments") else re.split(r"(?<=[.!?:])\s+(?=[A-Z\"“'(\[*])", line)
            for piece in pieces:
                found = kinds_in(piece)
                if found:
                    rows.append((start + offset, backing, ",".join(f[0] for f in found), found[0][1], piece.strip()))
    bare = sum(r[1] != "source" for r in rows)
    print(f"\n{path.name}: {len(rows)} claims to check, {bare} without an outside source")
    for line, backing, kind, hit, sentence in rows:
        if unsourced_only and backing == "source":
            continue
        at = max(0, sentence.lower().find(hit.lower()) - 70)
        shown = ("…" if at else "") + sentence[at:at + 170] + ("…" if len(sentence) > at + 170 else "")
        print(f"{line:5} {backing:7}{kind:16} {shown}")
    if names:
        print("  names without a source nearby: " + ", ".join(f"{n} ({at})" for n, at in names.items()))
    hero = re.search(r"^heroImage:\s*['\"]?([^'\"\n]+)", text, re.M)
    images = re.findall(r"!\[([^\]]*)\]\((/[^)\s]+)", text)
    if hero:
        print(f"  open  public{hero[1].strip()}   (main image: its numbers and labels are claims too)")
    for alt, src in images:
        print(f"  open  public{src}   alt: {alt[:110]}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("articles", nargs="+", type=Path)
    parser.add_argument("--unsourced", action="store_true", help="only claims without an outside source")
    args = parser.parse_args()
    if missing := [str(a) for a in args.articles if not a.is_file()]:
        parser.error(f"no such file: {', '.join(missing)}")
    for article in args.articles:
        audit(article, args.unsourced)
