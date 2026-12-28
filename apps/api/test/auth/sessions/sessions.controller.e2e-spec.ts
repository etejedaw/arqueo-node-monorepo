import { randomUUID } from "node:crypto";

import type { Response } from "supertest";

import { api, useTestApp } from "../../helpers/app.helper";
import {
	bearer,
	createUserWithSession,
	loginOverHttp,
	refreshOverHttp,
	signAccessToken
} from "../../helpers/auth.helper";
import {
	createUserWithPassword,
	DEFAULT_PASSWORD
} from "../../helpers/factories.helper";
import {
	expectError,
	expectValidationError,
	keysOf
} from "../../helpers/http.helper";

const ME_PATH = "/api/v1/users/me";
const SESSIONS_PATH = "/api/v1/users/me/sessions";
const FIREFOX = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15) Firefox/140.0";

interface SessionBody {
	id: string;
	userAgent: string | null;
	createdAt: string;
	lastUsedAt: string;
	isCurrent: boolean;
}

useTestApp();

describe("GET /api/v1/users/me/sessions", () => {
	it("lists the devices of the user, the current one first, without any token", async () => {
		const user = await createUserWithPassword();
		const { authorization } = await loginOverHttp(user.email);
		await loginOverHttp(user.email);
		await createUserWithSession();

		const response = await list(authorization);

		expect(response.status).toBe(200);
		expect(sessionsOf(response)).toHaveLength(2);
		expect(sessionsOf(response).map(({ isCurrent }) => isCurrent)).toEqual([
			true,
			false
		]);
		expect(keysOf(sessionsOf(response)[0])).toEqual([
			"createdAt",
			"id",
			"isCurrent",
			"lastUsedAt",
			"userAgent"
		]);
	});

	it("remembers the browser of the login", async () => {
		const user = await createUserWithPassword();
		const login = await api()
			.post("/api/v1/auth/login")
			.set("User-Agent", FIREFOX)
			.send({ email: user.email, password: DEFAULT_PASSWORD })
			.expect(200);
		const { accessToken } = login.body as { accessToken: string };

		const [session] = sessionsOf(await list(bearer(accessToken)));

		expect(session.userAgent).toBe(FIREFOX);
	});

	it("keeps one device along its refreshes", async () => {
		const user = await createUserWithPassword();
		const opened = await loginOverHttp(user.email);
		const refreshed = await refreshOverHttp(opened.refreshToken);

		const sessions = sessionsOf(await list(refreshed.authorization));

		expect(sessions).toHaveLength(1);
		expect(sessions[0].isCurrent).toBe(true);
	});

	it("rejects a request without a session", async () => {
		expectError(await api().get(SESSIONS_PATH), 401, "UNAUTHORIZED");
	});
});

describe("DELETE /api/v1/users/me/sessions/:id", () => {
	it("closes another device at once, for its access token and its refresh token", async () => {
		const user = await createUserWithPassword();
		const laptop = await loginOverHttp(user.email);
		const phone = await loginOverHttp(user.email);
		const phoneId = await currentSessionId(phone.authorization);

		await close(laptop.authorization, phoneId).expect(204);

		expectError(await me(phone.authorization), 401, "UNAUTHORIZED");
		expectError(
			await api()
				.post("/api/v1/auth/refresh")
				.set("Cookie", `refresh_token=${phone.refreshToken}`),
			401,
			"INVALID_REFRESH_TOKEN"
		);
		expect((await me(laptop.authorization)).status).toBe(200);
	});

	it("answers 404 the second time", async () => {
		const { user, authorization } = await createUserWithSession();
		const other = await currentSessionId(
			bearer(await signAccessToken(user.id))
		);
		await close(authorization, other).expect(204);

		expectError(
			await close(authorization, other),
			404,
			"SESSION_NOT_FOUND"
		);
	});

	it("answers the same 404 for the session of another user, and keeps it open", async () => {
		const ada = await createUserWithSession();
		const grace = await createUserWithSession();

		const foreign = await close(
			ada.authorization,
			await currentSessionId(grace.authorization)
		);
		const missing = await close(ada.authorization, randomUUID());

		expectError(foreign, 404, "SESSION_NOT_FOUND");
		expect(foreign.body).toEqual(missing.body);
		expect((await me(grace.authorization)).status).toBe(200);
	});
});

describe("DELETE /api/v1/users/me/sessions", () => {
	it("closes the other devices and keeps the current one and those of other users", async () => {
		const { user, authorization } = await createUserWithSession();
		const other = bearer(await signAccessToken(user.id));
		const bystander = await createUserWithSession();

		await closeMany(authorization, "others").expect(204);

		expect((await me(authorization)).status).toBe(200);
		expectError(await me(other), 401, "UNAUTHORIZED");
		expect((await me(bystander.authorization)).status).toBe(200);
	});

	it("closes every device, the current one too", async () => {
		const { user, authorization } = await createUserWithSession();
		const other = bearer(await signAccessToken(user.id));

		await closeMany(authorization, "all").expect(204);

		expectError(await me(authorization), 401, "UNAUTHORIZED");
		expectError(await me(other), 401, "UNAUTHORIZED");
	});

	it("answers no server error when two devices close each other at once", async () => {
		const { user, authorization } = await createUserWithSession();
		const other = bearer(await signAccessToken(user.id));

		const responses = await Promise.all([
			closeMany(authorization, "others"),
			closeMany(other, "others")
		]);

		for (const { status } of responses)
			expect([204, 401]).toContain(status);
	});

	it.each([undefined, "", "mine"])(
		"rejects the scope %s and closes nothing",
		async scope => {
			const { user, authorization } = await createUserWithSession();
			const other = bearer(await signAccessToken(user.id));

			expectValidationError(await closeMany(authorization, scope), [
				"scope"
			]);
			expect((await me(other)).status).toBe(200);
		}
	);
});

function list(authorization: string) {
	return api().get(SESSIONS_PATH).set("Authorization", authorization);
}

function me(authorization: string) {
	return api().get(ME_PATH).set("Authorization", authorization);
}

function close(authorization: string, id: string) {
	return api()
		.delete(`${SESSIONS_PATH}/${id}`)
		.set("Authorization", authorization);
}

function closeMany(authorization: string, scope: string | undefined) {
	return api()
		.delete(SESSIONS_PATH)
		.query({ scope })
		.set("Authorization", authorization);
}

function sessionsOf(response: Response): SessionBody[] {
	return response.body as SessionBody[];
}

async function currentSessionId(authorization: string): Promise<string> {
	const current = sessionsOf(await list(authorization)).find(
		({ isCurrent }) => isCurrent
	);

	return current?.id ?? "";
}
