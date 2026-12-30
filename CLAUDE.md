# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal data-focused blog **Low Hanging Data** (https://lowhangingdata.com), built with Astro 5.x and deployed to Cloudflare Workers via the `@astrojs/cloudflare` adapter (SSR, `trailingSlash: "always"`). TypeScript strict mode, plain CSS (no Tailwind/preprocessor), Node `>=22`.

---

## Development Commands

```bash
npm run dev          # Dev server at localhost:4321
npm run build        # Production build → dist/
npm run preview      # Build + run with `wrangler dev` (Cloudflare-like env)
npm run check        # Full validation: vitest run + astro build + tsc + wrangler deploy --dry-run
npm run deploy       # astro build + wrangler deploy
npm run cf-typegen   # Regenerate worker-configuration.d.ts

npm run test         # vitest run (single pass)
npm run test:watch   # vitest watch mode
npx vitest run src/utils/search.test.ts   # Run a single test file
npx vitest run -t "fuzzyScore"            # Filter by test name
```

`npm run check` is the canonical "before deploy" gate — it runs tests, builds, type-checks, and dry-runs the Worker deploy in one shot.

**Vitest config** (`vitest.config.ts`): `environment: 'node'`, `include: ['src/**/*.test.ts']` — tests live alongside their source (`src/utils/*.test.ts`, `src/consts.test.ts`). `src/redirects.test.ts` checks `public/_redirects`.

---

## Architecture

### Content collections

Defined in `src/content.config.ts`. **One collection is registered: `blog`.** (A separate `posts` collection existed until Oct 2026; its two real entries were merged into `blog` under the `projects` tag, and `/posts/…` URLs 301-redirect via `public/_redirects`.) The schema lives in `src/utils/contentSchema.ts` (not in `content.config.ts`) so it can be unit-tested without depending on Astro's virtual modules.

```typescript
// src/content.config.ts
import { glob } from "astro/loaders";
import { defineCollection } from "astro:content";
import { articleSchema } from "./utils/contentSchema";

const blog = defineCollection({
  loader: glob({ base: "./src/content/blog", pattern: "**/*.{md,mdx}" }),
  schema: articleSchema,
});

export const collections = { blog };
```

| Collection | Path on disk | URL prefix | Page file | Purpose |
|---|---|---|---|---|
| `blog` | `src/content/blog/` | `/article/{id}/` | `src/pages/article/[...slug].astro` | Step-by-step technical guides; tagged, categorized, searchable, in RSS |

The filename becomes the URL slug. Project write-ups are ordinary `blog` entries tagged `projects` (category "Project Writeups", `/category/project-writeups/`).

### `contentSchema.ts` exports

```typescript
VALID_TAGS         // ['collection', 'preparation', 'pipelines', 'analysis', 'culture', 'career', 'projects'] as const
Tag                // typeof VALID_TAGS[number]
TAG_LABELS         // Tag → display label
TAG_SLUGS          // Tag → URL slug (e.g. culture → 'culture-and-communication')
TAG_DESCRIPTIONS   // Tag → category-page intro text
SLUG_TO_TAG        // Reverse of TAG_SLUGS
articleSchema      // Zod schema (title, description, pubDate required; updatedDate, heroImage, difficulty 'low'|'high', tags optional;
                   //   author defaults to AUTHOR_NAME; financialDisclaimer defaults to false)
ArticleData        // z.infer<typeof articleSchema>
```

Anything that needs to map between tags and category URLs **must** go through `TAG_SLUGS` / `SLUG_TO_TAG` — slugs are not always identical to tag values (e.g. `culture` → `culture-and-communication`).

### Frontmatter shape

```yaml
---
title: 'Title'              # required
description: 'Summary.'     # required
pubDate: 'Mar 26 2026'      # required (Zod coerces to Date)
updatedDate: 'Mar 27 2026'  # optional
heroImage: '/blog-foo.png'  # optional, must be 1200×630 PNG (NOT SVG)
difficulty: 'low'           # optional, 'low' | 'high'
tags: ['collection']        # optional, from VALID_TAGS only
---
```

### Routing

File-based from `src/pages/`. SSR vs. prerender split is significant:

