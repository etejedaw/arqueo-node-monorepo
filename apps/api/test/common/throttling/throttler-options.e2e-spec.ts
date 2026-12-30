import { INestApplication } from "@nestjs/common";
import { ThrottlerStorage, ThrottlerStorageService } from "@nestjs/throttler";
import request, { Response, Test } from "supertest";
import { App } from "supertest/types";

import { SessionsService } from "../../../src/auth/sessions/sessions.service";
import {
	api,
	createTestApp,
	testApp,
	testMailbox,
	useTestApp
} from "../../helpers/app.helper";
import { createUserWithSession } from "../../helpers/auth.helper";
import { monthPath, setupMonths } from "../../helpers/contacts.helper";
import {
	createContact,
	createUserWithPassword,
	DEFAULT_PASSWORD
} from "../../helpers/factories.helper";
import { expectError } from "../../helpers/http.helper";

const LOGIN_PATH = "/api/v1/auth/login";
const REFRESH_PATH = "/api/v1/auth/refresh";
const LOGOUT_PATH = "/api/v1/auth/logout";
const ME_PATH = "/api/v1/users/me";
const PERIODS_PATH = "/api/v1/periods";
const PASSWORD_PATH = "/api/v1/users/me/password";
const ADA_EMAIL = "ada@arqueo.local";
const WRONG_PASSWORD = "wrong-password";
const NEW_PASSWORD = "Nueva-clave-2026";
const CLOUDFLARE_EDGE_IP = "172.70.10.20";
const DIRECT_CLIENT_IP = "198.51.100.7";
const OTHER_CLIENT_IP = "198.51.100.8";
const LOGIN_LIMIT = 5;
const REFRESH_LIMIT = 30;
const PASSWORD_CHANGE_LIMIT = 3;
const SUMMARY_EMAIL_LIMIT = 10;
const PASSWORD_LINK_LIMIT = 5;
const MONTH = 12;
const GLOBAL_LIMIT = 300;
const MINUTE_SECONDS = 60;
const FIFTEEN_MINUTES_SECONDS = 15 * MINUTE_SECONDS;
const MS_PER_SECOND = 1_000;
const BEHIND_CAPROVER = "1";

let throttlerStorage: ThrottlerStorageService;

const freshThrottlerStorage: ThrottlerStorage = {
	increment: (...args) => throttlerStorage.increment(...args)
};

beforeAll(() => {
	process.env.TRUST_PROXY = BEHIND_CAPROVER;
});

useTestApp({ throttlerStorage: freshThrottlerStorage });

beforeEach(() => {
	throttlerStorage = new ThrottlerStorageService();
});

afterEach(() => {
	throttlerStorage.onApplicationShutdown();
	jest.restoreAllMocks();
});

afterAll(() => {
	delete process.env.TRUST_PROXY;
});

