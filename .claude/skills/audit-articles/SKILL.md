---
name: audit-articles
description: "Audit, fix, update or write articles on the Low Hanging Data blog so that every number, code sample, source and image holds up. Use this whenever the user asks to check, fact-check, improve, update, rewrite or add an article, essay, tutorial, project page, chart or main (hero) image; mentions thin or low-value content, AdSense, Search Console, indexing, or pages that are crawled but not indexed; shares a Search Console export; or just says \"fix the problems\" about site content. Also use it before publishing anything new, because articles here have looked fine and still contained broken code, wrong arithmetic and invented figures."
---

# Audit an article

Reading an article is not checking it. In December 2026 this site had 17 articles that Google had read and declined to index. Earlier passes had read every one of them. Twelve of the 17 still contained a real error: code that failed when run, sums that didn't add up, facts that were invented or stretched. The errors showed up only when the code was run, the arithmetic redone and the source opened. So treat this as testing, not editing.

`CLAUDE.md` has the house rules (voice, dates, frontmatter, layout). This skill is about whether the content is true. Run every command from the repository root. If the skill is installed somewhere else, replace `.claude/skills/audit-articles` with its folder.

## What finished looks like

1. Every number has a source beside it, is computed from figures on the page, or is labelled as an example.
2. A reader who starts in an empty folder and copies the code in order gets the output shown. The article supplies or names everything they need, data included.
3. Every real company, person, study and product is described exactly as far as its source goes.
4. The main image, its alt text, the description and every other page that repeats a claim say the same as the text.
5. There is something in it that the manual doesn't have: real data, a measured run, a documented case with its limits, or the author's own experience.

## 1. Settle which pages, and why

Work from a list, not a guess. In December the guess was "the generic tutorials"; the list turned out to be mostly essays.

**Search Console.** The first export has only counts. Ask for the page list: Pages, click the reason, Export. Then sort it:

```bash
python3 .claude/skills/audit-articles/scripts/gsc_triage.py EXPORT.zip
```

| Reason in the report | What to do |
|---|---|
| Page with redirect, Alternate page with proper canonical tag | Nothing. Both are meant to be left out. Validating the redirects fails as long as one still exists, and they should stay. |
| Crawled - currently not indexed | Google read the page and passed. No technical change fixes that, so audit the content. |
| Not found, server error, blocked by robots.txt | Possibly a technical fault. Check whether the page should exist, then repair it, redirect it or leave it. |

Read the script's output with these in mind:
- A low "same" means that Google judged an older text, so the live one may already be better.
- The other figures describe the site when Google read it, not today. If the listed articles and the others have about the same median, that measure is probably not the cause. In December no measure separated them. When nothing does, say the cause is unknown instead of picking a favorite.
- Merging or retiring a page throws away its visitors. Propose it only with evidence of overlap and of the traffic at stake, and wait for the author's yes.

**AdSense "low value content".** As of December 2026 the site shows no ads, by choice (`privacy.astro` says so), and then the notice costs nothing. Say that first. What it asks for is this same audit across the whole site, and even that doesn't guarantee approval.

## 2. List the claims

```bash
python3 .claude/skills/audit-articles/scripts/list_claims.py src/content/blog/NAME.md
```

This lists numbers, counts, absolutes and statements about how software behaves, and shows which have a source nearby. It is only a start: of 151 sentences that earlier correction passes had changed, it lists 66. The others had no number and no strong word in them. So also read the article sentence by sentence and ask of each one, "Is this true, and what would show it?" Look hardest at:

- how a tool, a format or a method works ("once transformed, the original is discarded", which is not true of every ETL setup)
- what a company, a court or a researcher did, and when
- definitions, and tables of yes and no
- whatever follows "because" or "so"

Then open the main image and the charts. They hold claims that no text search will find.

## 3. Test each one

