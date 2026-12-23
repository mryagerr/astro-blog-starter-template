import type { HastNode } from './rehypeResponsiveImages';

const HTML_COMMENT = /<!--[\s\S]*?-->/g;

/**
 * Rehype plugin that removes HTML comments from Markdown/MDX output, so author
 * notes such as `<!-- TODO(...) -->` never reach the published page source.
 *
 * Astro runs user plugins before raw HTML is parsed, so a comment written in
 * Markdown usually arrives as a `raw` node rather than a `comment` node. Both
 * are handled. Comments shown inside code samples are text, and are kept.
 */
export function rehypeStripComments() {
	return function (tree: HastNode) {
		function visit(node: HastNode) {
			if (!node.children) return;
			node.children = node.children.filter((child) => {
				if (child.type === 'comment') return false;
				if (child.type === 'raw' && child.value?.includes('<!--')) {
					child.value = child.value.replace(HTML_COMMENT, '');
					return child.value.trim() !== '';
				}
				visit(child);
				return true;
			});
		}
		visit(tree);
	};
}
