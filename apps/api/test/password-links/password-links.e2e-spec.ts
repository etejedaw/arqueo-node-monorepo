import { randomUUID } from "node:crypto";
import { EventEmitter, once } from "node:events";

import { compareSync } from "bcrypt";
import type { Response } from "supertest";
import { DataSource } from "typeorm";

import { PasswordRecoveryController } from "../../src/auth/password-recovery.controller";
import { PasswordLink } from "../../src/password-links/entities/password-link.entity";
import { ExpiredPasswordLinksCleanupService } from "../../src/password-links/expired-password-links-cleanup.service";
import { hashPasswordLinkToken } from "../../src/password-links/helpers/password-link-token.helper";
import { SecurityEvent } from "../../src/security-log/entities/security-event.entity";
import { User } from "../../src/users/entities/user.entity";
import {
	api,
	testApp,
	testMailbox,
	useInstanceWithoutMail,
	useTestApp
} from "../helpers/app.helper";
import {
	createUserWithSession,
	loginOverHttp,
	refreshOverHttp
} from "../helpers/auth.helper";
import {
	createUser,
	createUserWithPassword,
	DEFAULT_PASSWORD,
	usersRepository
} from "../helpers/factories.helper";
import {
	detailsOf,
	expectError,
	expectValidationError
} from "../helpers/http.helper";

const FORGOT_PATH = "/api/v1/auth/forgot-password";
const RECOVER_PATH = "/api/v1/auth/recover-password";
const LOGIN_PATH = "/api/v1/auth/login";
const ME_PATH = "/api/v1/users/me";
const USERS_PATH = "/api/v1/admin/users";
const NEW_PASSWORD = "Arriendo-475000";
const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const LINK_PATTERN =
	/https:\/\/arqueo\.test\/recover-password#token=([\w-]{43})/;

useTestApp();

let emailLink: jest.SpyInstance<Promise<void>>;

beforeEach(() => {
	emailLink = jest.spyOn(
		PasswordRecoveryController.prototype as unknown as {
			emailLink: () => Promise<void>;
		},
		"emailLink"
	);
});

afterEach(() => {
	jest.restoreAllMocks();
});

describe("POST /api/v1/auth/forgot-password", () => {
	it("emails a link that lasts an hour and stores only its hash", async () => {
		const ada = await createUserWithPassword(DEFAULT_PASSWORD, {
			email: "ada@arqueo.test"
		});

		const response = await forgot("  ADA@arqueo.test ");

		expect(response.status).toBe(202);
		expect(response.text).toBe("");
		expect(testMailbox().mails).toHaveLength(1);
		const token = lastToken();
		const [link, ...others] = await linksOf(ada.id);
		expect(others).toEqual([]);
		expect(link).toMatchObject({
			kind: "recovery",
			tokenHash: hashPasswordLinkToken(token)
		});
		expectLifetime(link, 1);
		expect((await login(ada.email, DEFAULT_PASSWORD)).status).toBe(200);
	});

	it("answers the same for an unknown, deactivated or waiting account, and emails nobody", async () => {
		const ada = await createUser();
		const inactive = await createUser({ deletedAt: new Date() });
		const known = await forgot(ada.email);
		testMailbox().clear();

		for (const email of [ada.email, inactive.email, "nobody@arqueo.test"]) {
			const response = await forgot(email);
			expect([response.status, response.text]).toEqual([
				known.status,
				known.text
			]);
		}

		expect(testMailbox().mails).toEqual([]);
		expect(await links().count()).toBe(1);
		expect(await eventTypes()).toEqual(["password_link_requested"]);
	});

	it("answers without waiting for the account or the email", async () => {
		const pendingEmail = new EventEmitter();
		const ada = await createUser();
		emailLink.mockReturnValueOnce(
			once(pendingEmail, "done").then(() => undefined)
		);

		const response = await api()
			.post(FORGOT_PATH)
			.send({ email: ada.email });

		expect(response.status).toBe(202);
		pendingEmail.emit("done");
	});

	it("sends another after the wait, without revoking the first", async () => {
		const ada = await createUser();
		await forgot(ada.email);
		const first = lastToken();
		await links().update(
			{ userId: ada.id },
			{ createdAt: new Date(Date.now() - 6 * MS_PER_MINUTE) }
		);

		await forgot(ada.email);

		expect(testMailbox().mails).toHaveLength(2);
		expect((await recover(first)).status).toBe(204);
	});

	it("sends one email for simultaneous requests", async () => {
		const ada = await createUser();

		await Promise.all([1, 2, 3].map(() => forgot(ada.email)));

		expect(testMailbox().mails).toHaveLength(1);
	});

	it("does not wait because of a link from an admin, nor revokes it", async () => {
		const ada = await createUser();
		await resetAsAdmin(ada.id);
		const fromAdmin = lastToken();

		await forgot(ada.email);

		expect(testMailbox().mails).toHaveLength(2);
		expect((await recover(fromAdmin)).status).toBe(204);
	});

	it("keeps a delivery failure out of the answer", async () => {
		const ada = await createUser();
		failDelivery();

		expect((await forgot(ada.email)).status).toBe(202);
	});

	it("rejects something that is not an email", async () => {
		const response = await api().post(FORGOT_PATH).send({ email: "ada" });

		expectValidationError(response, ["email"]);
	});

	it("finds the account however the email is written", async () => {
		const ada = await createUser({ email: "ada@arqueo.test" });

		await forgot("  ADA@Arqueo.Test ");

		expect(await linksOf(ada.id)).toHaveLength(1);
	});

	it.each([
		["nothing", undefined],
		["null", null],
		["a list", ["ada@arqueo.test"]],
		["an object", { $ne: "" }],
		["a null byte", "ada\u0000@arqueo.test"],
		["a huge text", `${"a".repeat(20_000)}@arqueo.test`]
	])("rejects %s as the email", async (_case, email) => {
		expectValidationError(await api().post(FORGOT_PATH).send({ email }), [
			"email"
		]);
		expect(testMailbox().mails).toEqual([]);
	});

	describe("without mail", () => {
		useInstanceWithoutMail();

		it("answers MAIL_DISABLED for any email", async () => {
			const ada = await createUser();

			for (const email of [ada.email, "nobody@arqueo.test"])
				expectError(
					await api().post(FORGOT_PATH).send({ email }),
					503,
					"MAIL_DISABLED"
				);
			expect(await links().count()).toBe(0);
		});
	});
});

