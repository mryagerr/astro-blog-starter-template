import { describe, it, expect } from 'vitest';
import { rehypeStripComments } from './rehypeStripComments';
import type { HastNode } from './rehypeResponsiveImages';

const text = (value: string): HastNode => ({ type: 'text', value });
const raw = (value: string): HastNode => ({ type: 'raw', value });
const root = (...children: HastNode[]): HastNode => ({ type: 'root', children });

describe('rehypeStripComments', () => {
	const transform = rehypeStripComments();

	it('removes a raw node that is only a comment', () => {
		const tree = root(text('before'), raw('<!-- TODO(michael): private note -->'), text('after'));
		transform(tree);
		expect(tree.children).toEqual([text('before'), text('after')]);
	});

	it('removes a comment that spans several lines', () => {
		const tree = root(raw('<!-- first line\nsecond line -->'));
		transform(tree);
		expect(tree.children).toEqual([]);
	});

	it('keeps the rest of a raw node that contains a comment', () => {
		const tree = root(raw('<b>kept</b><!-- one --><i>also kept</i><!-- two -->'));
		transform(tree);
		expect(tree.children).toEqual([raw('<b>kept</b><i>also kept</i>')]);
	});

	it('removes comment nodes', () => {
		const tree = root({ type: 'comment', value: ' note ' }, text('kept'));
		transform(tree);
		expect(tree.children).toEqual([text('kept')]);
	});

	it('removes comments nested inside other elements', () => {
		const paragraph: HastNode = { type: 'element', tagName: 'p', children: [text('kept'), raw('<!-- note -->')] };
		transform(root(paragraph));
		expect(paragraph.children).toEqual([text('kept')]);
	});

	it('leaves raw HTML without comments alone', () => {
		const tree = root(raw('<details open>'), raw('\n'));
		transform(tree);
		expect(tree.children).toEqual([raw('<details open>'), raw('\n')]);
	});

	it('keeps comments shown as text in code samples', () => {
		const code: HastNode = { type: 'element', tagName: 'code', children: [text('<!-- an example -->')] };
		transform(root(code));
		expect(code.children).toEqual([text('<!-- an example -->')]);
	});
});
