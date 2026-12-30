import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

export interface HastNode {
	type: string;
	tagName?: string;
	value?: string;
	properties?: Record<string, unknown>;
	children?: HastNode[];
}

const PNG_SIGNATURE = '89504e470d0a1a0a';

/** Pixel size of a PNG, read from its header. Null if the file is missing or isn't a PNG. */
export function pngSize(path: string): { width: number; height: number } | null {
	if (!existsSync(path)) return null;
	const header = Buffer.alloc(24);
	const file = openSync(path, 'r');
	try {
		readSync(file, header, 0, 24, 0);
	} finally {
		closeSync(file);
	}
	if (header.toString('hex', 0, 8) !== PNG_SIGNATURE) return null;
	return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
}

/**
 * Rehype plugin for every <img> in Markdown/MDX:
 * - adds loading="lazy" and decoding="async"
 * - adds width and height to PNGs served from public/, so the browser keeps
 *   their space free and the text doesn't jump when they load
 * It never overrides attributes that are already there.
 */
export function rehypeResponsiveImages({ publicDir = 'public' }: { publicDir?: string } = {}) {
	return function (tree: HastNode) {
		function visit(node: HastNode) {
			if (node.type === 'element' && node.tagName === 'img') {
				node.properties ??= {};
				node.properties.loading ??= 'lazy';
				node.properties.decoding ??= 'async';

				const { src, width, height } = node.properties;
				if (typeof src === 'string' && /^\/[^/].*\.png$/i.test(src) && width == null && height == null) {
					Object.assign(node.properties, pngSize(join(publicDir, src)));
				}
			}
			if (node.children) {
				node.children.forEach(visit);
			}
		}
		visit(tree);
	};
}
