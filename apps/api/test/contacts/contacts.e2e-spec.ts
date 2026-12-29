import { useTestApp } from "../helpers/app.helper";
import {
	bearer,
	createUserWithSession,
	signAccessToken
} from "../helpers/auth.helper";
import { Method, send, UNKNOWN_ID } from "../helpers/contacts.helper";
import {
	contactById,
	createAdjustment,
	createContact,
	createInactiveContact,
	createPeriod,
	createSection,
	createSeries,
	createSplit,
	createTransaction,
	createUser,
	seriesById,
	usersRepository
} from "../helpers/factories.helper";
import {
	expectError,
	expectUnknownFields,
	expectValidationError,
	keysOf
} from "../helpers/http.helper";

const CONTACT_KEYS = [
	"alias",
	"createdAt",
	"deletedAt",
	"email",
	"id",
	"name",
	"sharedByEmail",
	"updatedAt"
];
const EMAIL = "prici@arqueo.test";
const EMAIL_IN_USE = "CONTACT_EMAIL_ALREADY_IN_USE";
const INVALID_ALIASES = ["", "   ", "🌵", 9, ["Pri"], "a".repeat(81)];
const INVALID_EMAILS = ["", "   ", "sin-arroba", "a@", "@b.cl", 9, [EMAIL]];

useTestApp();

interface ContactBody {
	id: string;
	name: string;
	alias: string | null;
	email: string | null;
	deletedAt: string | null;
}

function namesOf(body: unknown): string[] {
	return (body as ContactBody[]).map(({ name }) => name);
}

describe("session on every contacts endpoint", () => {
	it.each<[Method, string]>([
		["get", ""],
		["get", `/${UNKNOWN_ID}`],
		["post", ""],
		["patch", `/${UNKNOWN_ID}`],
		["patch", `/${UNKNOWN_ID}/deactivate`],
		["patch", `/${UNKNOWN_ID}/reactivate`],
		["delete", `/${UNKNOWN_ID}`]
	])(
		"%s /api/v1/contacts%s answers 401 without a session",
		async (method, path) => {
			expectError(
				await send(method, `/contacts${path}`),
				401,
				"UNAUTHORIZED"
			);
		}
	);

	it("answers 401 to a deactivated user", async () => {
		const user = await createUser();
		const authorization = bearer(await signAccessToken(user.id));
		await usersRepository().softDelete(user.id);

		expectError(await send("get", "/contacts", authorization), 401);
	});

	it("lets an admin manage only their own contacts", async () => {
		const { user, authorization } = await createUserWithSession({
			isAdmin: true
		});
		await createContact(user.id, { name: "Mío" });
		await createContact((await createUser()).id, { name: "Ajeno" });

		const response = await send("get", "/contacts", authorization);

		expect(namesOf(response.body)).toEqual(["Mío"]);
	});
});

describe("GET /api/v1/contacts", () => {
	it("lists the active contacts by name, ignoring case and accents", async () => {
		const { user, authorization } = await createUserWithSession();
		for (const name of ["prici", "Zoe", "Álvaro", "Beto"])
			await createContact(user.id, { name });
		await createInactiveContact(user.id, { name: "Ana" });

		for (const query of ["", "?scope=active"]) {
			const response = await send(
				"get",
				`/contacts${query}`,
				authorization
			);

			expect(response.status).toBe(200);
			expect(namesOf(response.body)).toEqual([
				"Álvaro",
				"Beto",
				"prici",
				"Zoe"
			]);
		}
	});

	it("includes the deactivated contacts with scope=all", async () => {
		const { user, authorization } = await createUserWithSession();
		await createContact(user.id, { name: "Prici" });
		await createInactiveContact(user.id, { name: "Ana" });

		const response = await send(
			"get",
			"/contacts?scope=all",
			authorization
		);

		expect(namesOf(response.body)).toEqual(["Ana", "Prici"]);
		expect(
			(response.body as ContactBody[]).map(({ deletedAt }) => deletedAt)
		).toEqual([expect.any(String), null]);
	});

	it.each(["none", "ALL", ""])("rejects the scope %p", async scope => {
		const { authorization } = await createUserWithSession();

		expectValidationError(
			await send("get", `/contacts?scope=${scope}`, authorization),
			["scope"]
		);
	});
});

