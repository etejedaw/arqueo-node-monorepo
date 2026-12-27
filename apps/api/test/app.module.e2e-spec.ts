import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";

import { createTestApp } from "./helpers/app.helper";
import { expectError } from "./helpers/http.helper";
import {
	createWebBuild,
	HASHED_SCRIPT,
	INDEX_HTML,
	removeWebBuild
} from "./helpers/web-build.helper";

const NEVER_CACHE = "no-cache, no-store, must-revalidate";
const CACHE_FOREVER = "public, max-age=31536000, immutable";
const REVALIDATE = "no-cache";

describe("frontend served by the API", () => {
	let app: INestApplication<App>;
	let buildPath: string;

	beforeAll(async () => {
		buildPath = createWebBuild();
		process.env.WEB_DIST_PATH = buildPath;
		app = await createTestApp();
	});

	afterAll(async () => {
		await app.close();
		delete process.env.WEB_DIST_PATH;
		removeWebBuild(buildPath);
	});

	function web() {
		return request(app.getHttpServer());
	}

	it.each([
		"/",
		"/index.html",
		"/meses/2026-01",
		"/login?next=%2Fmeses",
		"/v1/periods",
		"/apiary"
	])("answers %s with index.html and never caches it", async path => {
		const response = await web().get(path);

		expect(response.status).toBe(200);
		expect(response.headers["content-type"]).toMatch(/^text\/html/);
		expect(response.headers["cache-control"]).toBe(NEVER_CACHE);
		expect(response.text).toBe(INDEX_HTML);
	});

	it("caches a file with a content hash forever", async () => {
		const response = await web().get("/main-ABCD1234.js");

		expect(response.status).toBe(200);
		expect(response.headers["content-type"]).toMatch(
			/^application\/javascript|^text\/javascript/
		);
		expect(response.headers["cache-control"]).toBe(CACHE_FOREVER);
		expect(response.text).toBe(HASHED_SCRIPT);
	});

	it.each(["/ngsw-worker.js", "/manifest.webmanifest", "/theme.js"])(
		"never caches %s",
		async path => {
			const response = await web().get(path);

			expect(response.status).toBe(200);
			expect(response.headers["cache-control"]).toBe(NEVER_CACHE);
		}
	);

	it("revalidates a font without a content hash with its ETag", async () => {
		const response = await web().get("/fonts/x.woff2");

		expect(response.status).toBe(200);
		expect(response.headers["cache-control"]).toBe(REVALIDATE);
		expect(response.headers.etag).toEqual(expect.any(String));

		const revalidated = await web()
			.get("/fonts/x.woff2")
			.set("If-None-Match", response.headers.etag);

		expect(revalidated.status).toBe(304);
	});

	it.each([
		"/api",
		"/api/v1",
		"/api/v1/no-existe",
		"/api/v1/meses/2026-01",
		"/api/v1/index.html",
		"/api/v2/periods"
	])("answers %s with the API 404 and not with index.html", async path => {
		const response = await web().get(path);

		expectError(response, 404, "NOT_FOUND");
	});

	it("keeps answering the API routes", async () => {
		const response = await web().get("/api/v1/periods");

		expectError(response, 401, "UNAUTHORIZED");
	});
});

describe("API without WEB_DIST_PATH", () => {
	let app: INestApplication<App>;

	beforeAll(async () => {
		app = await createTestApp();
	});

	afterAll(async () => {
		await app.close();
	});

	it.each(["/", "/meses/2026-01"])(
		"answers %s with 404 and no frontend, because only /api belongs to the API",
		async path => {
			const response = await request(app.getHttpServer()).get(path);

			expect(response.status).toBe(404);
			expect(response.text).not.toBe(INDEX_HTML);
		}
	);

	it("keeps the API 404 under /api", async () => {
		const response = await request(app.getHttpServer()).get(
			"/api/v1/no-existe"
		);

		expectError(response, 404, "NOT_FOUND");
	});
});
