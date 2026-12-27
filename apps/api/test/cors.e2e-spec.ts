import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";

import { createTestApp } from "./helpers/app.helper";

const ALLOWED_ORIGIN = "https://app.example";
const FOREIGN_ORIGIN = "https://evil.example";

describe("CORS", () => {
	let app: INestApplication<App>;

	afterEach(async () => {
		await app.close();
		process.env.CORS_ORIGINS = "";
	});

	function preflight(origin: string) {
		return request(app.getHttpServer())
			.options("/api/v1/auth/login")
			.set("Origin", origin)
			.set("Access-Control-Request-Method", "POST");
	}

	function get(origin: string) {
		return request(app.getHttpServer())
			.get("/api/v1/no-existe")
			.set("Origin", origin);
	}

	describe("without CORS_ORIGINS", () => {
		beforeEach(async () => {
			process.env.CORS_ORIGINS = "";
			app = await createTestApp();
		});

		it("sends no Access-Control-Allow headers on a preflight", async () => {
			const response = await preflight(FOREIGN_ORIGIN);

			expect(response.headers).not.toHaveProperty(
				"access-control-allow-origin"
			);
			expect(response.headers).not.toHaveProperty(
				"access-control-allow-credentials"
			);
		});

		it("sends no Access-Control-Allow headers on a foreign origin request", async () => {
			const response = await get(FOREIGN_ORIGIN);

			expect(response.headers).not.toHaveProperty(
				"access-control-allow-origin"
			);
			expect(response.headers).not.toHaveProperty(
				"access-control-allow-credentials"
			);
		});
	});

	describe("with CORS_ORIGINS", () => {
		beforeEach(async () => {
			process.env.CORS_ORIGINS = ALLOWED_ORIGIN;
			app = await createTestApp();
		});

		it("allows the listed origin on a preflight and a request", async () => {
			const preflightResponse = await preflight(ALLOWED_ORIGIN);
			const getResponse = await get(ALLOWED_ORIGIN);

			expect(
				preflightResponse.headers["access-control-allow-origin"]
			).toBe(ALLOWED_ORIGIN);
			expect(getResponse.headers["access-control-allow-origin"]).toBe(
				ALLOWED_ORIGIN
			);
		});

		it("does not allow another origin", async () => {
			const preflightResponse = await preflight(FOREIGN_ORIGIN);
			const getResponse = await get(FOREIGN_ORIGIN);

			expect(preflightResponse.headers).not.toHaveProperty(
				"access-control-allow-origin"
			);
			expect(getResponse.headers).not.toHaveProperty(
				"access-control-allow-origin"
			);
		});
	});
});