describe("GET /api/v1/contacts/:id", () => {
	it("answers a contact with exactly the documented fields", async () => {
		const { user, authorization } = await createUserWithSession();
		const contact = await createContact(user.id, {
			alias: "Pri",
			email: EMAIL
		});

		const response = await send(
			"get",
			`/contacts/${contact.id}`,
			authorization
		);

		expect(response.status).toBe(200);
		expect(keysOf(response.body)).toEqual(CONTACT_KEYS);
		expect(response.body).toMatchObject({
			id: contact.id,
			name: "Prici",
			alias: "Pri",
			email: EMAIL,
			deletedAt: null
		});
	});

	it("answers a deactivated contact", async () => {
		const { user, authorization } = await createUserWithSession();
		const contact = await createInactiveContact(user.id);

		const response = await send(
			"get",
			`/contacts/${contact.id}`,
			authorization
		);

		expect((response.body as ContactBody).deletedAt).toEqual(
			expect.any(String)
		);
	});
});

describe("contacts that cannot be reached by id", () => {
	it.each<[Method, string]>([
		["get", ""],
		["patch", ""],
		["patch", "/deactivate"],
		["patch", "/reactivate"],
		["delete", ""]
	])("%s /api/v1/contacts/:id%s", async (method, path) => {
		const { authorization } = await createUserWithSession();
		const foreign = await createContact((await createUser()).id);
		const body =
			path === "" && method === "patch" ? { name: "X" } : undefined;

		for (const id of [UNKNOWN_ID, foreign.id])
			expectError(
				await send(
					method,
					`/contacts/${id}${path}`,
					authorization,
					body
				),
				404,
				"CONTACT_NOT_FOUND"
			);
		expectError(
			await send(method, `/contacts/abc${path}`, authorization, body),
			400,
			"BAD_REQUEST"
		);
		expect(await contactById(foreign.id)).toMatchObject({
			name: "Prici",
			deletedAt: null
		});
	});
});

