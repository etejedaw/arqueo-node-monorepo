import { randomUUID } from "node:crypto";

import { JwtService } from "@nestjs/jwt";
import { DataSource } from "typeorm";

import { MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP } from "../../src/auth/lockouts/lockouts.constants";
import { REUSE_GRACE_PERIOD_MS } from "../../src/auth/sessions/sessions.constants";
import { SecurityEvent } from "../../src/security-log/entities/security-event.entity";
import { SecurityLogService } from "../../src/security-log/security-log.service";
import { api, testApp, useTestApp } from "../helpers/app.helper";
import {
	createUserWithSession,
	loginOverHttp,
	refreshOverHttp
} from "../helpers/auth.helper";
import {
	createUserWithPassword,
	DEFAULT_PASSWORD,
	usersRepository
} from "../helpers/factories.helper";
import {
	expectError,
	expectUnknownFields,
	expectValidationError,
	keysOf
} from "../helpers/http.helper";
import {
	CLIENT_ID,
	connectAssistant,
	registerClient
} from "../helpers/oauth.helper";

const OWN_PATH = "/api/v1/users/me/security-events";
const ALL_PATH = "/api/v1/admin/security-events";
const USERS_PATH = "/api/v1/admin/users";
const SESSIONS_PATH = "/api/v1/users/me/sessions";
const PASSWORD_PATH = "/api/v1/users/me/password";
const LOGIN_PATH = "/api/v1/auth/login";
const ADMIN_AGENT = "Mozilla/5.0 (Macintosh) Firefox/140.0";
const LOCAL_IP = "127.0.0.1";
const NEW_PASSWORD = "Arriendo-475000";
const UNKNOWN_EMAIL = "nadie@arqueo.test";
const ACTIVITY_KEYS = [
	"appHost",
	"appName",
	"byAdmin",
	"changedFields",
	"createdAt",
	"id",
	"ip",
	"type",
	"userAgent"
];

interface Person {
	id: string;
	name: string;
	email: string;
}

interface ListedEvent {
	id: string;
	type: string;
	createdAt: string;
	ip: string | null;
	userAgent: string | null;
	appName: string | null;
	changedFields: string[] | null;
	byAdmin: boolean;
	email: string | null;
	account: Person | null;
	accountDeleted: boolean;
	actor: Person | null;
	actorDeleted: boolean;
}

interface ListedPage {
	events: ListedEvent[];
	nextCursor: string | null;
}

useTestApp();