| Kind | How | If it fails |
|---|---|---|
| Code | `scripts/run_blocks.py`, then again with awkward input: a gap, a duplicate, an empty page, a wrong key | Fix it, rerun it, and replace the output and every sentence that quotes it |
| How something works | Try it in a few lines, or read the official documentation for the current version | Correct it, and rerun the code that relied on it |
| Arithmetic | Recompute it, including totals, percentage changes and counts such as "eight steps" | Correct it everywhere |
| Statistic | Go to the original publisher. Note the base, the year and the population | Cite it with those limits, or drop the number |
| Real example | Compare every detail with the source | Cut it back to what the source says |
| "Most teams", "always", "nobody" | Look for a source | Word it as an opinion, or cut it |
| Made-up example | Is it labelled as one, and do its numbers agree with each other? | Label it and recompute it |
| The author's experience | Only the author knows | Leave a `TODO(michael)` note. Never fill it in |

Read `references/failure-patterns.md` before judging Python, SQL, API clients, scheduled jobs or survey numbers. It lists 50 mistakes found on this site. Eleven name the exact test that exposes them; for the others, run the code, redo the sum or open the source, and look for the result described.

Many source sites are blocked in cloud sessions. A search result can support a paraphrase, but don't put quotation marks around words you haven't seen on the page. You can also ask the author to allow a host in the environment's network settings. Leave out what nothing confirms, and list in your report which facts rest on search results alone.

## 4. Fix it everywhere

- Search `src/` and `docs/` for the number and for the phrase: text, description, alt text, other articles, the projects page. One invented statistic was fixed in the article and stayed in its main image.
- Change as little as makes it true, and keep the author's argument and voice. If the argument itself rests on the false number, say so in the report.
- Give an opinion-only essay one real case or dataset, with its limits. Use every year available before calling something a trend.
- Redraw a main image with the script below. It refuses numbers that the article doesn't contain, but only you can see whether the article means the same thing by them.

```bash
node .claude/skills/audit-articles/scripts/make_hero.cjs SPEC.json public/blog-NAME.png --article src/content/blog/NAME.md
```

## 5. Check the whole site

```bash
rm -rf .astro/data-store.json node_modules/.astro   # or a plugin change won't reach unchanged articles
npx vitest run && npx astro build && npx tsc && npx wrangler deploy --dry-run
python3 .claude/skills/audit-articles/scripts/check_site.py

npx wrangler dev --port 8799 --ip 127.0.0.1         # leave this running in the background
node .claude/skills/audit-articles/scripts/view_page.cjs /article/NAME/ phone dark --out FOLDER
```

Open the pictures, and stop the server when you're done. Look at every page whose layout, table or image changed, on a phone and in dark mode. After a change to shared styles, also run `view_page.cjs --widths` on one page of each kind.

## 6. Record and report

- Set `updatedDate`. In `EDITORIAL_TODO.md`, add one line per page (problem found, what was done), and update the line numbers of any note that moved.
- Make one commit per theme, and push as you go, because a cloud session's files disappear with it. Nothing changes for readers or for Google until the branch is merged, and "Validate fix" in Search Console makes sense only after that. Say both.
- Lead the report with what was wrong, including your own wrong guesses. Then say what you couldn't verify, and what only the author can supply.
- Don't promise indexing or approval. True content is worth having either way, and Google's reasons aren't visible.

## Writing something new

Collect the evidence before the first paragraph: run it, measure it, download the data, or ask the author for the story. Then write what the evidence shows. If there is no data and no experience to draw on, say so instead of writing. In December, twelve of the tutorials here could have been on any site, and one more of those makes the problem worse.

Then take the draft through steps 2 to 6 as if someone else had written it. Link to it from at least two related articles. Five articles here once had no link from any other, so readers could reach them only through the lists.

## Scripts

The Python scripts explain themselves with `--help`, the Node scripts at the top of the file. All but the first two exit with an error when they find a problem.

| Script | Use it to |
|---|---|
| `gsc_triage.py` | Sort a Search Console page list and compare the listed articles with the rest |
| `list_claims.py` | List the sentences most likely to need checking, and whether a source is nearby |
| `run_blocks.py` | Run an article's Python or SQL in order, in an empty folder |
| `check_site.py` | Check the built site for dead links and anchors, missing images, repeated titles and leaked notes |
| `view_page.cjs` | See a page on a phone or in dark mode, or test it at 14 window widths |
| `make_hero.cjs` | Draw a 1200×630 main image from a small JSON file (examples in `assets/`) |

`run_blocks.py` needs the packages that the article imports. Make a virtual environment outside the repository for them.