describe("POST /api/v1/contacts", () => {
	it("creates a contact of the user with its name trimmed", async () => {
		const { user, authorization } = await createUserWithSession();

		const response = await send("post", "/contacts", authorization, {
			name: "  Ñusta Pérez 🌵 "
		});

		expect(response.status).toBe(201);
		expect(keysOf(response.body)).toEqual(CONTACT_KEYS);
		expect(response.body).toMatchObject({
			name: "Ñusta Pérez 🌵",
			alias: null,
			email: null,
			deletedAt: null
		});
		expect(
			await contactById((response.body as ContactBody).id)
		).toMatchObject({ ownerUserId: user.id, alias: null, email: null });
	});

	it.each([
		undefined,
		null,
		"",
		"   ",
		"🌵",
		9,
		["Prici"],
		"a".repeat(81),
		"Pri\u0000ci"
	])("rejects the name %p", async name => {
		const { authorization } = await createUserWithSession();

		expectValidationError(
			await send("post", "/contacts", authorization, { name }),
			["name"]
		);
	});

	it("accepts 80 characters and two contacts with the same name", async () => {
		const { authorization } = await createUserWithSession();
		const body = { name: "a".repeat(80) };

		const responses = await Promise.all([
			send("post", "/contacts", authorization, body),
			send("post", "/contacts", authorization, body)
		]);

		expect(responses.map(({ status }) => status)).toEqual([201, 201]);
	});

	it("trims the alias and normalizes the email", async () => {
		const { authorization } = await createUserWithSession();

		const response = await send("post", "/contacts", authorization, {
			name: "Prici",
			alias: "  La Pri 🌵 ",
			email: "  PRICI@Arqueo.TEST \t"
		});

		expect(response.status).toBe(201);
		const details = { alias: "La Pri 🌵", email: EMAIL };
		expect(response.body).toMatchObject(details);
		expect(
			await contactById((response.body as ContactBody).id)
		).toMatchObject(details);
	});

	it("accepts a null alias and email, and repeats them between contacts", async () => {
		const { authorization } = await createUserWithSession();
		const body = { name: "Prici", alias: null, email: null };

		for (let attempt = 0; attempt < 2; attempt++) {
			const response = await send(
				"post",
				"/contacts",
				authorization,
				body
			);

			expect(response.status).toBe(201);
			expect(response.body).toMatchObject(body);
		}
	});

	it("accepts the same alias in two contacts", async () => {
		const { authorization } = await createUserWithSession();
		const body = { name: "Prici", alias: "a".repeat(80) };

		for (let attempt = 0; attempt < 2; attempt++)
			expect(
				(await send("post", "/contacts", authorization, body)).status
			).toBe(201);
	});

	it.each(INVALID_ALIASES)("rejects the alias %p", async alias => {
		const { authorization } = await createUserWithSession();

		expectValidationError(
			await send("post", "/contacts", authorization, {
				name: "Prici",
				alias
			}),
			["alias"]
		);
	});

	it.each(INVALID_EMAILS)("rejects the email %p", async email => {
		const { authorization } = await createUserWithSession();

		expectValidationError(
			await send("post", "/contacts", authorization, {
				name: "Prici",
				email
			}),
			["email"]
		);
	});

	it("answers 409 for the email of another contact, also deactivated", async () => {
		const { user, authorization } = await createUserWithSession();
		await createContact(user.id, { email: EMAIL });
		await createInactiveContact(user.id, { email: "ana@arqueo.test" });

		for (const email of [EMAIL.toUpperCase(), "ana@arqueo.test"])
			expectError(
				await send("post", "/contacts", authorization, {
					name: "Otra",
					email
				}),
				409,
				EMAIL_IN_USE
			);
	});

	it("accepts an email that another user has in their contacts", async () => {
		const { authorization } = await createUserWithSession();
		await createContact((await createUser()).id, { email: EMAIL });

		const response = await send("post", "/contacts", authorization, {
			name: "Prici",
			email: EMAIL
		});

		expect(response.status).toBe(201);
	});

	it("keeps one contact when the same email is created at once", async () => {
		const { authorization } = await createUserWithSession();
		const body = { name: "Prici", email: EMAIL };

		const responses = await Promise.all(
			[1, 2, 3, 4].map(() =>
				send("post", "/contacts", authorization, body)
			)
		);

		expect(responses.map(({ status }) => status).sort()).toEqual([
			201, 409, 409, 409
		]);
		for (const response of responses.filter(({ status }) => status === 409))
			expectError(response, 409, EMAIL_IN_USE);
	});

	it("rejects the owner", async () => {
		const { authorization } = await createUserWithSession();

		expectUnknownFields(
			await send("post", "/contacts", authorization, {
				name: "Prici",
				ownerUserId: UNKNOWN_ID
			}),
			["ownerUserId"]
		);
	});
});

