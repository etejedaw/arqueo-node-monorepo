const NEVER_CACHE = "no-cache, no-store, must-revalidate";
const CACHE_FOREVER = "public, max-age=31536000, immutable";
const REVALIDATE = "no-cache";

const ENTRY_FILES = new Set([
	"index.html",
	"ngsw-worker.js",
	"ngsw.json",
	"safety-worker.js",
	"worker-basic.min.js",
	"manifest.webmanifest",
	"theme.js"
]);

// main-OC5SFVYZ.js, chunk-BUwhc-4_.js, media/material-icons-JLIDJUWE.woff2
const CONTENT_HASHED_BUILD_FILE =
	/^(?:main|polyfills|styles|chunk|media\/.+)-[\w-]{8}\.\w+$/;

export function webCacheControlOf(buildFilePath: string): string {
	if (ENTRY_FILES.has(buildFilePath)) return NEVER_CACHE;
	if (CONTENT_HASHED_BUILD_FILE.test(buildFilePath)) return CACHE_FOREVER;

	return REVALIDATE;
}