describe("POST /api/v1/auth/recover-password", () => {
	it("changes the password, closes every session and works once", async () => {
		const ada = await createUserWithPassword();
		const first = await loginOverHttp(ada.email);
		const second = await loginOverHttp(ada.email);
		const token = await requestLink(ada);

		const response = await recover(token, NEW_PASSWORD, first.refreshToken);

		expect(response.status).toBe(204);
		expect(response.headers["set-cookie"][0]).toContain("refresh_token=;");
		for (const { authorization } of [first, second])
			await api()
				.get(ME_PATH)
				.set("Authorization", authorization)
				.expect(401);
		await api()
			.post("/api/v1/auth/refresh")
			.set("Cookie", `refresh_token=${second.refreshToken}`)
			.expect(401);
		expect((await login(ada.email, DEFAULT_PASSWORD)).status).toBe(401);
		expect((await login(ada.email, NEW_PASSWORD)).status).toBe(200);
		expectInvalidLink(await recover(token, "Otra-clave-99"));
	});

	it("records who recovered the password and from where", async () => {
		const ada = await createUser();
		await recover(await requestLink(ada));

		const events = await testApp()
			.get(DataSource)
			.getRepository(SecurityEvent)
			.find({ order: { createdAt: "ASC" } });
		expect(
			events.map(({ type, userId, actorId }) => [type, userId, actorId])
		).toEqual([
			["password_link_requested", ada.id, null],
			["password_recovered", ada.id, ada.id]
		]);
		expect(events.every(({ ip }) => ip !== null)).toBe(true);
	});

	it("closes the session of another person left in that browser", async () => {
		const ada = await createUser();
		const grace = await createUserWithPassword();
		const session = await loginOverHttp(grace.email);
		const elsewhere = await loginOverHttp(grace.email);

		await recover(
			await requestLink(ada),
			NEW_PASSWORD,
			session.refreshToken
		);

		await api()
			.get(ME_PATH)
			.set("Authorization", session.authorization)
			.expect(401);
		await refreshOverHttp(elsewhere.refreshToken);
	});

	it("lets a person locked by failed attempts log in from that IP", async () => {
		const ada = await createUserWithPassword();
		for (let attempt = 0; attempt < 3; attempt++)
			await login(ada.email, "wrong-password");
		expect((await login(ada.email, DEFAULT_PASSWORD)).status).toBe(429);

		await recover(await requestLink(ada));

		expect((await login(ada.email, NEW_PASSWORD)).status).toBe(200);
	});

	it("rejects a password with personal data without using up the link", async () => {
		const ada = await createUser({ name: "Ada Lovelace" });
		const token = await requestLink(ada);

		const rejected = await recover(token, "Lovelace-2026");

		expectValidationError(rejected, ["password"]);
		expect(detailsOf(rejected)[0].messages).toEqual([
			"Cannot contain your name or your email"
		]);
		expect((await recover(token)).status).toBe(204);
	});

	it("applies the password policy", async () => {
		expectValidationError(await recover("token", "corta"), ["password"]);
		expectValidationError(await recover("", NEW_PASSWORD), ["token"]);
	});

	it.each([
		["null", null],
		["a list", ["token"]],
		["an object", { $ne: "" }],
		["a number", 1],
		["a null byte", "token\u0000"]
	])("rejects %s as the token", async (_case, token) => {
		expectValidationError(
			await api()
				.post(RECOVER_PATH)
				.send({ token, password: NEW_PASSWORD }),
			["token"]
		);
	});

	it.each([
		["cut", (token: string) => token.slice(0, -1)],
		["with a space", (token: string) => `${token} `],
		["huge", (token: string) => token.repeat(500)]
	])(
		"does not accept a link pasted %s, nor uses it up",
		async (_case, spoil) => {
			const token = await requestLink(await createUser());

			expectInvalidLink(await recover(spoil(token)));

			expect((await recover(token)).status).toBe(204);
		}
	);

	it("works with a broken cookie left in the browser", async () => {
		const token = await requestLink(await createUser());

		expect((await recover(token, NEW_PASSWORD, "broken")).status).toBe(204);
	});

	it("revokes the older link once the newer one is used", async () => {
		const ada = await createUser();
		const older = await requestLink(ada);
		await links().update(
			{ userId: ada.id },
			{ createdAt: new Date(Date.now() - 10 * MS_PER_MINUTE) }
		);
		const newer = await requestLink(ada);
		expect(newer).not.toBe(older);

		expect((await recover(newer)).status).toBe(204);

		expectInvalidLink(await recover(older, "Otra-clave-99"));
	});

	it.each<[string, (id: string, authorization: string) => Promise<Response>]>(
		[
			[
				"deactivates",
				async (id, authorization) =>
					await api()
						.patch(`${USERS_PATH}/${id}/deactivate`)
						.set("Authorization", authorization)
			],
			[
				"deletes",
				async (id, authorization) =>
					await api()
						.delete(`${USERS_PATH}/${id}`)
						.set("Authorization", authorization)
			],
			[
				"changes the email of",
				async (id, authorization) =>
					await api()
						.patch(`${USERS_PATH}/${id}`)
						.set("Authorization", authorization)
						.send({ email: "other@arqueo.test" })
			],
			[
				"resets",
				async (id, authorization) =>
					await api()
						.post(`${USERS_PATH}/${id}/reset-password`)
						.set("Authorization", authorization)
			]
		]
	)(
		"stays consistent while an admin %s the account",
		async (_case, change) => {
			const ada = await createUser();
			const token = await requestLink(ada);
			const { authorization } = await createUserWithSession({
				isAdmin: true
			});

			const [recovery, administration] = await Promise.all([
				recover(token),
				change(ada.id, authorization)
			]);

			expect([200, 204]).toContain(administration.status);
			if (recovery.status !== 204) expectInvalidLink(recovery);
			expectInvalidLink(await recover(token, "Otra-clave-99"));
		}
	);

	it("lets only one of two simultaneous requests use the link", async () => {
		const ada = await createUser();
		const token = await requestLink(ada);
		const passwords = [NEW_PASSWORD, "Otra-clave-99"];

		const responses = await Promise.all(
			passwords.map(password => recover(token, password))
		);

		const winner = responses.findIndex(({ status }) => status === 204);
		expect(responses.map(({ status }) => status).sort()).toEqual([
			204, 400
		]);
		expect(
			compareSync(passwords[winner], await storedPasswordOf(ada.id))
		).toBe(true);
	});

	it("answers the same for an unknown and an expired link", async () => {
		const ada = await createUser();
		const token = await requestLink(ada);
		await links().update({ userId: ada.id }, { expiresAt: new Date() });

		expectInvalidLink(await recover(token));
		expectInvalidLink(await recover("unknown"));
	});

	it.each<[string, (user: User, authorization: string) => Promise<unknown>]>([
		[
			"the person changes their password",
			async user => {
				const { authorization } = await loginOverHttp(user.email);
				await api()
					.patch(`${ME_PATH}/password`)
					.set("Authorization", authorization)
					.send({
						currentPassword: DEFAULT_PASSWORD,
						password: "Otra-clave-99"
					})
					.expect(204);
			}
		],
		["an admin resets the password", user => resetAsAdmin(user.id)],
		[
			"an admin changes the email",
			(user, authorization) =>
				api()
					.patch(`${USERS_PATH}/${user.id}`)
					.set("Authorization", authorization)
					.send({ email: "other@arqueo.test" })
					.expect(200)
		],
		[
			"an admin deactivates and reactivates the account",
			async (user, authorization) => {
				for (const action of ["deactivate", "reactivate"])
					await api()
						.patch(`${USERS_PATH}/${user.id}/${action}`)
						.set("Authorization", authorization)
						.expect(204);
			}
		]
	])("revokes a pending link when %s", async (_case, change) => {
		const ada = await createUserWithPassword();
		const token = await requestLink(ada);
		const admin = await createUserWithSession({ isAdmin: true });

		await change(ada, admin.authorization);

		expectInvalidLink(await recover(token));
	});

	it("keeps a pending link when an admin changes only the name", async () => {
		const ada = await createUser();
		const token = await requestLink(ada);
		const { authorization } = await createUserWithSession({
			isAdmin: true
		});
		await api()
			.patch(`${USERS_PATH}/${ada.id}`)
			.set("Authorization", authorization)
			.send({ name: "Grace" })
			.expect(200);

		expect((await recover(token)).status).toBe(204);
	});

	it("deletes the links with the account", async () => {
		const ada = await createUser();
		await requestLink(ada);

		await usersRepository().delete(ada.id);

		expect(await links().count()).toBe(0);
	});
});

