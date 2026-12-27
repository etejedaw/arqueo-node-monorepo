import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";

import { createTestApp } from "./helpers/app.helper";
import {
	createWebBuild,
	HASHED_SCRIPT,
	removeWebBuild
} from "./helpers/web-build.helper";

describe("configureApp", () => {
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

	it.each(["/", "/main-ABCD1234.js", "/api/v1/no-existe"])(
		"sends the default Content-Security-Policy with %s",
		async path => {
			const response = await web().get(path);

			expect(response.headers["content-security-policy"]).toContain(
				"script-src 'self'"
			);
			expect(response.headers["content-security-policy"]).toContain(
				"default-src 'self'"
			);
		}
	);

	it("compresses a large response with gzip when the client accepts it", async () => {
		const response = await web()
			.get("/main-ABCD1234.js")
			.set("Accept-Encoding", "gzip");

		expect(response.status).toBe(200);
		expect(response.headers["content-encoding"]).toBe("gzip");
		expect(response.text).toBe(HASHED_SCRIPT);
	});

	it("does not compress when the client does not accept it", async () => {
		const response = await web()
			.get("/main-ABCD1234.js")
			.set("Accept-Encoding", "identity");

		expect(response.status).toBe(200);
		expect(response.headers["content-encoding"]).toBeUndefined();
		expect(response.text).toBe(HASHED_SCRIPT);
	});
});
