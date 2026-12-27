import type { Response } from "supertest";

import {
	MAX_FAILED_ATTEMPTS_PER_EMAIL,
	MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP
} from "../../../src/auth/lockouts/lockouts.constants";
import { api, useTestApp } from "../../helpers/app.helper";
import {
	createUserWithPassword,
	DEFAULT_PASSWORD
} from "../../helpers/factories.helper";
import { expectError } from "../../helpers/http.helper";

const LOGIN_PATH = "/api/v1/auth/login";
const ADA_EMAIL = "ada@arqueo.local";
const WRONG_PASSWORD = "wrong-password";
const CLOUDFLARE_EDGE_IP = "172.70.10.20";
const DIRECT_CLIENT_IP = "198.51.100.7";
const FIRST_VISITOR_IP = "203.0.113.10";
const SECOND_VISITOR_IP = "198.51.100.20";
const NEW_VISITOR_IP = "192.0.2.200";
const BEHIND_CAPROVER = "1";

beforeAll(() => {
	process.env.TRUST_PROXY = BEHIND_CAPROVER;
});

useTestApp();

afterAll(() => {
	delete process.env.TRUST_PROXY;
});

describe("POST /api/v1/auth/login lockout by client ip", () => {
	it("locks the email only for the visitor that failed, so the same email still logs in from another visitor", async () => {
		await createAda();

		await failFrom(FIRST_VISITOR_IP, MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP);
		const locked = await loginFrom(FIRST_VISITOR_IP, DEFAULT_PASSWORD);
		const otherVisitor = await loginFrom(
			SECOND_VISITOR_IP,
			DEFAULT_PASSWORD
		);

		expectError(locked, 429, "TOO_MANY_REQUESTS");
		expect(otherVisitor.status).toBe(200);
	});

	it("locks the email for every visitor once the failures spread across visitors reach the per email cap, and a right login in between does not reset it", async () => {
		await createAda();
		const halfOfTheCap = MAX_FAILED_ATTEMPTS_PER_EMAIL / 2;

		for (let visitor = 1; visitor <= halfOfTheCap; visitor++)
			await failFrom(visitorIp(visitor), 1);
		const rightLoginInBetween = await loginFrom(
			SECOND_VISITOR_IP,
			DEFAULT_PASSWORD
		);
		for (
			let visitor = halfOfTheCap + 1;
			visitor <= MAX_FAILED_ATTEMPTS_PER_EMAIL;
			visitor++
		)
			await failFrom(visitorIp(visitor), 1);
		const fromNewVisitor = await loginFrom(
			NEW_VISITOR_IP,
			DEFAULT_PASSWORD
		);

		expect(rightLoginInBetween.status).toBe(200);
		expectError(fromNewVisitor, 429, "TOO_MANY_REQUESTS");
	});

	it("ignores CF-Connecting-IP when the peer is not Cloudflare, so rotating it does not escape the lockout", async () => {
		await createAda();

		for (
			let attempt = 1;
			attempt <= MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP;
			attempt++
		)
			await api()
				.post(LOGIN_PATH)
				.set({
					"X-Real-IP": DIRECT_CLIENT_IP,
					"CF-Connecting-IP": visitorIp(attempt)
				})
				.send({ email: ADA_EMAIL, password: WRONG_PASSWORD });
		const response = await api()
			.post(LOGIN_PATH)
			.set({
				"X-Real-IP": DIRECT_CLIENT_IP,
				"CF-Connecting-IP": NEW_VISITOR_IP
			})
			.send({ email: ADA_EMAIL, password: DEFAULT_PASSWORD });

		expectError(response, 429, "TOO_MANY_REQUESTS");
	});
});

async function createAda(): Promise<void> {
	await createUserWithPassword(DEFAULT_PASSWORD, {
		name: "Ada Lovelace",
		email: ADA_EMAIL
	});
}

function visitorIp(visitor: number): string {
	return `203.0.113.${100 + visitor}`;
}

async function loginFrom(
	clientIp: string,
	password: string
): Promise<Response> {
	return await api()
		.post(LOGIN_PATH)
		.set({
			"X-Real-IP": CLOUDFLARE_EDGE_IP,
			"CF-Connecting-IP": clientIp
		})
		.send({ email: ADA_EMAIL, password });
}

async function failFrom(clientIp: string, times: number): Promise<void> {
	for (let attempt = 0; attempt < times; attempt++) {
		const response = await loginFrom(clientIp, WRONG_PASSWORD);
		expect(response.status).toBe(401);
	}
}