describe("POST /api/v1/admin/users/:id/reset-password with mail", () => {
	it("emails a link for 24 hours, shows no password and closes the account's access", async () => {
		const ada = await createUserWithPassword();
		const session = await loginOverHttp(ada.email);

		const response = await resetAsAdmin(ada.id);

		expect(response.status).toBe(200);
		expect(response.body).toEqual({
			emailedTo: ada.email,
			expiresInHours: 24
		});
		expectLifetime((await linksOf(ada.id))[0], 24);
		await api()
			.get(ME_PATH)
			.set("Authorization", session.authorization)
			.expect(401);
		expect((await login(ada.email, DEFAULT_PASSWORD)).status).toBe(401);
		expect(await eventTypes()).toContain("password_reset");

		expect((await recover(lastToken())).status).toBe(204);
		expect((await login(ada.email, NEW_PASSWORD)).status).toBe(200);
	});

	it("changes nothing when the email cannot be sent", async () => {
		const ada = await createUserWithPassword();
		const session = await loginOverHttp(ada.email);
		const pending = await requestLink(ada);
		const eventsBefore = await eventTypes();
		failDelivery();

		const response = await resetAsAdmin(ada.id);

		expectError(response, 502, "MAIL_SEND_ERROR");
		expect(await storedPasswordOf(ada.id)).toBe(ada.password);
		expect(await linksOf(ada.id)).toHaveLength(1);
		expect(await eventTypes()).toEqual(eventsBefore);
		await api()
			.get(ME_PATH)
			.set("Authorization", session.authorization)
			.expect(200);
		expect((await recover(pending)).status).toBe(204);
	});

	it("leaves only the last link alive and emails nobody about an unknown or deactivated account", async () => {
		const ada = await createUser();
		await resetAsAdmin(ada.id);
		const first = lastToken();
		await resetAsAdmin(ada.id);
		expectInvalidLink(await recover(first));
		testMailbox().clear();
		const inactive = await createUser({ deletedAt: new Date() });

		for (const id of [inactive.id, randomUUID()])
			expectError(await resetAsAdmin(id), 404, "USER_NOT_FOUND");

		expect(testMailbox().mails).toEqual([]);
	});

	it("leaves one working link when the admin clicks twice", async () => {
		const ada = await createUser();
		const { authorization } = await createUserWithSession({
			isAdmin: true
		});
		const reset = async () =>
			await api()
				.post(`${USERS_PATH}/${ada.id}/reset-password`)
				.set("Authorization", authorization);

		const responses = await Promise.all([reset(), reset()]);

		expect(responses.map(({ status }) => status)).toEqual([200, 200]);
		expect(await linksOf(ada.id)).toHaveLength(1);
		const statuses: number[] = [];
		for (const { text } of testMailbox().mails) {
			const [, token] = LINK_PATTERN.exec(text ?? "") ?? [];
			statuses.push((await recover(token)).status);
		}
		expect(statuses.sort()).toEqual([204, 400]);
	});

	it("answers that the account does not exist when it is deleted while the email is sent", async () => {
		const ada = await createUser();
		const transport = testMailbox();
		const send = transport.send.bind(transport);
		jest.spyOn(transport, "send").mockImplementationOnce(async mail => {
			await usersRepository().delete(ada.id);
			return await send(mail);
		});

		expectError(await resetAsAdmin(ada.id), 404, "USER_NOT_FOUND");

		expectInvalidLink(await recover(lastToken()));
	});

	it("does not leave a link alive in an email that stopped being theirs while it was sent", async () => {
		const ada = await createUserWithPassword();
		const transport = testMailbox();
		const send = transport.send.bind(transport);
		jest.spyOn(transport, "send").mockImplementationOnce(async mail => {
			await usersRepository().update(ada.id, {
				email: "other@arqueo.test"
			});
			return await send(mail);
		});

		expectError(await resetAsAdmin(ada.id), 409, "USER_EMAIL_CHANGED");

		expect(await storedPasswordOf(ada.id)).toBe(ada.password);
		expectInvalidLink(await recover(lastToken()));
	});
});

