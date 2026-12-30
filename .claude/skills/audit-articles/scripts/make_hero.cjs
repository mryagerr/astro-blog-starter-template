#!/usr/bin/env node
/*
Draw an article's main image in the site's style: 1200x630 PNG, two-line title, dark blue.

usage: node make_hero.cjs SPEC.json OUT.png --article ARTICLE.md

SPEC.json   {"title": ["First line", "Second line"], "layout": "panels", "items": [...], "caption": "..."}
            Examples to copy: assets/hero-panels.json, hero-rows.json, hero-bars.json

layout      items (only the first field is required)
panels      {"head": "CRAWL", "big": "+8.3", "lines": ["Rust's gap in 2026"], "color": "green"}
            2 or 3 side by side; 4 to 6 make two rows. Without "big" it is a plain list.
rows        {"name": "FRED", "note": "Federal Reserve Bank of St. Louis"}                      up to 5
bars        {"name": "DuckDB", "note": "querying the file", "value": 193, "label": "193 MB", "highlight": true}
            up to 5. Bars start at zero and are drawn from "value", so they can't exaggerate.
color       cyan (default), green = good, amber = caution, red = bad, purple, muted

Nothing is written, and the exit code is 1, if a number in the image is not in the article, if
text overlaps, leaves its box or has to shrink too far to be read on a phone, or if a font is
missing. Rounding is fine: 16.2 in the article allows 16 in the image. Needs Playwright.
*/
const { chromium } = require('playwright');
const fs = require('node:fs');

const COLORS = { cyan: '#22d3ee', green: '#22c55e', amber: '#f59e0b', red: '#f43f5e', purple: '#a78bfa', muted: '#94a3b8' };
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const NUMBER = /(?<![\w.])\d[\d,]*(?:\.\d+)?/g;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const fail = (message) => {
	console.error(message);
	process.exit(1);
};

const args = process.argv.slice(2);
const at = args.indexOf('--article');
const article = at < 0 ? null : args.splice(at, 2)[1];
if (args.length !== 2 || !article) fail('usage: node make_hero.cjs SPEC.json OUT.png --article ARTICLE.md');
const [specPath, out] = args;
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const { title, layout, items, caption = '' } = spec;
const most = { panels: 6, rows: 5, bars: 5 }[layout];
if (!most) fail(`Unknown layout "${layout}". Use panels, rows or bars.`);
if (!Array.isArray(title) || title.length !== 2) fail('"title" needs two lines.');
if (!items?.length || items.length > most) fail(`"${layout}" takes 1 to ${most} items, not ${items?.length ?? 0}.`);
for (const { color } of items) if (color && !COLORS[color]) fail(`Unknown color "${color}". Use ${Object.keys(COLORS).join(', ')}.`);

/** Every number in the image, with the place in the article that says the same. */
function traceNumbers() {
	const text = fs.readFileSync(article, 'utf8').replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ''));
	const known = [];
	text.split('\n').forEach((line, i) => {
		if (/^(pubDate|updatedDate|heroImage):/.test(line)) return;                       // a date is not evidence for "4 customers"
		const quote = (m) => `line ${i + 1}: …${line.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).trim()}…`;
		for (const m of line.matchAll(NUMBER)) known.push({ value: Number(m[0].replace(/,/g, '')), quote: quote(m) });
		for (const m of line.matchAll(/[a-z]+/gi)) {
			const value = WORDS.indexOf(m[0].toLowerCase());
			if (value >= 0) known.push({ value, quote: quote(m) });
		}
	});
	const strings = [...title, caption, ...items.flatMap((i) => [i.head, i.big, ...(i.lines ?? []), i.name, i.note, i.label])];
	if (layout === 'bars') strings.push(...items.map((i) => String(i.value)));
	const found = new Map();
	for (const text of strings.filter(Boolean)) {
		for (const n of text.replace(/^\d+[.)]\s/, '').match(NUMBER) ?? []) {            // "1. What to do" is a list mark
			const value = Number(n.replace(/,/g, ''));
			const decimals = (n.split('.')[1] ?? '').length;
			const match = known.find((k) => k.value === value) ?? known.find((k) => Number(k.value.toFixed(decimals)) === value);
			if (!found.has(value)) found.set(value, { shown: n, quote: match?.quote });
		}
	}
	return found;
}

