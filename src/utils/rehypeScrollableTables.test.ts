import { describe, it, expect } from 'vitest';
import { rehypeScrollableTables } from './rehypeScrollableTables';
import type { HastNode } from './rehypeResponsiveImages';

const el = (tagName: string, ...children: HastNode[]): HastNode => ({ type: 'element', tagName, properties: {}, children });
const root = (...children: HastNode[]): HastNode => ({ type: 'root', children });

describe('rehypeScrollableTables', () => {
	const transform = rehypeScrollableTables();

	it('wraps a table in a div with the table-scroll class', () => {
		const table = el('table', el('tbody'));
		const tree = root(table);
		transform(tree);
		expect(tree.children).toHaveLength(1);
		expect(tree.children![0].tagName).toBe('div');
		expect(tree.children![0].properties).toEqual({ className: ['table-scroll'] });
		expect(tree.children![0].children).toEqual([table]);
	});

	it('wraps each table once and keeps the order of everything around it', () => {
		const tree = root(el('p'), el('table'), el('h2'), el('table'));
		transform(tree);
		expect(tree.children!.map((n) => n.tagName)).toEqual(['p', 'div', 'h2', 'div']);
		expect(tree.children![1].children!.map((n) => n.tagName)).toEqual(['table']);
	});

	it('wraps a table nested inside another element', () => {
		const quote = el('blockquote', el('table'));
		transform(root(quote));
		expect(quote.children![0].tagName).toBe('div');
	});

	it('leaves a page without tables alone', () => {
		const tree = root(el('p', { type: 'text', value: 'text' }));
		const before = structuredClone(tree);
		transform(tree);
		expect(tree).toEqual(before);
	});
});
