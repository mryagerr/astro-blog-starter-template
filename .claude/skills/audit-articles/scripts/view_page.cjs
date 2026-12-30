#!/usr/bin/env node
/*
Look at a page the way readers will see it.

usage: node view_page.cjs PATH [phone|desktop] [dark] [--out FOLDER] [--base http://127.0.0.1:8799]
       node view_page.cjs --widths PATH [PATH ...]            check 14 window widths, no pictures

Start the site first, and leave it running:
  npx astro build && npx wrangler dev --port 8799 --ip 127.0.0.1

The first form saves the whole page as readable slices and reports sideways overflow and broken
images. The second one is for style changes: it lists every width at which the page is wider
than the window or its content is off-center. Outside requests are blocked, so web fonts fall back.
Needs Playwright.
*/
const { chromium } = require('playwright');
const path = require('node:path');

const args = process.argv.slice(2);
const take = (flag, fallback) => {
	const i = args.indexOf(flag);
	return i < 0 ? fallback : args.splice(i, 2)[1];
};
const base = take('--base', 'http://127.0.0.1:8799');
const out = take('--out', '.');
const widthsOnly = args.includes('--widths');
const paths = args.filter((a) => a.startsWith('/'));
if (!paths.length) {
	console.error('usage: node view_page.cjs PATH [phone|desktop] [dark] | --widths PATH ...');
	process.exit(2);
}

async function open(browser, url, options) {
	const page = await browser.newPage(options);
	await page.route('**/*', (r) => (r.request().url().startsWith(base) || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
	const response = await page.goto(base + url, { waitUntil: 'load' });
	if (!response.ok() && !url.startsWith('/404')) throw new Error(`${url} answered ${response.status()}`);
	return page;
}

async function slices(browser, url) {
	const phone = args.includes('phone');
	const viewport = phone ? { width: 390, height: 844 } : { width: 1000, height: 800 };
	const page = await open(browser, url, { viewport, colorScheme: args.includes('dark') ? 'dark' : 'light' });
	await page.evaluate(async () => {
		for (const image of document.images) {
			image.loading = 'eager';
			await image.decode().catch(() => {});
		}
	});
	const [height, overflow, broken] = await page.evaluate(() => [
		document.documentElement.scrollHeight,
		document.documentElement.scrollWidth - innerWidth,
		[...document.images].filter((i) => !i.naturalWidth).map((i) => i.src),
	]);
	await page.addStyleTag({ content: 'header{position:static!important}' });   // or it repeats on every slice
	const name = [url.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home', phone ? 'phone' : 'desktop', args.includes('dark') ? 'dark' : ''].filter(Boolean).join('-');
	const step = phone ? 1700 : 1500;
	for (let y = 0, n = 1; y < height; y += step, n++) {
		const file = path.join(out, `${name}-${n}.png`);
		await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y, width: viewport.width, height: Math.min(step, height - y) } });
		console.log(file);
	}
	console.log(`too wide by ${Math.max(0, overflow)}px; broken images: ${broken.join(', ') || 'none'}`);
	return overflow > 0 || broken.length > 0;
}

async function widths(browser, url) {
	const wrong = [];
	const all = [360, 390, 480, 481, 600, 720, 721, 768, 900, 1024, 1180, 1280, 1440, 1920];
	const page = await open(browser, url, { viewport: { width: 390, height: 800 } });
	for (const width of all) {
		await page.setViewportSize({ width, height: 800 });
		const [over, left, right] = await page.evaluate(() => {
			const main = document.querySelector('main');
			const box = main.getBoundingClientRect();
			const style = getComputedStyle(main);
			return [document.documentElement.scrollWidth - innerWidth, Math.round(box.left + parseFloat(style.paddingLeft)), Math.round(innerWidth - box.right + parseFloat(style.paddingRight))];
		});
		if (over > 0 || Math.abs(left - right) > 1) wrong.push(`${width}px (left ${left}, right ${right}, too wide by ${Math.max(0, over)})`);
	}
	console.log(`${url}: ${wrong.length ? 'WRONG at ' + wrong.join('; ') : `fine at all ${all.length} widths`}`);
	return wrong.length > 0;
}

(async () => {
	const browser = await chromium.launch();
	try {
		const results = await Promise.all(paths.map((p) => (widthsOnly ? widths(browser, p) : slices(browser, p))));
		process.exitCode = results.some(Boolean) ? 1 : 0;
	} finally {
		await browser.close();
	}
})().catch((error) => {
	console.error(String(error.message).includes('ERR_CONNECTION_REFUSED') ? `Nothing is running at ${base}. Start the site first (see the top of this file).` : error.message);
	process.exit(2);
});