describe("ExpiredPasswordLinksCleanupService", () => {
	it("deletes only the expired links", async () => {
		const ada = await createUser();
		const grace = await createUser();
		await requestLink(ada);
		await requestLink(grace);
		await links().update(
			{ userId: ada.id },
			{ expiresAt: new Date(Date.now() - MS_PER_MINUTE) }
		);

		await testApp().get(ExpiredPasswordLinksCleanupService).deleteExpired();

		expect((await links().find()).map(({ userId }) => userId)).toEqual([
			grace.id
		]);
	});
});

async function forgot(email: string): Promise<Response> {
	const sentBefore = emailLink.mock.results.length;
	const response = await api().post(FORGOT_PATH).send({ email });
	while (emailLink.mock.results.length === sentBefore)
		await new Promise(resolve => setImmediate(resolve));
	await Promise.all(
		emailLink.mock.results.map(({ value }) => value as Promise<void>)
	);

	return response;
}

async function requestLink({ email }: User): Promise<string> {
	await forgot(email);

	return lastToken();
}

async function recover(
	token: string,
	password = NEW_PASSWORD,
	refreshToken?: string
): Promise<Response> {
	const request = api().post(RECOVER_PATH);
	if (refreshToken) request.set("Cookie", `refresh_token=${refreshToken}`);

	return await request.send({ token, password });
}