describe("what the security log records", () => {
	it("records a login with its IP and device", async () => {
		const user = await createUserWithPassword();

		await api()
			.post(LOGIN_PATH)
			.set("User-Agent", ADMIN_AGENT)
			.send({ email: user.email, password: DEFAULT_PASSWORD })
			.expect(200);

		expect(await storedEvents()).toMatchObject([
			{
				type: "login_succeeded",
				userId: user.id,
				actorId: user.id,
				email: null,
				ip: LOCAL_IP,
				userAgent: ADMIN_AGENT
			}
		]);
	});

	it("records a failed login on the account it was tried on, without the email or the password", async () => {
		const user = await createUserWithPassword();

		await failLogin(user.email);

		const events = await storedEvents();
		expect(events).toMatchObject([
			{
				type: "login_failed",
				userId: user.id,
				actorId: null,
				email: null,
				ip: LOCAL_IP
			}
		]);
		expect(JSON.stringify(events)).not.toContain("wrong-password");
	});

	it("records a failed login on a deactivated account as its own", async () => {
		const user = await createUserWithPassword();
		await usersRepository().softDelete(user.id);

		await failLogin(user.email);

		expect(await storedEvents()).toMatchObject([
			{ type: "login_failed", userId: user.id, email: null }
		]);
	});

	it("records the whole email of a failed login without an account, and answers the same as with one", async () => {
		const user = await createUserWithPassword();

		const unknown = await failLogin(UNKNOWN_EMAIL);
		const known = await failLogin(user.email);

		expect(unknown.status).toBe(known.status);
		expect(unknown.body).toEqual(known.body);
		expect(await storedEvents()).toMatchObject([
			{ type: "login_failed", userId: null, email: UNKNOWN_EMAIL },
			{ type: "login_failed", userId: user.id, email: null }
		]);
	});

	it.each([
		["an account", true],
		["an email without an account", false]
	])(
		"records the lock of %s once, not on each rejected attempt",
		async (_case, exists) => {
			const email = exists
				? (await createUserWithPassword()).email
				: UNKNOWN_EMAIL;

			for (
				let attempt = 0;
				attempt < MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP;
				attempt++
			)
				expect((await failLogin(email)).status).toBe(401);
			expect((await failLogin(email)).status).toBe(429);
			expect((await failLogin(email)).status).toBe(429);

			expect(await storedTypes()).toEqual([
				...Array<string>(MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP).fill(
					"login_failed"
				),
				"login_locked"
			]);
		}
	);

	it("records one lock when the failed attempts arrive at once", async () => {
		const { email } = await createUserWithPassword();

		await Promise.all(Array.from({ length: 6 }, () => failLogin(email)));

		const types = await storedTypes();
		expect(types.filter(type => type === "login_locked")).toHaveLength(1);
		expect(types.filter(type => type === "login_failed")).toHaveLength(
			MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP
		);
	});

	it("records the reuse of a refresh token although the request is rejected, once, and not inside the grace period", async () => {
		const user = await createUserWithPassword();
		const { refreshToken } = await loginOverHttp(user.email);
		await refreshOverHttp(refreshToken);
		await forgetEvents();

		expect((await refresh(refreshToken)).status).toBe(409);
		expect(await storedTypes()).toEqual([]);

		await dataSource().query(
			`UPDATE refresh_tokens SET rotated_at = rotated_at - $1 * interval '1 millisecond'`,
			[REUSE_GRACE_PERIOD_MS + 1]
		);
		expect((await refresh(refreshToken)).status).toBe(401);
		expect((await refresh(refreshToken)).status).toBe(401);

		expect(await storedEvents()).toMatchObject([
			{
				type: "refresh_token_reused",
				userId: user.id,
				actorId: null,
				ip: LOCAL_IP
			}
		]);
	});

	it("records a password change, and nothing when it is rejected", async () => {
		const user = await createUserWithPassword();
		const { authorization } = await loginOverHttp(user.email);
		await forgetEvents();

		await changePassword(authorization, "wrong-password").expect(400);
		expect(await storedTypes()).toEqual([]);

		await changePassword(authorization, DEFAULT_PASSWORD).expect(204);
		expect(await storedEvents()).toMatchObject([
			{ type: "password_changed", userId: user.id, actorId: user.id }
		]);
	});

	it("records each way of closing sessions, only when one was closed", async () => {
		const user = await createUserWithPassword();
		const { authorization } = await loginOverHttp(user.email);
		const other = await loginOverHttp(user.email);
		await loginOverHttp(user.email);
		await forgetEvents();

		await closeSessions(authorization, `/${sessionIdOf(other)}`).expect(
			204
		);
		await closeSessions(authorization, `/${randomUUID()}`).expect(404);
		await closeSessions(authorization, "?scope=others").expect(204);
		await closeSessions(authorization, "?scope=others").expect(204);
		await closeSessions(authorization, "?scope=all").expect(204);

		expect(await storedTypes()).toEqual([
			"session_closed",
			"other_sessions_closed",
			"all_sessions_closed"
		]);
	});

	it("does not record a refresh nor a logout", async () => {
		const user = await createUserWithPassword();
		const { refreshToken } = await loginOverHttp(user.email);
		await forgetEvents();

		const refreshed = await refreshOverHttp(refreshToken);
		await api()
			.post("/api/v1/auth/logout")
			.set("Cookie", `refresh_token=${refreshed.refreshToken}`)
			.expect(204);

		expect(await storedTypes()).toEqual([]);
	});

	it("records the connection and the disconnection of an app with its name and its domain", async () => {
		await registerClient();
		const { user, authorization } = await createUserWithSession();

		await connectAssistant(authorization);
		const connections = await api()
			.get("/api/v1/oauth/connections")
			.set("Authorization", authorization);
		const [{ id }] = connections.body as { id: string }[];
		await api()
			.delete(`/api/v1/oauth/connections/${id}`)
			.set("Authorization", authorization)
			.expect(204);

		const app = {
			userId: user.id,
			actorId: user.id,
			appName: "Assistant",
			appHost: new URL(CLIENT_ID).host
		};
		expect(await storedEvents()).toMatchObject([
			{ type: "app_connected", ...app },
			{ type: "app_disconnected", ...app }
		]);
	});

	it("records what an admin does to an account, with who did it", async () => {
		const { user: admin, authorization } = await createUserWithSession({
			isAdmin: true
		});
		const created = await asAdmin(authorization, "post", "")
			.send({
				name: "Ada Lovelace",
				email: "ada@arqueo.test",
				isAdmin: false
			})
			.expect(201);
		const { id } = created.body as { id: string };

		await asAdmin(authorization, "patch", `/${id}`)
			.send({
				name: "Ada Lovelace",
				email: "ada.king@arqueo.test",
				isAdmin: true
			})
			.expect(200);
		await asAdmin(authorization, "patch", `/${id}`).send({}).expect(200);
		await asAdmin(authorization, "post", `/${id}/reset-password`).expect(
			200
		);
		for (const action of [
			"deactivate",
			"deactivate",
			"reactivate",
			"reactivate"
		])
			await asAdmin(authorization, "patch", `/${id}/${action}`).expect(
				204
			);

		const events = await storedEvents();
		expect(events.map(({ type }) => type)).toEqual([
			"user_created",
			"user_updated",
			"password_reset",
			"user_deactivated",
			"user_reactivated"
		]);
		for (const event of events)
			expect(event).toMatchObject({
				userId: id,
				actorId: admin.id,
				ip: LOCAL_IP,
				userAgent: ADMIN_AGENT
			});
		expect(events[1].changedFields).toEqual(["email", "role"]);
		expect(JSON.stringify(events)).not.toContain("ada.king");
	});

	it("records nothing when the admin action is rejected", async () => {
		const { user, authorization } = await createUserWithSession({
			isAdmin: true
		});

		await asAdmin(authorization, "delete", `/${user.id}`).expect(409);
		await asAdmin(authorization, "patch", `/${user.id}/deactivate`).expect(
			409
		);
		await asAdmin(
			authorization,
			"post",
			`/${randomUUID()}/reset-password`
		).expect(404);

		expect(await storedTypes()).toEqual([]);
	});

	it("undoes the action when its event cannot be saved", async () => {
		const user = await createUserWithPassword();
		const { authorization } = await loginOverHttp(user.email);
		const record = jest
			.spyOn(testApp().get(SecurityLogService), "record")
			.mockRejectedValue(new Error("disk full"));

		try {
			await changePassword(authorization, DEFAULT_PASSWORD).expect(500);
		} finally {
			record.mockRestore();
		}

		expect(
			(await usersRepository().findOneByOrFail({ id: user.id })).password
		).toBe(user.password);
	});
});

