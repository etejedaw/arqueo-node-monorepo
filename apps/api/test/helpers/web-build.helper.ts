import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const INDEX_HTML =
	'<!doctype html><html><head><script src="theme.js"></script></head><body><app-root></app-root></body></html>';

export const HASHED_SCRIPT = `console.log("${"arqueo ".repeat(400)}");`;

const BUILD_FILES: Record<string, string> = {
	"index.html": INDEX_HTML,
	"main-ABCD1234.js": HASHED_SCRIPT,
	"ngsw-worker.js": "self.addEventListener('fetch', () => {});",
	"manifest.webmanifest": '{"name":"Arqueo"}',
	"theme.js": "document.documentElement.dataset.theme = 'arqueo-dia';",
	"fonts/x.woff2": "font"
};

export function createWebBuild(): string {
	const buildPath = mkdtempSync(join(tmpdir(), "arqueo-web-"));
	for (const [file, content] of Object.entries(BUILD_FILES)) {
		const filePath = join(buildPath, file);
		mkdirSync(dirname(filePath), { recursive: true });
		writeFileSync(filePath, content);
	}

	return buildPath;
}

export function removeWebBuild(buildPath: string): void {
	rmSync(buildPath, { recursive: true, force: true });
}
