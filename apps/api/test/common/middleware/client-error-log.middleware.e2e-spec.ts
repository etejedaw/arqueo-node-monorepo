import { Logger } from "@nestjs/common";

import { api, useTestApp } from "../../helpers/app.helper";
import { createUserWithSession } from "../../helpers/auth.helper";

const PROFILE_PATH = "/api/v1/users/me";
const PERIODS_PATH = "/api/v1/periods";

useTestApp();

describe("Client error log", () => {
	let warn: jest.SpyInstance;

	beforeEach(() => {
		warn = jest.spyOn(Logger.prototype, "warn").mockImplementation();
	});

	afterEach(() => {
		warn.mockRestore();
	});

	function clientErrorLines(): string[] {
		return warn.mock.calls
			.map(([message]) => String(message))
			.filter(
				message =>
					message.startsWith("GET ") || message.startsWith("POST ")
			);
	}

	it("logs a 401 with its code", async () => {
		const response = await api().get(PROFILE_PATH);

		expect(response.status).toBe(401);
		expect(clientErrorLines()).toEqual([
			expect.stringMatching(
				/^GET \/api\/v1\/users\/me 401 UNAUTHORIZED ip=\S+$/
			)
		]);
	});

	it("logs a 415 rejected by a middleware, with the user unknown yet", async () => {
		const { authorization } = await createUserWithSession();

		const response = await api()
			.post(PERIODS_PATH)
			.set("Authorization", authorization)
			.set("Content-Type", "text/plain")
			.send("year=2026");

		expect(response.status).toBe(415);
		expect(clientErrorLines()).toEqual([
			expect.stringMatching(
				/^POST \/api\/v1\/periods 415 UNSUPPORTED_MEDIA_TYPE ip=\S+$/
			)
		]);
	});

	it("logs a 422 with the authenticated user", async () => {
		const { user, authorization } = await createUserWithSession();

		const response = await api()
			.post(PERIODS_PATH)
			.set("Authorization", authorization)
			.send({ year: "not-a-year" });

		expect(response.status).toBe(422);
		expect(clientErrorLines()).toEqual([
			expect.stringMatching(
				new RegExp(
					`^POST /api/v1/periods 422 \\S+ user=${user.id} ip=\\S+$`
				)
			)
		]);
	});

	it("does not log a successful request", async () => {
		const { authorization } = await createUserWithSession();

		const response = await api()
			.get(PROFILE_PATH)
			.set("Authorization", authorization);

		expect(response.status).toBe(200);
		expect(clientErrorLines()).toEqual([]);
	});
});
