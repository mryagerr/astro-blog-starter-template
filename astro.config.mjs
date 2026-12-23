// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

import cloudflare from "@astrojs/cloudflare";
import { rehypeResponsiveImages } from "./src/utils/rehypeResponsiveImages.ts";
import { rehypeScrollableTables } from "./src/utils/rehypeScrollableTables.ts";
import { rehypeStripComments } from "./src/utils/rehypeStripComments.ts";

// https://astro.build/config
export default defineConfig({
	site: "https://lowhangingdata.com",
	trailingSlash: "always",
	integrations: [mdx()],
	markdown: {
		rehypePlugins: [rehypeResponsiveImages, rehypeScrollableTables, rehypeStripComments],
	},
	adapter: cloudflare({
		platformProxy: {
			enabled: true,
		},
	}),
});
