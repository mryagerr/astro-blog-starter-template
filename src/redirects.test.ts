import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// public/_redirects is hand-written, so a typo or a renamed article would only
// show up as a 404 or a redirect chain in Search Console.
const rules = readFileSync('public/_redirects', 'utf8')
	.split('\n')
	.map((line) => line.trim())
	.filter((line) => line !== '' && !line.startsWith('#'))
	.map((line) => {
		const [from, to, status] = line.split(/\s+/);
		return { from, to, status };
	});

const articlePaths = new Set(
	readdirSync('src/content/blog')
		.filter((file) => /\.mdx?$/.test(file))
		.map((file) => `/article/${file.replace(/\.mdx?$/, '')}/`),
);

describe('public/_redirects', () => {
	it('uses permanent redirects only', () => {
		expect(rules.filter((rule) => rule.status !== '301')).toEqual([]);
	});

	it('sends every article redirect to an article that exists', () => {
		const targets = rules
			.map((rule) => rule.to)
			.filter((to) => /^\/article\/[^:]+\/$/.test(to));
		expect(targets.length).toBeGreaterThan(0);
		expect(targets.filter((to) => !articlePaths.has(to))).toEqual([]);
	});

	it('never redirects to another redirect', () => {
		const sources = new Set(rules.map((rule) => rule.from));
		expect(rules.filter((rule) => sources.has(rule.to))).toEqual([]);
	});

	it('never redirects away from a live article', () => {
		expect(rules.filter((rule) => articlePaths.has(rule.from))).toEqual([]);
	});
});