const css = `*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;padding:42px 56px 22px;background:#0a1628;color:#e6edf5;font-family:Inter,sans-serif;display:flex;flex-direction:column}
.t{text-align:center;white-space:nowrap}.t1{font-size:52px;line-height:1.22;font-weight:700;letter-spacing:-.02em}
.t2{font-family:"JetBrains Mono",monospace;font-size:62px;line-height:1.34;font-weight:700;color:#22d3ee}
main{flex:1;min-height:0;margin:26px 0 20px;display:grid;gap:16px}
.foot{height:26px;line-height:26px;text-align:center;white-space:nowrap;font-family:"JetBrains Mono",monospace;font-size:19px;color:#94a3b8}
.box{min-width:0;min-height:0;border:2px solid var(--c);border-radius:12px;background:color-mix(in srgb,var(--c) 10%,transparent);padding:14px 20px;display:flex;flex-direction:column;justify-content:center;text-align:center;white-space:nowrap}
.head{font-family:"JetBrains Mono",monospace;font-weight:700;font-size:calc(22px*var(--s));line-height:1.35;color:var(--c)}
.big{font-family:"JetBrains Mono",monospace;font-weight:700;font-size:calc(64px*var(--s));line-height:1.35}
.line{font-size:calc(25px*var(--s));line-height:1.45;color:#c3cedb}
.list{text-align:left;padding:14px 28px}.list .head{margin-bottom:8px}.list .line{font-size:calc(30px*var(--s));line-height:1.75;color:#e6edf5}
.name{font-weight:600;font-size:calc(29px*var(--s));line-height:1.3;white-space:nowrap}
.note{font-size:calc(23px*var(--s));line-height:1.35;color:#94a3b8;white-space:nowrap}
.rows{padding:0 90px;gap:10px}.row{min-width:0;display:grid;grid-template-columns:300px 1fr;align-items:center;padding:0 24px;border-left:5px solid var(--c);border-radius:0 8px 8px 0;background:color-mix(in srgb,var(--c) 8%,transparent)}.row .note{color:#c3cedb}
.bars{gap:0;grid-template-columns:auto 1fr;column-gap:24px}.side{display:flex;flex-direction:column;justify-content:center;text-align:right}
.track{display:flex;align-items:center;gap:16px;border-left:2px solid #334761}.bar{height:30px;border-radius:0 4px 4px 0;background:#64748b}.bar.hi{background:#0ea5c4}`;

const draw = {
	panels: () => {
		const columns = items.length > 3 ? Math.ceil(items.length / 2) : items.length;
		const boxes = items.map((i) => {
			const list = !i.big && items.length < 3;
			return `<div class="box ${list ? 'list' : ''}" style="--c:${COLORS[i.color ?? 'cyan']}">${i.head ? `<div class="head x"><span>${esc(i.head)}</span></div>` : ''}${i.big ? `<div class="big x"><span>${esc(i.big)}</span></div>` : ''}${(i.lines ?? []).map((l) => `<div class="line x"><span>${esc(l)}</span></div>`).join('')}</div>`;
		});
		return `<main style="grid-template-columns:repeat(${columns},1fr);grid-auto-rows:1fr">${boxes.join('')}</main>`;
	},
	rows: () => `<main class="rows">${items.map((i) => `<div class="row box2" style="--c:${COLORS[i.color ?? 'cyan']}"><div class="name x"><span>${esc(i.name)}</span></div><div class="note x"><span>${esc(i.note ?? '')}</span></div></div>`).join('')}</main>`,
	bars: () => {
		if (items.some((i) => !(i.value >= 0))) fail('Every bar needs a "value" of zero or more.');
		const top = Math.max(...items.map((i) => i.value));
		return `<main class="bars">${items.map((i) => `<div class="side"><div class="name x"><span>${esc(i.name)}</span></div>${i.note ? `<div class="note x"><span>${esc(i.note)}</span></div>` : ''}</div><div class="track"><div class="bar ${i.highlight ? 'hi' : ''}" style="width:calc((100% - 210px)*${i.value / top})"></div><div class="name x"><span>${esc(i.label ?? i.value.toLocaleString('en-US'))}</span></div></div>`).join('')}</main>`;
	},
};