| Route | File | Mode | Notes |
|---|---|---|---|
| `/` | `index.astro` | prerender | Hero (with a button that jumps to `#latest-articles`) + Start Here (4 essays hardcoded in `START_HERE_IDS`: `tool-job-fit`, `kpis-are-a-cultural-change`, `data-can-just-be-data`, `data-product-decay`) + Browse by Topic + Latest Articles (10 from `blog`: the 9 newest plus `bd-mpar-aws-device-downtime`, which always keeps a place, in date order) + Project Writeups (3 newest `blog` entries tagged `projects`) + bio |
| `/article/` | `article/index.astro` | prerender | Listing of all `blog` entries |
| `/article/{id}/` | `article/[...slug].astro` | prerender | Computes `readingTime`, `wordCount`, `relatedPosts` (over `blog` only), passes them to `BlogPost.astro` |
| `/posts/…`, retired articles, URLs without a trailing slash | `public/_redirects` | static | 301s: legacy Posts URLs, the four articles merged into others and the Excel to SQL outline (all Dec 2026), then missing trailing slashes (Cloudflare's own redirect for those is a temporary 307) |
| `/category/{slug}/` | `category/[slug].astro` | prerender | Per-tag landing page over `blog` only; `getStaticPaths` iterates `VALID_TAGS` and emits `TAG_SLUGS[tag]` |
| `/projects/` | `projects/index.astro` | prerender | Hand-coded project list (not a collection) |
| `/projects/stackoverflow-monitoring/` | `projects/stackoverflow-monitoring/index.astro` | prerender | Hype Gap results. Every percentage is calculated at build time from the raw survey counts in the page's frontmatter; the page prints a script that reproduces them. Update its `<lastmod>` in `sitemap.xml.ts` when the content changes. |
| `/about/`, `/contact/`, `/privacy/`, `/terms/` | static `.astro` pages | prerender | Use `BlogPost.astro` layout for consistent styling |
| `/search/` | `search.astro` | **SSR** (`prerender = false`) | Reads `?q=`, fuzzy-ranks **only the `blog` collection** (title score × 2 + description score), highlights matches via `<mark>` |
| `/rss.xml` | `rss.xml.ts` | **SSR** (`prerender = false`) | `@astrojs/rss` over the `blog` collection — must stay SSR for the Worker runtime |
| `/sitemap.xml` | `sitemap.xml.ts` | **prerender** | Hand-rolled XML emitting static pages, all `category/{slug}/` URLs from `TAG_SLUGS`, and every `/article/{id}/` with `<lastmod>`. **Not** generated by `@astrojs/sitemap` (that integration was removed). |
| `/404` | `404.astro` | prerender | Custom 404 |

### Layout: `BlogPost.astro`

Used by every article page and every static content page (about/contact/privacy/terms). Props extend the article schema:

```typescript
type Props = ArticleData & {
  readingTime?: number;      // Only articles pass it: turns on the byline and Article metadata
  wordCount?: number;        // Threaded through to BaseHead for JSON-LD
  headings?: MarkdownHeading[];
  relatedPosts?: RelatedPost[];
  breadcrumb?: { href: string; label: string };
};
```

Required behaviors built in:
- Scroll progress bar (3px, fixed, accent-colored).
- Optional breadcrumb when `breadcrumb` prop is set.
- Byline under the H1 on article pages (`Byline.astro`: author linked to `/about/`, date, reading time).
- Difficulty badge.
- Financial disclaimer only when frontmatter sets `financialDisclaimer: true`.
- Table of Contents — desktop sticky sidebar (200px, hidden ≤900px) + mobile collapsible `<details>`. Activates only when ≥3 headings at depth ≤3. Active heading highlighted via scroll listener.
- Share bar (X/Twitter, LinkedIn).
- Related articles grid (3 cards) at end of prose.
- "Connect on LinkedIn" box at the end of the page (`AUTHOR_LINKEDIN_URL`). There is no mailing list; RSS is linked from the footer.

### `BaseHead.astro`

Single source of truth for `<head>`: SEO meta, OG/Twitter cards, JSON-LD `Article` with a `Person` author (only when `type="article"` and `pubDate` is set; built by `src/utils/structuredData.ts`), standalone `Person` JSON-LD on `/about/`, RSS auto-discovery, Google Fonts (progressive load), Atkinson font preloads, Google Analytics 4. **If the `image` prop is an SVG or omitted, it auto-substitutes `/blog-og-default.png`** — never pass an SVG; pass a 1200×630 PNG or omit.

### Markdown pipeline

`astro.config.mjs` registers three custom rehype plugins, kept in `src/utils/` so they're unit-testable:

- `rehypeResponsiveImages` adds `loading="lazy"` and `decoding="async"` to every `<img>` in Markdown/MDX, and the real `width`/`height` of PNGs in `public/` so the text doesn't jump while they load. It never overrides existing attrs.
- `rehypeScrollableTables` wraps every table in `<div class="table-scroll">`, so a wide table scrolls in its own box on a phone.
- `rehypeStripComments` removes HTML comments, so `TODO(michael)` notes never reach the published page source.

```javascript
// astro.config.mjs (current shape)
export default defineConfig({
  site: "https://lowhangingdata.com",
  trailingSlash: "always",
  integrations: [mdx()],
  markdown: { rehypePlugins: [rehypeResponsiveImages, rehypeScrollableTables, rehypeStripComments] },
  adapter: cloudflare({ platformProxy: { enabled: true } }),
});
```

`@astrojs/sitemap` is **not** an integration here — `src/pages/sitemap.xml.ts` builds the XML manually so category and article URLs can be enumerated explicitly. The `@astrojs/sitemap` package remains in `package.json` as a dependency but is **not registered in `astro.config.mjs`** and must not be added back.

### `src/consts.ts`

Global site constants imported throughout the project:

```typescript
SITE_TITLE        // "Low Hanging Data"
SITE_DESCRIPTION  // One-line site tagline used in BaseHead and homepage
AUTHOR_NAME       // "Michael Petrillo" (byline + JSON-LD)
AUTHOR_PATH       // "/about/"
AUTHOR_LINKEDIN_URL  // LinkedIn profile ("micheal" is the real spelling of the URL)
AUTHOR_SAME_AS    // LinkedIn + GitHub profile URLs for schema.org sameAs
```

### Utilities (`src/utils/`)

Each `.ts` here has a sibling `.test.ts`. Adding a utility without a test is a convention violation.

| File | Purpose |
|---|---|
| `contentSchema.ts` | Zod schema + `VALID_TAGS` + `TAG_LABELS` / `TAG_SLUGS` / `TAG_DESCRIPTIONS` / `SLUG_TO_TAG` |
| `sort.ts` | `sortByPubDateDesc()` — non-mutating newest-first sort. **Use this** for any content collection ordering; do not write inline `.sort()` calls. |
| `readingTime.ts` | `calculateWordCount()` and `calculateReadingTime()` (~200 wpm, min 1) |
| `relatedPosts.ts` | `findRelatedPosts(currentId, currentTags, allPosts, hrefPrefix, limit=3)` — scores 2 per shared direct tag + 1 per shared adjacent tag (`CATEGORY_ADJACENCY`: collection↔preparation, pipelines↔analysis, culture↔career); ties broken by pubDate desc, then id alphabetical for determinism. Also exports `RelatedPostInput` and `RelatedPostOutput` interfaces. |
| `tagCounts.ts` | `countArticlesByTag(articles)` — returns `Map<Tag, number>` counting how many articles carry each tag. An article tagged with multiple tags increments each tag independently, so per-tag counts can sum to more than total article count. Used by the homepage Browse by Topic grid. |
| `search.ts` | `fuzzyScore(text, terms)` (word-boundary bonus) + `highlightMatch()` (regex-escapes terms, wraps in `<mark>`) |
| `formatDate.ts` | `formatDate()` ("Mar 15, 2024") + `getCurrentYear()` (mockable) |
| `activeLink.ts` | `isActiveLink(href, pathname, baseUrl)` — strips `baseUrl`; root `/` only matches exactly |
| `difficultyBadge.ts` | Maps `'low'`/`'high'` → label (with emoji) and CSS class |
| `rehypeResponsiveImages.ts`, `rehypeScrollableTables.ts`, `rehypeStripComments.ts` | The rehype plugins registered in `astro.config.mjs` (see Markdown pipeline) |
| `structuredData.ts` | `buildPersonSchema()` / `buildArticleSchema()` for JSON-LD |
| `groupByPrimaryTag.ts` | Groups articles by first tag (newest first) for the About page list |

### Other notable files

- `.claude/skills/audit-articles/` — how to check, fix or write an article here, with the scripts for it: list the claims, run the code, sort a Search Console export, check the built site, look at a page on a phone, draw a main image. Claude Code loads it by itself for such requests, and `/audit-articles` starts it by hand. It finds pages through `src/content/blog/`, `/article/{id}/` and `public/_redirects`, so update its scripts if those change.
- `docs/hero-image-specs.md` — specifications for creating 1200×630 PNG hero images (dimensions, safe zones, naming convention). Consult before creating new hero images.
- `public/charts/` — charts and diagrams used inside articles: PNG, made by the code or data shown in the article. Use them as `![alt text](/charts/name.png)`; a test in `rehypeResponsiveImages.test.ts` fails if a file is missing, is not a PNG, or has alt text of 20 characters or fewer.
- `public/ads.txt` — Google AdSense publisher ID declaration. The site no longer loads AdSense; do not modify or delete this file without coordinating AdSense account settings.
- `public/robots.txt` — crawler rules.
- `worker-configuration.d.ts` — auto-generated by `npm run cf-typegen`; do not edit manually.

---

## Required UX behaviors

These are project conventions enforced in code review — do not regress them:

- **Header (`Header.astro`)** has exactly **3 tabs**: Home (`/`), Articles (`/article/`), About (`/about/`). Plus an integrated search form (action `/search/`) and a hamburger button (mobile only). Contact lives in the footer, not the header.
- Header is `position: sticky; top: 0` with `backdrop-filter: blur(8px)` and `z-index: 100`. Do not use `position: fixed` (breaks SSR document flow).
- All nav links must have visible `:hover` styles (the header uses an underline slide-in animation).
- **Homepage (`index.astro`)** must keep: the hero button that jumps to Latest Articles, the Start Here section (4 articles by ID in `START_HERE_IDS`), the Browse by Topic grid (driven by `VALID_TAGS` × `TAG_SLUGS` × tag counts, computed from `blog` only), Latest Articles (10 from `blog`, always including `bd-mpar-aws-device-downtime` as an ordinary card), and Project Writeups (3 from `blog` tagged `projects`).
- **Article reading width** is capped at `max-width: 680px` on `.prose`; the outer `.article-layout` allows up to `960px` to fit the ToC. Do not widen `.prose`.
- **Dark mode** is required: every CSS custom property added to `:root` in `src/styles/global.css` must have a counterpart inside the `@media (prefers-color-scheme: dark)` block.
- The scroll progress bar and ToC behavior in `BlogPost.astro` are required — do not remove.

CSS custom properties are defined in `src/styles/global.css` (imported by `BaseHead.astro`). Key tokens: `--ink`, `--paper`, `--accent` (#0891b2 cyan), `--accent-dark`, `--accent-muted`, `--rule`, `--caption`, `--header-bg` (semi-transparent for blur). Fonts: `--font-display` (Playfair Display), `--font-body` (Source Serif 4 / Atkinson fallback), `--font-mono` (JetBrains Mono).

---

## Deployment

Cloudflare Workers via Wrangler. `wrangler.json` points `main` at `./dist/_worker.js/index.js` (built by `@astrojs/cloudflare`) and serves `./dist` as the `ASSETS` binding. `compatibility_date: "2026-04-18"` with `nodejs_compat`. Cloudflare env types are generated into `worker-configuration.d.ts` via `npm run cf-typegen`.

Always run `npm run check` before `npm run deploy`.

---

## What not to do

- Do not reintroduce a separate `posts` collection or `/posts/` routes; project write-ups are `blog` entries tagged `projects`. Keep the `/posts/…`, retired-article and trailing-slash 301s in `public/_redirects`.
- Do not add a catch-all `/:page` rule to `public/_redirects`; it would also redirect `/rss.xml`, images and other root files. Give each new static page its own trailing-slash line.
- Do not register `@astrojs/sitemap` as an Astro integration; the sitemap is generated by `src/pages/sitemap.xml.ts` so category URLs can be enumerated. The package exists in `package.json` but must remain unregistered.
- Do not add `export const prerender = true` to `rss.xml.ts` or `search.astro` — both must remain SSR on the Worker.
- Do not bypass `TAG_SLUGS` / `SLUG_TO_TAG` when building category URLs — slugs differ from tag values for `culture`.
- Do not write inline `.sort()` over content collections — use `sortByPubDateDesc()`.
- Do not define the content schema inline in `content.config.ts` — it lives in `src/utils/contentSchema.ts` so it can be unit-tested.
- Do not add a utility to `src/utils/` without a sibling `.test.ts`.
- Do not add Tailwind or another CSS framework — this project uses plain CSS by design.
- Do not pass an SVG to `BaseHead`'s `image` prop or use SVG hero images — social scrapers reject SVG; hero images must be 1200×630 PNG.
- Do not change `Header.astro` to have more or fewer than 3 nav tabs, remove the search form, or remove the hamburger menu.
- Do not add a GitHub link to `index.astro`, `Header.astro`, or `Footer.astro` (external repo links belong on the projects page or inside the article they relate to).
- Do not change `astro.config.mjs`'s `site` URL without coordinating DNS.
- Do not place test files outside the source's directory — `src/consts.test.ts` sits next to `src/consts.ts`; utility tests live in `src/utils/`. The one exception is `src/redirects.test.ts`, because everything in `public/` is published.
- Do not put new content outside `src/content/blog/`, the only registered collection directory.
- Do not backdate `pubDate`. It is the day the article first goes live; later edits go in `updatedDate`.
- Do not invent experiences, figures, quotes or sources. If only Michael can supply it, leave `<!-- TODO(michael): … -->` in the Markdown and list it in `EDITORIAL_TODO.md`.
- Do not write articles in the first person. Michael's own experience is told in the third person ("the author has seen…").
- Do not add ad scripts or new trackers without updating `privacy.astro`, which says the site shows no ads and names Google Analytics.
- Do not skip `npm run check` before deploying.