describe("POST /api/v1/auth/login", () => {
	it("blocks the sixth attempt in a minute from the same IP for 15 minutes, even with the right password", async () => {
		await createUserWithPassword(DEFAULT_PASSWORD, { email: ADA_EMAIL });

		await expectWrongLogins(LOGIN_LIMIT, directFrom(DIRECT_CLIENT_IP));
		const response = await login(
			directFrom(DIRECT_CLIENT_IP),
			ADA_EMAIL,
			DEFAULT_PASSWORD
		);

		expectThrottled(response, FIFTEEN_MINUTES_SECONDS);
	});

	it("keeps the IP blocked after the minute and lets it in once the 15 minutes are over", async () => {
		await createUserWithPassword(DEFAULT_PASSWORD, { email: ADA_EMAIL });
		await expectWrongLogins(LOGIN_LIMIT, directFrom(DIRECT_CLIENT_IP));
		expectThrottled(
			await login(
				directFrom(DIRECT_CLIENT_IP),
				ADA_EMAIL,
				DEFAULT_PASSWORD
			),
			FIFTEEN_MINUTES_SECONDS
		);
		const blockedAt = Date.now();

		jest.spyOn(Date, "now").mockReturnValue(
			blockedAt + (MINUTE_SECONDS + 1) * MS_PER_SECOND
		);
		expectThrottled(
			await login(
				directFrom(DIRECT_CLIENT_IP),
				ADA_EMAIL,
				DEFAULT_PASSWORD
			),
			FIFTEEN_MINUTES_SECONDS - MINUTE_SECONDS - 1
		);

		jest.spyOn(Date, "now").mockReturnValue(
			blockedAt + FIFTEEN_MINUTES_SECONDS * MS_PER_SECOND
		);
		const response = await login(
			directFrom(DIRECT_CLIENT_IP),
			ADA_EMAIL,
			DEFAULT_PASSWORD
		);

		expect(response.status).toBe(200);
	});

	it("counts each visitor behind Cloudflare apart, by CF-Connecting-IP", async () => {
		await expectWrongLogins(LOGIN_LIMIT, throughCloudflare("203.0.113.1"));

		expectError(
			await login(throughCloudflare("203.0.113.2"), "user@arqueo.test"),
			401
		);
		expectThrottled(
			await login(throughCloudflare("203.0.113.1"), "user@arqueo.test"),
			FIFTEEN_MINUTES_SECONDS
		);
	});

	it("ignores CF-Connecting-IP when the peer is not Cloudflare, so rotating it does not escape the limit", async () => {
		for (let attempt = 1; attempt <= LOGIN_LIMIT; attempt++) {
			const response = await login(
				{
					...directFrom(DIRECT_CLIENT_IP),
					"CF-Connecting-IP": `203.0.113.${attempt}`
				},
				`user${attempt}@arqueo.test`
			);
			expectError(response, 401);
		}

		const response = await login(
			{
				...directFrom(DIRECT_CLIENT_IP),
				"CF-Connecting-IP": "203.0.113.99"
			},
			"user99@arqueo.test"
		);

		expectThrottled(response, FIFTEEN_MINUTES_SECONDS);
	});

	it("tracks the last X-Forwarded-For entry when X-Real-IP is missing, so a forged first entry does not escape the limit", async () => {
		for (let attempt = 1; attempt <= LOGIN_LIMIT; attempt++) {
			const response = await login(
				{
					"X-Forwarded-For": `203.0.113.${attempt}, ${DIRECT_CLIENT_IP}`
				},
				`user${attempt}@arqueo.test`
			);
			expectError(response, 401);
		}

		expectThrottled(
			await login(
				{ "X-Forwarded-For": `203.0.113.99, ${DIRECT_CLIENT_IP}` },
				"user99@arqueo.test"
			),
			FIFTEEN_MINUTES_SECONDS
		);
		expectError(
			await login(
				{ "X-Forwarded-For": OTHER_CLIENT_IP },
				"user99@arqueo.test"
			),
			401
		);
	});

	it("does not exempt an administrator", async () => {
		await createUserWithPassword(DEFAULT_PASSWORD, {
			email: ADA_EMAIL,
			isAdmin: true
		});

		await expectWrongLogins(LOGIN_LIMIT, directFrom(DIRECT_CLIENT_IP));

		expectThrottled(
			await login(
				directFrom(DIRECT_CLIENT_IP),
				ADA_EMAIL,
				DEFAULT_PASSWORD
			),
			FIFTEEN_MINUTES_SECONDS
		);
	});
});

describe("POST /api/v1/auth/refresh", () => {
	it("counts the refreshes of a session owner from any IP and leaves other owners alone", async () => {
		const { user: ada } = await createUserWithSession();
		const { user: grace } = await createUserWithSession();

		for (let attempt = 1; attempt <= REFRESH_LIMIT; attempt++) {
			const response = await refresh(
				throughCloudflare(`203.0.113.${attempt}`),
				await refreshTokenOf(ada.id)
			);
			expect(response.status).toBe(200);
		}

		expectThrottled(
			await refresh(
				throughCloudflare("203.0.113.99"),
				await refreshTokenOf(ada.id)
			),
			MINUTE_SECONDS
		);
		const graceResponse = await refresh(
			throughCloudflare("203.0.113.99"),
			await refreshTokenOf(grace.id)
		);
		expect(graceResponse.status).toBe(200);
	});

	it("counts by IP the refreshes without a session", async () => {
		for (let attempt = 1; attempt <= REFRESH_LIMIT; attempt++)
			expectError(await refresh(directFrom(DIRECT_CLIENT_IP)), 401);

		expectThrottled(
			await refresh(directFrom(DIRECT_CLIENT_IP)),
			MINUTE_SECONDS
		);
		expectThrottled(
			await refresh(directFrom(DIRECT_CLIENT_IP), "not-a-refresh-token"),
			MINUTE_SECONDS
		);
		expectError(await refresh(directFrom(OTHER_CLIENT_IP)), 401);
	});
});