/** Runs in the page: fits the text, then looks for anything a reader would see as broken. */
function fitAndCheck() {
	const width = (font) => {
		const probe = Object.assign(document.createElement('span'), { textContent: 'Handgloves 0123456789' });
		probe.style.cssText = `position:absolute;white-space:nowrap;font:600 40px ${font}`;
		document.body.append(probe);
		const w = probe.getBoundingClientRect().width;
		probe.remove();
		return w;
	};
	// document.fonts.check() says yes to fonts that are not installed, so compare with the fallback.
	const missing = ['Inter', 'JetBrains Mono'].filter((f) => width(`"${f}",serif`) === width('serif'));
	if (missing.length) return [`Missing font: ${missing.join(', ')}. Install with: apt-get install -y fonts-inter fonts-jetbrains-mono`];
	const problems = [];
	const rect = (el) => {
		const range = document.createRange();
		range.selectNodeContents(el);
		return range.getBoundingClientRect();
	};
	for (const line of document.querySelectorAll('.t')) {
		let size = parseFloat(getComputedStyle(line).fontSize);
		while (rect(line).width > 1088 && size > 36) line.style.fontSize = `${--size}px`;
		if (rect(line).width > 1088) problems.push(`Title line too long: "${line.innerText}"`);
	}
	const main = document.querySelector('main');
	const texts = [...main.querySelectorAll('.x > span')];
	const tooBig = () => texts.filter((t) => {
		const [a, holder] = [t.getBoundingClientRect(), t.closest('.box,.row,.track,.side')];
		const [b, style] = [holder.getBoundingClientRect(), getComputedStyle(holder)];
		const cell = holder.matches('.row') ? t.parentElement.getBoundingClientRect() : b;
		return a.left < cell.left - 0.5 || a.right > cell.right - (holder.matches('.box') ? parseFloat(style.paddingRight) : 0) + 0.5 || a.top < b.top || a.bottom > b.bottom;
	});
	let scale = 1.2;
	do {
		scale -= 0.05;
		main.style.setProperty('--s', scale);
	} while (scale > 0.86 && (tooBig().length || main.scrollHeight > main.clientHeight + 1));
	for (const t of tooBig()) problems.push(`Too long for its box: "${t.innerText}"`);
	const seen = [...document.querySelectorAll('.t, .foot, .x > span')].filter((el) => el.innerText.trim()).map((el) => ({ text: el.innerText, r: rect(el) }));
	seen.forEach(({ text, r }, i) => {
		if (r.left < 40 || r.right > 1160 || r.top < 16 || r.bottom > 616) problems.push(`Leaves the frame: "${text}"`);
		for (const other of seen.slice(i + 1)) {
			if (r.left < other.r.right - 1 && other.r.left < r.right - 1 && r.top < other.r.bottom - 1 && other.r.top < r.bottom - 1) problems.push(`Overlap: "${text}" and "${other.text}"`);
		}
	});
	return problems;
}

(async () => {
	const numbers = traceNumbers();
	const unknown = [...numbers.values()].filter((n) => !n.quote).map((n) => n.shown);
	if (unknown.length) fail(`Not in ${article}: ${unknown.join(', ')}. Correct the image or the article; they have to say the same.`);
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
		await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><div class="t t1">${esc(title[0])}</div><div class="t t2">${esc(title[1])}</div>${draw[layout]()}<p class="foot">${esc(caption)}</p>`);
		const problems = await page.evaluate(fitAndCheck);
		if (problems.length) {
			console.error(problems.join('\n') + '\nNothing written. Shorten the text or use fewer items.');
			process.exitCode = 1;
			return;
		}
		await page.screenshot({ path: out });
		console.log(`${out} written. Open it and look at it.`);
		if (numbers.size) console.log('Check that the article means the same thing by each number:');
		for (const { shown, quote } of numbers.values()) console.log(`  ${shown.padEnd(8)}${quote}`);
	} finally {
		await browser.close();
	}
})().catch((error) => fail(error.message));