describe("deleting an account", () => {
	it("keeps only the event and the date of everything about the person", async () => {
		const { user: admin, authorization } = await createUserWithSession({
			isAdmin: true
		});
		const ada = await createUserWithPassword(DEFAULT_PASSWORD, {
			name: "Ada Lovelace",
			email: "ada@arqueo.test",
			isAdmin: true
		});
		const other = await createUserWithPassword();
		await dataSource().getRepository(SecurityEvent).insert({
			type: "login_failed",
			email: ada.email,
			ip: "198.51.100.7",
			userAgent: "Ada's old phone"
		});
		const { authorization: adaAuthorization } = await loginOverHttp(
			ada.email
		);
		await failLogin(ada.email);
		await asAdmin(
			adaAuthorization,
			"post",
			`/${other.id}/reset-password`
		).expect(200);
		await asAdmin(authorization, "patch", `/${ada.id}`)
			.send({ name: "Ada King" })
			.expect(200);
		const before = await storedEvents();

		await asAdmin(authorization, "delete", `/${ada.id}`).expect(204);

		const after = await storedEvents();
		expect(after.slice(0, -1).map(({ id, type }) => [id, type])).toEqual(
			before.map(({ id, type }) => [id, type])
		);
		expect(after.map(({ createdAt }) => createdAt).slice(0, -1)).toEqual(
			before.map(({ createdAt }) => createdAt)
		);
		const blank = {
			userId: null,
			actorId: null,
			email: null,
			ip: null,
			userAgent: null,
			appName: null,
			appHost: null,
			changedFields: null
		};
		expect(after).toMatchObject([
			{ type: "login_failed", ...blank },
			{ type: "login_succeeded", ...blank },
			{ type: "login_failed", ...blank },
			{ type: "password_reset", ...blank, userId: other.id },
			{ type: "user_updated", ...blank, actorId: admin.id },
			{
				type: "user_deleted",
				...blank,
				actorId: admin.id,
				ip: LOCAL_IP,
				userAgent: ADMIN_AGENT
			}
		]);

		const listed = await listAll(authorization);
		expect(
			listed.events
				.filter(({ type }) => type !== "password_reset")
				.every(({ accountDeleted }) => accountDeleted)
		).toBe(true);
		expect(
			listed.events.find(({ type }) => type === "password_reset")
		).toMatchObject({
			account: { id: other.id },
			accountDeleted: false,
			actor: null,
			actorDeleted: true
		});
	});

	it("erases the failed logins with an email the person no longer uses", async () => {
		const { authorization } = await createUserWithSession({
			isAdmin: true
		});
		const ada = await createUserWithPassword(DEFAULT_PASSWORD, {
			email: "ada@arqueo.test"
		});
		await asAdmin(authorization, "patch", `/${ada.id}`)
			.send({ email: "ada.king@arqueo.test" })
			.expect(200);
		await failLogin("ada@arqueo.test");
		await failLogin("grace@arqueo.test");

		await asAdmin(authorization, "delete", `/${ada.id}`).expect(204);

		const failed = (await storedEvents()).filter(
			({ type }) => type === "login_failed"
		);
		expect(failed).toMatchObject([
			{ email: null, ip: null, userAgent: null },
			{ email: "grace@arqueo.test", ip: LOCAL_IP }
		]);
	});

	it("leaves no trace of an admin who deletes their own account", async () => {
		await createUserWithSession({ isAdmin: true });
		const { user, authorization } = await createUserWithSession({
			isAdmin: true
		});

		await asAdmin(authorization, "delete", `/${user.id}`).expect(204);

		expect(await storedEvents()).toMatchObject([
			{
				type: "user_deleted",
				userId: null,
				actorId: null,
				ip: null,
				userAgent: null
			}
		]);
	});

	it("leaves no trace when logins fail while it is being deleted", async () => {
		const { authorization } = await createUserWithSession({
			isAdmin: true
		});
		const user = await createUserWithPassword();

		const [deleted, ...logins] = await Promise.all([
			asAdmin(authorization, "delete", `/${user.id}`),
			failLogin(user.email),
			failLogin(user.email)
		]);

		expect(deleted.status).toBe(204);
		for (const login of logins) expect(login.status).toBe(401);
		const events = await storedEvents();
		expect(events.every(({ userId }) => userId === null)).toBe(true);
		const deletedAt = events.findIndex(
			({ type }) => type === "user_deleted"
		);
		for (const event of events.slice(0, deletedAt))
			expect(event.email).toBeNull();
	});

	it("never blocks two admins who act on each other at once", async () => {
		await createUserWithSession({ isAdmin: true });
		const first = await createUserWithSession({ isAdmin: true });
		const second = await createUserWithSession({ isAdmin: true });

		const responses = await Promise.all([
			asAdmin(
				first.authorization,
				"post",
				`/${second.user.id}/reset-password`
			),
			asAdmin(
				second.authorization,
				"post",
				`/${first.user.id}/reset-password`
			),
			asAdmin(first.authorization, "delete", `/${second.user.id}`),
			asAdmin(second.authorization, "delete", `/${first.user.id}`)
		]);

		for (const { status } of responses)
			expect([200, 204, 401, 403, 404]).toContain(status);
	});
});