describe("PATCH /api/v1/users/me/password", () => {
	it.each([
		["a user", false],
		["an administrator", true]
	])(
		"blocks the fourth change in 15 minutes of %s, from any IP",
		async (_, isAdmin) => {
			const { authorization } = await createUserWithSession({ isAdmin });

			for (let attempt = 1; attempt <= PASSWORD_CHANGE_LIMIT; attempt++) {
				const response = await changePassword(
					directFrom(`198.51.100.${attempt}`),
					authorization,
					""
				);
				expectError(response, 422, "VALIDATION_FAILED");
			}

			expectThrottled(
				await changePassword(
					directFrom("198.51.100.99"),
					authorization,
					NEW_PASSWORD
				),
				FIFTEEN_MINUTES_SECONDS
			);
		}
	);

	it("counts each user apart even from the same IP", async () => {
		const ada = await createUserWithSession();
		const grace = await createUserWithSession();

		for (let attempt = 1; attempt <= PASSWORD_CHANGE_LIMIT; attempt++)
			await changePassword(
				directFrom(DIRECT_CLIENT_IP),
				ada.authorization,
				""
			);

		expectThrottled(
			await changePassword(
				directFrom(DIRECT_CLIENT_IP),
				ada.authorization,
				""
			),
			FIFTEEN_MINUTES_SECONDS
		);
		expectError(
			await changePassword(
				directFrom(DIRECT_CLIENT_IP),
				grace.authorization,
				""
			),
			422,
			"VALIDATION_FAILED"
		);
	});

	it("checks the session before counting, so requests without one never use up the limit", async () => {
		for (let attempt = 1; attempt <= PASSWORD_CHANGE_LIMIT + 2; attempt++)
			expectError(
				await changePassword(
					directFrom(DIRECT_CLIENT_IP),
					undefined,
					""
				),
				401,
				"UNAUTHORIZED"
			);
	});
});

describe("POST /api/v1/periods/:year/:month/contacts/:contactId/summary/email", () => {
	it("blocks the eleventh email in 15 minutes of a user, from any IP and to any contact", async () => {
		const ada = await setupMonths(MONTH);
		const grace = await setupMonths(MONTH);

		for (let attempt = 1; attempt <= SUMMARY_EMAIL_LIMIT; attempt++) {
			const response = await emailSummary(
				directFrom(`198.51.100.${attempt}`),
				ada.authorization,
				await contactOf(ada.userId, attempt)
			);
			expect(response.status).toBe(204);
		}

		expectThrottled(
			await emailSummary(
				directFrom("198.51.100.99"),
				ada.authorization,
				await contactOf(ada.userId, 99)
			),
			FIFTEEN_MINUTES_SECONDS
		);
		expect(testMailbox().mails).toHaveLength(SUMMARY_EMAIL_LIMIT);
		expect(
			(
				await emailSummary(
					directFrom("198.51.100.99"),
					grace.authorization,
					await contactOf(grace.userId, 1)
				)
			).status
		).toBe(204);
		expectError(
			await changePassword(
				directFrom("198.51.100.99"),
				ada.authorization,
				""
			),
			422,
			"VALIDATION_FAILED"
		);
	});
});

describe("password links", () => {
	it.each([
		["/api/v1/auth/forgot-password", { email: "nobody@arqueo.test" }, 202],
		[
			"/api/v1/auth/recover-password",
			{ token: "unknown", password: "Arriendo-475000" },
			400
		]
	])(
		"blocks the sixth request in 15 minutes from an IP to %s, without using up the login",
		async (path, body, status) => {
			for (let attempt = 1; attempt <= PASSWORD_LINK_LIMIT; attempt++)
				await api()
					.post(path)
					.set(directFrom(DIRECT_CLIENT_IP))
					.send(body)
					.expect(status);

			expectThrottled(
				await api()
					.post(path)
					.set(directFrom(DIRECT_CLIENT_IP))
					.send(body),
				FIFTEEN_MINUTES_SECONDS
			);
			await api()
				.post(path)
				.set(directFrom(OTHER_CLIENT_IP))
				.send(body)
				.expect(status);
			expectError(
				await login(directFrom(DIRECT_CLIENT_IP), "user@arqueo.test"),
				401
			);
		}
	);
});

