import { webCacheControlOf } from "../../../src/common/web/web-cache-control";

const NEVER_CACHE = "no-cache, no-store, must-revalidate";
const CACHE_FOREVER = "public, max-age=31536000, immutable";
const REVALIDATE = "no-cache";

describe("webCacheControlOf", () => {
	it.each([
		"index.html",
		"ngsw-worker.js",
		"ngsw.json",
		"safety-worker.js",
		"worker-basic.min.js",
		"manifest.webmanifest",
		"theme.js"
	])("never caches %s, which names the rest of the build", file => {
		expect(webCacheControlOf(file)).toBe(NEVER_CACHE);
	});

	it.each([
		"main-OC5SFVYZ.js",
		"polyfills-B6TNHZQ6.js",
		"styles-Z6GAJIF3.css",
		"chunk-xnXKW1ps.js",
		"chunk-BUwhc-4_.js",
		"chunk-Bon_S_7K.js",
		"media/material-icons-JLIDJUWE.woff2",
		"media/material-icons-LEZCGFVT.woff"
	])("caches %s forever, its name changes with its content", file => {
		expect(webCacheControlOf(file)).toBe(CACHE_FOREVER);
	});

	it.each([
		"favicon.svg",
		"fonts/inter-latin.woff2",
		"fonts/inter-tight-latin-ext.woff2",
		"fonts/inter.css",
		"icons/icon-192x192.png",
		"icons/icon-ABCD1234.png",
		"main.js",
		"chunk-ABC.js",
		"nested/index.html",
		"nested/main-OC5SFVYZ.js"
	])("revalidates %s, its name stays the same between builds", file => {
		expect(webCacheControlOf(file)).toBe(REVALIDATE);
	});
});