describe("GET /api/v1/users/me/security-events", () => {
	it("returns the events of the own account, newest first, with only its fields", async () => {
		const { user, authorization } = await createUserWithSession();
		const other = await createUserWithPassword();
		await insertEvent({ userId: other.id, actorId: other.id });
		const first = await insertEvent({
			userId: user.id,
			actorId: user.id,
			createdAt: new Date("2026-12-01T12:00:00.000Z")
		});
		const second = await insertEvent({
			type: "login_failed",
			userId: user.id,
			createdAt: new Date("2026-12-02T12:00:00.000Z")
		});

		const page = await listOwn(authorization);

		expect(page.events.map(({ id }) => id)).toEqual([second.id, first.id]);
		expect(page.nextCursor).toBeNull();
		expect(keysOf(page)).toEqual(["events", "nextCursor"]);
		expect(keysOf(page.events[0])).toEqual(ACTIVITY_KEYS);
		expect(page.events[0]).toMatchObject({
			ip: "198.51.100.7",
			userAgent: "Phone",
			byAdmin: false
		});
	});

	it("includes what an admin did to the account without who, where or with what", async () => {
		const { user: admin } = await createUserWithSession({ isAdmin: true });
		const { user, authorization } = await createUserWithSession();
		await insertEvent({
			type: "password_reset",
			userId: user.id,
			actorId: admin.id
		});

		const page = await listOwn(authorization);

		expect(page.events).toMatchObject([
			{ type: "password_reset", byAdmin: true, ip: null, userAgent: null }
		]);
		expect(JSON.stringify(page)).not.toContain(admin.id);
		expect(JSON.stringify(page)).not.toContain(admin.email);
	});

	it("shows an admin their own changes to their account with their IP", async () => {
		const { user, authorization } = await createUserWithSession({
			isAdmin: true
		});
		await insertEvent({
			type: "user_updated",
			userId: user.id,
			actorId: user.id
		});

		expect((await listOwn(authorization)).events).toMatchObject([
			{ byAdmin: false, ip: "198.51.100.7" }
		]);
	});

	it("never shows the failed logins with an email that has no account", async () => {
		const { authorization } = await createUserWithSession();
		await failLogin(UNKNOWN_EMAIL);

		expect((await listOwn(authorization)).events).toEqual([]);
	});

	it("filters by type", async () => {
		const { user, authorization } = await createUserWithSession();
		await insertEvent({ userId: user.id, actorId: user.id });
		await insertEvent({ type: "login_failed", userId: user.id });

		const page = await listOwn(authorization, { type: "login_failed" });

		expect(page.events.map(({ type }) => type)).toEqual(["login_failed"]);
	});

	it.each([
		["summer", "2026-12-10", "2026-12-10T03:00:00.000Z"],
		["winter", "2026-07-10", "2026-07-10T04:00:00.000Z"],
		[
			"the day that starts at 1:00 with the change of hour",
			"2026-09-06",
			"2026-09-06T04:00:00.000Z"
		]
	])(
		"filters by whole days in the time of Santiago, in %s",
		async (_case, day, startsAt) => {
			const { user, authorization } = await createUserWithSession();
			const start = new Date(startsAt).getTime();
			const own = { userId: user.id, actorId: user.id };
			await insertEvent({ ...own, createdAt: new Date(start - 1) });
			const first = await insertEvent({
				...own,
				createdAt: new Date(start)
			});
			const last = await insertEvent({
				...own,
				createdAt: new Date(start + 23 * 3_600_000 - 1)
			});
			await insertEvent({
				...own,
				createdAt: new Date(start + 24 * 3_600_000)
			});

			const page = await listOwn(authorization, { from: day, to: day });

			expect(page.events.map(({ id }) => id)).toEqual([
				last.id,
				first.id
			]);
		}
	);

	it("pages without repeating or skipping events, even with equal dates and events that arrive in between", async () => {
		const { user, authorization } = await createUserWithSession();
		const createdAt = new Date("2026-12-01T12:00:00.000Z");
		const ids: string[] = [];
		for (let index = 0; index < 5; index++)
			ids.push(
				(
					await insertEvent({
						userId: user.id,
						actorId: user.id,
						createdAt
					})
				).id
			);

		const seen: string[] = [];
		let cursor: string | null = null;
		do {
			const page: ListedPage = await listOwn(authorization, {
				limit: "2",
				...(cursor && { cursor })
			});
			seen.push(...page.events.map(({ id }) => id));
			cursor = page.nextCursor;
			await insertEvent({ userId: user.id, actorId: user.id });
		} while (cursor);

		expect(seen).toEqual([...ids].sort().reverse());
	});

	it("does not split events saved within the same millisecond", async () => {
		const { user, authorization } = await createUserWithSession();
		await dataSource().query(
			`INSERT INTO security_events (type, user_id, created_at)
			SELECT 'login_failed', $1, timestamptz '2026-12-01 12:00:00.000100Z' + n * interval '1 microsecond'
			FROM generate_series(1, 4) AS n`,
			[user.id]
		);

		const first = await listOwn(authorization, { limit: "3" });
		const second = await listOwn(authorization, {
			limit: "3",
			cursor: first.nextCursor ?? ""
		});

		expect(first.events).toHaveLength(3);
		expect(second.events).toHaveLength(1);
		expect(second.nextCursor).toBeNull();
	});

	it.each([
		["type", "logged_in"],
		["type", ""],
		["from", "2026-02-30"],
		["from", "2026-12-01T00:00:00Z"],
		["from", "0000-01-01"],
		["to", "ayer"],
		["cursor", "1"],
		["limit", "0"],
		["limit", "101"],
		["limit", "1.5"],
		["limit", "muchos"]
	])("rejects %s=%j", async (field, value) => {
		const { authorization } = await createUserWithSession();

		expectValidationError(
			await api()
				.get(OWN_PATH)
				.query({ [field]: value })
				.set("Authorization", authorization),
			[field]
		);
	});

	it("rejects the filter by user, which belongs to the admin", async () => {
		const { user, authorization } = await createUserWithSession();

		expectUnknownFields(
			await api()
				.get(OWN_PATH)
				.query({ userId: user.id })
				.set("Authorization", authorization),
			["userId"]
		);
	});

	it("rejects a request without a session", async () => {
		expectError(await api().get(OWN_PATH), 401, "UNAUTHORIZED");
	});
});