describe("limits of different routes", () => {
	it("does not use up the limit of another route when one route is blocked", async () => {
		const { authorization } = await createUserWithSession();
		await expectWrongLogins(LOGIN_LIMIT, directFrom(DIRECT_CLIENT_IP));
		expectThrottled(
			await login(directFrom(DIRECT_CLIENT_IP), "user@arqueo.test"),
			FIFTEEN_MINUTES_SECONDS
		);

		expectError(await refresh(directFrom(DIRECT_CLIENT_IP)), 401);
		expectError(
			await changePassword(
				directFrom(DIRECT_CLIENT_IP),
				authorization,
				""
			),
			422,
			"VALIDATION_FAILED"
		);
	});

	it("leaves the login open when the refreshes of the IP are used up", async () => {
		for (let attempt = 1; attempt <= REFRESH_LIMIT; attempt++)
			await refresh(directFrom(DIRECT_CLIENT_IP));
		expectThrottled(
			await refresh(directFrom(DIRECT_CLIENT_IP)),
			MINUTE_SECONDS
		);

		expectError(
			await login(directFrom(DIRECT_CLIENT_IP), "user@arqueo.test"),
			401
		);
	});

	it("counts the requests of an IP to every route together against the global limit", async () => {
		const paths = [ME_PATH, PERIODS_PATH];
		for (let attempt = 0; attempt < GLOBAL_LIMIT; attempt++) {
			const response = await api()
				.get(paths[attempt % paths.length])
				.set(directFrom(DIRECT_CLIENT_IP));
			expect(response.status).toBe(401);
		}

		expectThrottled(
			await api().post(LOGOUT_PATH).set(directFrom(DIRECT_CLIENT_IP)),
			MINUTE_SECONDS
		);
		expect(
			(await api().get(ME_PATH).set(directFrom(OTHER_CLIENT_IP))).status
		).toBe(401);
	});
});

describe("without a trusted proxy", () => {
	let app: INestApplication<App>;

	beforeAll(async () => {
		delete process.env.TRUST_PROXY;
		app = await createTestApp({ throttlerStorage: freshThrottlerStorage });
	});

	afterAll(async () => {
		await app.close();
		process.env.TRUST_PROXY = BEHIND_CAPROVER;
	});

	it("ignores X-Real-IP and X-Forwarded-For, so nobody reaching the API directly can fake the address", async () => {
		for (let attempt = 1; attempt <= LOGIN_LIMIT; attempt++) {
			const response = await request(app.getHttpServer())
				.post(LOGIN_PATH)
				.set({
					"X-Real-IP": `198.51.100.${attempt}`,
					"X-Forwarded-For": `203.0.113.${attempt}`
				})
				.send({
					email: `user${attempt}@arqueo.test`,
					password: WRONG_PASSWORD
				});
			expectError(response, 401);
		}

		const response = await request(app.getHttpServer())
			.post(LOGIN_PATH)
			.set({
				"X-Real-IP": "198.51.100.99",
				"X-Forwarded-For": "203.0.113.99"
			})
			.send({ email: "user99@arqueo.test", password: WRONG_PASSWORD });

		expectThrottled(response, FIFTEEN_MINUTES_SECONDS);
	});
});

function directFrom(ip: string): Record<string, string> {
	return { "X-Real-IP": ip };
}

function throughCloudflare(visitorIp: string): Record<string, string> {
	return { "X-Real-IP": CLOUDFLARE_EDGE_IP, "CF-Connecting-IP": visitorIp };
}

function login(
	headers: Record<string, string>,
	email: string,
	password = WRONG_PASSWORD
): Test {
	return api().post(LOGIN_PATH).set(headers).send({ email, password });
}

async function expectWrongLogins(
	times: number,
	headers: Record<string, string>
): Promise<void> {
	for (let attempt = 1; attempt <= times; attempt++)
		expectError(
			await login(headers, `user${attempt}@arqueo.test`),
			401,
			"INVALID_CREDENTIALS"
		);
}

function refresh(headers: Record<string, string>, refreshToken?: string): Test {
	const test = api().post(REFRESH_PATH).set(headers);
	return refreshToken === undefined
		? test
		: test.set("Cookie", `refresh_token=${refreshToken}`);
}

async function refreshTokenOf(userId: string): Promise<string> {
	const { token } = await testApp()
		.get(SessionsService)
		.create(userId, { ip: "203.0.113.10", userAgent: null });
	return token;
}

function changePassword(
	headers: Record<string, string>,
	authorization: string | undefined,
	password: string
): Test {
	const test = api()
		.patch(PASSWORD_PATH)
		.set(headers)
		.send({ currentPassword: DEFAULT_PASSWORD, password });
	return authorization === undefined
		? test
		: test.set("Authorization", authorization);
}

async function contactOf(userId: string, number: number): Promise<string> {
	const { id } = await createContact(userId, {
		email: `contact${number}@example.com`
	});
	return id;
}

function emailSummary(
	headers: Record<string, string>,
	authorization: string,
	contactId: string
): Test {
	return api()
		.post(
			`/api/v1${monthPath(MONTH, `/contacts/${contactId}/summary/email`)}`
		)
		.set({ ...headers, Authorization: authorization });
}

function expectThrottled(response: Response, retryAfterSeconds: number): void {
	expect(response.body).toEqual({
		statusCode: 429,
		code: "TOO_MANY_REQUESTS",
		message: "Too many attempts. Wait a moment and try again"
	});
	expect(response.status).toBe(429);
	expect(response.headers["retry-after"]).toBe(String(retryAfterSeconds));
}