describe("PATCH /api/v1/contacts/:id", () => {
	it("renames the contact and changes nothing with an empty body", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id);

		const renamed = await send("patch", `/contacts/${id}`, authorization, {
			name: " Priscila "
		});
		const same = await send("patch", `/contacts/${id}`, authorization, {});

		expect(renamed.status).toBe(200);
		expect(renamed.body).toMatchObject({ id, name: "Priscila" });
		expect(same.body).toMatchObject({ id, name: "Priscila" });
		expect((await contactById(id))?.name).toBe("Priscila");
	});

	it.each([null, "", "!!", 9])("rejects the name %p", async name => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id);

		expectValidationError(
			await send("patch", `/contacts/${id}`, authorization, { name }),
			["name"]
		);
	});

	it("changes only the fields it receives and clears them with null", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id);
		const path = `/contacts/${id}`;

		const filled = await send("patch", path, authorization, {
			alias: " Pri ",
			email: " PRICI@arqueo.test "
		});
		const withoutAlias = await send("patch", path, authorization, {
			alias: null
		});
		const withoutEmail = await send("patch", path, authorization, {
			email: null
		});

		expect(filled.body).toMatchObject({
			name: "Prici",
			alias: "Pri",
			email: EMAIL
		});
		expect(withoutAlias.body).toMatchObject({ alias: null, email: EMAIL });
		expect(withoutEmail.body).toMatchObject({
			name: "Prici",
			alias: null,
			email: null
		});
		expect(await contactById(id)).toMatchObject({
			name: "Prici",
			alias: null,
			email: null
		});
	});

	it.each(INVALID_ALIASES)("rejects the alias %p", async alias => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id);

		expectValidationError(
			await send("patch", `/contacts/${id}`, authorization, { alias }),
			["alias"]
		);
	});

	it.each(INVALID_EMAILS)("rejects the email %p", async email => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id);

		expectValidationError(
			await send("patch", `/contacts/${id}`, authorization, { email }),
			["email"]
		);
	});

	it("answers 409 for the email of another contact and accepts its own", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id, { email: EMAIL });
		await createInactiveContact(user.id, { email: "ana@arqueo.test" });

		const own = await send("patch", `/contacts/${id}`, authorization, {
			email: EMAIL
		});

		expect(own.status).toBe(200);
		expectError(
			await send("patch", `/contacts/${id}`, authorization, {
				email: "ana@arqueo.test"
			}),
			409,
			EMAIL_IN_USE
		);
		expect((await contactById(id))?.email).toBe(EMAIL);
	});

	it("gives the email to only one of the contacts that ask for it at once", async () => {
		const { user, authorization } = await createUserWithSession();
		const juan = await createContact(user.id, { name: "Juan" });
		const ana = await createContact(user.id, { name: "Ana" });
		const body = { email: EMAIL };

		const responses = await Promise.all([
			send("patch", `/contacts/${juan.id}`, authorization, body),
			send("patch", `/contacts/${ana.id}`, authorization, body),
			send("post", "/contacts", authorization, { name: "Zoe", ...body })
		]);

		const rejected = responses.filter(({ status }) => status === 409);
		expect(rejected).toHaveLength(2);
		for (const response of rejected)
			expectError(response, 409, EMAIL_IN_USE);
	});

	it("answers 404 for a deactivated contact", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createInactiveContact(user.id);

		expectError(
			await send("patch", `/contacts/${id}`, authorization, {
				name: "Otra"
			}),
			404,
			"CONTACT_NOT_FOUND"
		);
	});
});

describe("PATCH /api/v1/contacts/:id/deactivate and /reactivate", () => {
	it("deactivates and reactivates, also when it is repeated", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id);

		for (const [action, isActive] of [
			["deactivate", false],
			["deactivate", false],
			["reactivate", true],
			["reactivate", true]
		] as const) {
			const response = await send(
				"patch",
				`/contacts/${id}/${action}`,
				authorization
			);

			expect(response.status).toBe(204);
			expect(response.body).toEqual({});
			expect((await contactById(id))?.deletedAt === null).toBe(isActive);
		}
	});

	it("keeps the first deactivation date when it is repeated", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createInactiveContact(user.id);
		const before = await contactById(id);

		await send("patch", `/contacts/${id}/deactivate`, authorization);

		expect((await contactById(id))?.deletedAt).toEqual(before?.deletedAt);
	});

	it("answers every simultaneous click", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id);

		const responses = await Promise.all(
			["deactivate", "reactivate", "deactivate", "deactivate"].map(
				action =>
					send("patch", `/contacts/${id}/${action}`, authorization)
			)
		);

		expect(responses.map(({ status }) => status)).toEqual([
			204, 204, 204, 204
		]);
	});
});

function createDebtorSeries(userId: string, contactId: string) {
	return createSeries(userId, {
		kind: "installment",
		installmentTotal: 3,
		debtorContactId: contactId,
		debtorAmount: 1000
	});
}