async function login(email: string, password: string): Promise<Response> {
	return await api().post(LOGIN_PATH).send({ email, password });
}

async function resetAsAdmin(id: string): Promise<Response> {
	const { authorization } = await createUserWithSession({ isAdmin: true });

	return await api()
		.post(`${USERS_PATH}/${id}/reset-password`)
		.set("Authorization", authorization);
}

function failDelivery(): void {
	jest.spyOn(testMailbox(), "send").mockRejectedValue(
		new Error("connection refused")
	);
}

function lastToken(): string {
	const mail = testMailbox().mails.at(-1);
	const [, token] = LINK_PATTERN.exec(mail?.text ?? "") ?? [];
	expect(token).toBeDefined();

	return token;
}

function links() {
	return testApp().get(DataSource).getRepository(PasswordLink);
}

async function linksOf(userId: string): Promise<PasswordLink[]> {
	return await links().findBy({ userId });
}

function expectLifetime(
	{ createdAt, expiresAt }: PasswordLink,
	expectedHours: number
): void {
	const lifetime = expiresAt.getTime() - createdAt.getTime();
	expect(Math.abs(lifetime - expectedHours * MS_PER_HOUR)).toBeLessThan(
		MS_PER_MINUTE
	);
}

async function storedPasswordOf(id: string): Promise<string> {
	return (await usersRepository().findOneByOrFail({ id })).password;
}

async function eventTypes(): Promise<string[]> {
	const events = await testApp()
		.get(DataSource)
		.getRepository(SecurityEvent)
		.find({ order: { createdAt: "ASC" } });

	return events.map(({ type }) => type);
}

function expectInvalidLink(response: Response): void {
	expectError(response, 400, "INVALID_PASSWORD_LINK");
}
