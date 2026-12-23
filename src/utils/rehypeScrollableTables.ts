import type { HastNode } from './rehypeResponsiveImages';

/**
 * Rehype plugin that wraps every Markdown table in <div class="table-scroll">,
 * so a table wider than the screen scrolls inside its own box instead of
 * making the whole page scroll sideways.
 *
 * A wrapper is used, rather than `display: block` on the table, because
 * changing a table's display can hide its rows and columns from screen readers.
 */
export function rehypeScrollableTables() {
	return function (tree: HastNode) {
		function visit(node: HastNode) {
			if (!node.children) return;
			node.children = node.children.map((child) => {
				if (child.type === 'element' && child.tagName === 'table') {
					return {
						type: 'element',
						tagName: 'div',
						properties: { className: ['table-scroll'] },
						children: [child],
					};
				}
				visit(child);
				return child;
			});
		}
		visit(tree);
	};
}