describe("DELETE /api/v1/contacts/:id", () => {
	it("deletes a deactivated contact for good and frees its email", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createInactiveContact(user.id, { email: EMAIL });

		const response = await send("delete", `/contacts/${id}`, authorization);

		expect(response.status).toBe(204);
		expect(response.body).toEqual({});
		expect(await contactById(id)).toBeNull();
		expectError(
			await send("delete", `/contacts/${id}`, authorization),
			404,
			"CONTACT_NOT_FOUND"
		);
		const created = await send("post", "/contacts", authorization, {
			name: "Prici",
			email: EMAIL
		});
		expect(created.status).toBe(201);
	});

	it("answers 409 for an active contact, even if it is used", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id);
		const period = await createPeriod(user.id, 2026, 12);
		await createSection(period.id, { defaultContactId: id });

		expectError(
			await send("delete", `/contacts/${id}`, authorization),
			409,
			"CONTACT_STILL_ACTIVE"
		);
		expect(await contactById(id)).toMatchObject({ deletedAt: null });
	});

	it("deletes a contact whose purchase has no rows left in any month", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createInactiveContact(user.id);
		const series = await createDebtorSeries(user.id, id);
		const period = await createPeriod(user.id, 2026, 12);
		const section = await createSection(period.id);
		await createTransaction(section.id, {
			seriesId: series.id,
			installmentNumber: 1
		});
		expectError(
			await send("delete", `/contacts/${id}`, authorization),
			409,
			"CONTACT_IN_USE"
		);
		await send("delete", "/periods/2026/12", authorization);

		const response = await send("delete", `/contacts/${id}`, authorization);

		expect(response.status).toBe(204);
		expect(await contactById(id)).toBeNull();
		expect(await seriesById(series.id)).toBeNull();
	});

	it("keeps the purchase without rows when the contact is not deleted", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createContact(user.id);
		const series = await createDebtorSeries(user.id, id);

		expectError(
			await send("delete", `/contacts/${id}`, authorization),
			409,
			"CONTACT_STILL_ACTIVE"
		);
		expect(await seriesById(series.id)).not.toBeNull();
	});

	it.each<[string, (use: ContactUse) => Promise<unknown>]>([
		[
			"a section",
			({ periodId, contactId }) =>
				createSection(periodId, { defaultContactId: contactId })
		],
		[
			"a transaction",
			({ sectionId, contactId }) =>
				createTransaction(sectionId, { contactId })
		],
		[
			"a split",
			async ({ sectionId, contactId }) =>
				createSplit((await createTransaction(sectionId)).id, contactId)
		],
		[
			"the debtor of a series",
			async ({ userId, sectionId, contactId }) => {
				const series = await createDebtorSeries(userId, contactId);
				await createTransaction(sectionId, {
					seriesId: series.id,
					installmentNumber: 1
				});
			}
		],
		[
			"an adjustment",
			({ periodId, contactId }) => createAdjustment(periodId, contactId)
		]
	])("answers 409 and keeps a contact used in %s", async (_place, use) => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createInactiveContact(user.id);
		const period = await createPeriod(user.id, 2026, 12);
		const section = await createSection(period.id);
		await use({
			userId: user.id,
			periodId: period.id,
			sectionId: section.id,
			contactId: id
		});

		expectError(
			await send("delete", `/contacts/${id}`, authorization),
			409,
			"CONTACT_IN_USE"
		);
		expect((await contactById(id))?.deletedAt).toBeInstanceOf(Date);
	});

	it("deletes it once when it is clicked twice", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createInactiveContact(user.id);

		const responses = await Promise.all(
			[1, 2, 3].map(() =>
				send("delete", `/contacts/${id}`, authorization)
			)
		);

		expect(responses.map(({ status }) => status).sort()).toEqual([
			204, 404, 404
		]);
	});

	it("never deletes a contact that was reactivated first", async () => {
		const { user, authorization } = await createUserWithSession();
		const { id } = await createInactiveContact(user.id);

		const [reactivated, deleted] = await Promise.all([
			send("patch", `/contacts/${id}/reactivate`, authorization),
			send("delete", `/contacts/${id}`, authorization)
		]);

		expect([
			[204, 409],
			[404, 204]
		]).toContainEqual([reactivated.status, deleted.status]);
		expect((await contactById(id)) === null).toBe(deleted.status === 204);
	});
});

interface ContactUse {
	userId: string;
	periodId: string;
	sectionId: string;
	contactId: string;
}