describe("GET /api/v1/admin/security-events", () => {
	it("returns the events of everyone with the account and who did it", async () => {
		const { user: admin, authorization } = await createUserWithSession({
			isAdmin: true
		});
		const user = await createUserWithPassword();
		await insertEvent({
			type: "user_deactivated",
			userId: user.id,
			actorId: admin.id
		});
		await usersRepository().softDelete(user.id);

		const page = await listAll(authorization);

		expect(page.events).toHaveLength(1);
		const [event] = page.events;
		expect(keysOf(event)).toEqual(
			[
				...ACTIVITY_KEYS,
				"account",
				"accountDeleted",
				"actor",
				"actorDeleted",
				"email"
			].sort()
		);
		expect(event).toMatchObject({
			ip: "198.51.100.7",
			userAgent: "Phone",
			account: { id: user.id, name: user.name, email: user.email },
			accountDeleted: false,
			actor: { id: admin.id, name: admin.name, email: admin.email },
			actorDeleted: false
		});
		expect(keysOf(event.account)).toEqual(["email", "id", "name"]);
	});

	it("shows the email of a failed login without an account, and that nobody is known to have done it", async () => {
		const { authorization } = await createUserWithSession({
			isAdmin: true
		});
		await failLogin(UNKNOWN_EMAIL);

		expect((await listAll(authorization)).events).toMatchObject([
			{
				type: "login_failed",
				email: UNKNOWN_EMAIL,
				account: null,
				accountDeleted: false,
				actor: null,
				actorDeleted: false
			}
		]);
	});

	it("filters by user, with what happened to their account and what they did", async () => {
		const { user: admin, authorization } = await createUserWithSession({
			isAdmin: true
		});
		const user = await createUserWithPassword();
		const other = await createUserWithPassword();
		const done = await insertEvent({
			type: "password_reset",
			userId: user.id,
			actorId: admin.id
		});
		await insertEvent({ userId: other.id, actorId: other.id });

		for (const userId of [user.id, admin.id])
			expect(
				(await listAll(authorization, { userId })).events.map(
					({ id }) => id
				)
			).toEqual([done.id]);
		expect(
			(
				await listAll(authorization, {
					userId: user.id,
					type: "login_failed"
				})
			).events
		).toEqual([]);
	});

	it("pages with the cursor", async () => {
		const { user, authorization } = await createUserWithSession({
			isAdmin: true
		});
		for (let index = 0; index < 3; index++)
			await insertEvent({ userId: user.id, actorId: user.id });

		const first = await listAll(authorization, { limit: "2" });
		const second = await listAll(authorization, {
			limit: "2",
			cursor: first.nextCursor ?? ""
		});

		expect(first.events).toHaveLength(2);
		expect(second.events).toHaveLength(1);
		expect(second.nextCursor).toBeNull();
	});

	it("rejects a user id that is not valid", async () => {
		const { authorization } = await createUserWithSession({
			isAdmin: true
		});

		expectValidationError(
			await api()
				.get(ALL_PATH)
				.query({ userId: "ada" })
				.set("Authorization", authorization),
			["userId"]
		);
	});

	it("rejects a user who is not an admin and a request without a session", async () => {
		const { authorization } = await createUserWithSession();

		expectError(
			await api().get(ALL_PATH).set("Authorization", authorization),
			403,
			"FORBIDDEN"
		);
		expectError(await api().get(ALL_PATH), 401, "UNAUTHORIZED");
	});

	it.each(["post", "put", "patch", "delete"] as const)(
		"has no way to change or delete events with %s",
		async method => {
			const { user, authorization } = await createUserWithSession({
				isAdmin: true
			});
			const event = await insertEvent({ userId: user.id });

			for (const path of [ALL_PATH, `${ALL_PATH}/${event.id}`, OWN_PATH])
				expectError(
					await api()
						[method](path)
						.set("Authorization", authorization),
					404,
					"NOT_FOUND"
				);
			expect(await storedEvents()).toHaveLength(1);
		}
	);
});

