// @ts-check
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
	site: "https://arqueo.web.etejeda.dev",
	integrations: [sitemap()],
	vite: {
		plugins: [tailwindcss()],
		build: {
			assetsInlineLimit: 0
		}
	}
});