function dataSource(): DataSource {
	return testApp().get(DataSource);
}

async function storedEvents(): Promise<SecurityEvent[]> {
	return await dataSource()
		.getRepository(SecurityEvent)
		.find({ order: { createdAt: "ASC", id: "ASC" } });
}

async function storedTypes(): Promise<string[]> {
	return (await storedEvents()).map(({ type }) => type);
}

async function forgetEvents(): Promise<void> {
	await dataSource().query("TRUNCATE TABLE security_events");
}

async function insertEvent(
	overrides: Partial<SecurityEvent>
): Promise<SecurityEvent> {
	return await dataSource()
		.getRepository(SecurityEvent)
		.save({
			type: "login_succeeded" as const,
			ip: "198.51.100.7",
			userAgent: "Phone",
			...overrides
		});
}

function failLogin(email: string) {
	return api().post(LOGIN_PATH).send({ email, password: "wrong-password" });
}

function refresh(refreshToken: string) {
	return api()
		.post("/api/v1/auth/refresh")
		.set("Cookie", `refresh_token=${refreshToken}`);
}

function changePassword(authorization: string, currentPassword: string) {
	return api()
		.patch(PASSWORD_PATH)
		.set("Authorization", authorization)
		.send({ currentPassword, password: NEW_PASSWORD });
}

function closeSessions(authorization: string, target: string) {
	return api()
		.delete(`${SESSIONS_PATH}${target}`)
		.set("Authorization", authorization);
}

function sessionIdOf({ authorization }: { authorization: string }): string {
	return testApp()
		.get(JwtService)
		.decode<{ sid: string }>(authorization.replace("Bearer ", "")).sid;
}

function asAdmin(
	authorization: string,
	method: "post" | "patch" | "delete",
	path: string
) {
	return api()
		[method](`${USERS_PATH}${path}`)
		.set("Authorization", authorization)
		.set("User-Agent", ADMIN_AGENT);
}

async function listOwn(
	authorization: string,
	query: Record<string, string> = {}
): Promise<ListedPage> {
	return await list(OWN_PATH, authorization, query);
}

async function listAll(
	authorization: string,
	query: Record<string, string> = {}
): Promise<ListedPage> {
	return await list(ALL_PATH, authorization, query);
}

async function list(
	path: string,
	authorization: string,
	query: Record<string, string>
): Promise<ListedPage> {
	const response = await api()
		.get(path)
		.query(query)
		.set("Authorization", authorization);
	expect(response.status).toBe(200);

	return response.body as ListedPage;
}
