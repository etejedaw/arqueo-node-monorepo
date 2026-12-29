import { useTestApp } from "../helpers/app.helper";
import { createUserWithSession } from "../helpers/auth.helper";
import { Method, send, UNKNOWN_ID } from "../helpers/contacts.helper";
import {
	contactById,
	createContact,
	createInactiveContact,
	createUser,
	usersRepository
} from "../helpers/factories.helper";
import {
	expectError,
	expectUnknownFields,
	expectValidationError
} from "../helpers/http.helper";

useTestApp();

function linkPath(contactId: string): string {
	return `/contact-links/${contactId}`;
}

async function setup() {
	const { user: admin, authorization } = await createUserWithSession({
		isAdmin: true
	});
	const contact = await createContact(admin.id, { name: "La Cami" });
	const account = await createUser({ name: "Camila" });

	return { admin, authorization, contact, account };
}

describe("access to every contact link endpoint", () => {
	const endpoints: [Method, string][] = [
		["get", "/contact-links"],
		["put", linkPath(UNKNOWN_ID)],
		["delete", linkPath(UNKNOWN_ID)]
	];

	it.each(endpoints)(
		"%s %s answers 401 without a session",
		async (method, path) => {
			expectError(await send(method, path), 401, "UNAUTHORIZED");
		}
	);

	it.each(endpoints)(
		"%s %s answers 403 to a common user",
		async (method, path) => {
			const { authorization } = await createUserWithSession();

			expectError(
				await send(method, path, authorization),
				403,
				"FORBIDDEN"
			);
		}
	);
});

describe("GET /api/v1/contact-links", () => {
	it("lists the own links, also of deactivated contacts, and nothing else", async () => {
		const { admin, authorization, account } = await setup();
		const { user: otherAdmin } = await createUserWithSession({
			isAdmin: true
		});
		const linked = await createInactiveContact(admin.id, {
			linkedUserId: account.id
		});
		await createContact(otherAdmin.id, { linkedUserId: account.id });

		const response = await send("get", "/contact-links", authorization);

		expect(response.status).toBe(200);
		expect(response.body).toEqual([
			{ contactId: linked.id, userId: account.id }
		]);
	});
});

describe("PUT /api/v1/contact-links/:contactId", () => {
	it("links the contact without changing its data, also when it is repeated", async () => {
		const { authorization, contact, account } = await setup();

		for (let attempt = 0; attempt < 2; attempt++) {
			const response = await send(
				"put",
				linkPath(contact.id),
				authorization,
				{ userId: account.id }
			);
			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				contactId: contact.id,
				userId: account.id
			});
		}

		expect(await contactById(contact.id)).toMatchObject({
			name: "La Cami",
			email: null,
			linkedUserId: account.id
		});
	});

	it("lets several admins link their contacts to the same account", async () => {
		const first = await setup();
		const second = await setup();

		for (const { authorization, contact } of [first, second])
			expect(
				(
					await send("put", linkPath(contact.id), authorization, {
						userId: first.account.id
					})
				).status
			).toBe(200);
	});

	it("rejects a body without a valid account", async () => {
		const { authorization, contact, account } = await setup();

		for (const body of [{}, { userId: null }, { userId: "camila" }])
			expectValidationError(
				await send("put", linkPath(contact.id), authorization, body),
				["userId"]
			);
		expectUnknownFields(
			await send("put", linkPath(contact.id), authorization, {
				userId: account.id,
				ownerUserId: account.id
			}),
			["ownerUserId"]
		);
		expectError(
			await send("put", linkPath("nope"), authorization, {
				userId: account.id
			}),
			400
		);
	});

	it("answers 404 for a contact that is unknown, foreign or deactivated", async () => {
		const { admin, authorization, account } = await setup();
		const foreign = await createContact(account.id);
		const deactivated = await createInactiveContact(admin.id);

		for (const id of [UNKNOWN_ID, foreign.id, deactivated.id])
			expectError(
				await send("put", linkPath(id), authorization, {
					userId: account.id
				}),
				404,
				"CONTACT_NOT_FOUND"
			);
	});

	it("answers 404 for an account that is unknown or deactivated", async () => {
		const { authorization, contact, account } = await setup();
		await usersRepository().softDelete(account.id);

		for (const userId of [UNKNOWN_ID, account.id])
			expectError(
				await send("put", linkPath(contact.id), authorization, {
					userId
				}),
				404,
				"USER_NOT_FOUND"
			);
	});

	it("answers 409 for the own account", async () => {
		const { admin, authorization, contact } = await setup();

		expectError(
			await send("put", linkPath(contact.id), authorization, {
				userId: admin.id
			}),
			409,
			"CONTACT_LINK_TO_OWN_ACCOUNT"
		);
	});

	it("answers 409 for a contact linked to another account, and keeps it", async () => {
		const { authorization, contact, account } = await setup();
		await send("put", linkPath(contact.id), authorization, {
			userId: account.id
		});

		expectError(
			await send("put", linkPath(contact.id), authorization, {
				userId: (await createUser()).id
			}),
			409,
			"CONTACT_ALREADY_LINKED"
		);
		expect((await contactById(contact.id))?.linkedUserId).toBe(account.id);
	});

	it("answers 409 for an account that another own contact has, also deactivated", async () => {
		const { admin, authorization, contact, account } = await setup();
		await createInactiveContact(admin.id, { linkedUserId: account.id });

		expectError(
			await send("put", linkPath(contact.id), authorization, {
				userId: account.id
			}),
			409,
			"ACCOUNT_ALREADY_LINKED"
		);
	});

	it("gives the account to only one of the contacts that ask for it at once", async () => {
		const { admin, authorization, contact, account } = await setup();
		const others = await Promise.all(
			[1, 2, 3].map(() => createContact(admin.id))
		);

		const responses = await Promise.all(
			[contact, ...others].map(({ id }) =>
				send("put", linkPath(id), authorization, {
					userId: account.id
				})
			)
		);

		expect(responses.map(({ status }) => status).sort()).toEqual([
			200, 409, 409, 409
		]);
	});

	it("keeps one account when a contact is linked to several at once", async () => {
		const { authorization, contact, account } = await setup();
		const accounts = [account, await createUser(), await createUser()];

		const responses = await Promise.all(
			accounts.map(({ id }) =>
				send("put", linkPath(contact.id), authorization, {
					userId: id
				})
			)
		);

		expect(responses.map(({ status }) => status).sort()).toEqual([
			200, 409, 409
		]);
		const winner = responses.findIndex(({ status }) => status === 200);
		expect((await contactById(contact.id))?.linkedUserId).toBe(
			accounts[winner].id
		);
	});

	it("never fails when the account is deleted at the same time", async () => {
		const { authorization, contact, account } = await setup();

		const [linked, deleted] = await Promise.all([
			send("put", linkPath(contact.id), authorization, {
				userId: account.id
			}),
			send("delete", `/admin/users/${account.id}`, authorization)
		]);

		expect([200, 404]).toContain(linked.status);
		expect(deleted.status).toBe(204);
		expect((await contactById(contact.id))?.linkedUserId).toBeNull();
	});
});

describe("DELETE /api/v1/contact-links/:contactId", () => {
	it("unlinks a contact, also deactivated or already unlinked", async () => {
		const { admin, authorization, account } = await setup();
		const contact = await createInactiveContact(admin.id, {
			linkedUserId: account.id
		});

		for (let attempt = 0; attempt < 2; attempt++)
			expect(
				(await send("delete", linkPath(contact.id), authorization))
					.status
			).toBe(204);

		expect(await contactById(contact.id)).toMatchObject({
			name: "Prici",
			linkedUserId: null
		});
	});

	it("answers 404 for an unknown or foreign contact, and keeps its link", async () => {
		const { authorization, account } = await setup();
		const { user: otherAdmin } = await createUserWithSession({
			isAdmin: true
		});
		const foreign = await createContact(otherAdmin.id, {
			linkedUserId: account.id
		});

		for (const id of [UNKNOWN_ID, foreign.id])
			expectError(
				await send("delete", linkPath(id), authorization),
				404,
				"CONTACT_NOT_FOUND"
			);
		expect((await contactById(foreign.id))?.linkedUserId).toBe(account.id);
	});
});

describe("the link in the rest of the API", () => {
	it("does not appear in the contacts nor can it be written through them", async () => {
		const { authorization, contact, account } = await setup();
		await send("put", linkPath(contact.id), authorization, {
			userId: account.id
		});

		const response = await send(
			"get",
			`/contacts/${contact.id}`,
			authorization
		);
		expect(response.body).not.toHaveProperty("linkedUserId");
		expectUnknownFields(
			await send("patch", `/contacts/${contact.id}`, authorization, {
				linkedUserId: null
			}),
			["linkedUserId"]
		);
	});

	it("keeps the contact and its history when the account is deleted", async () => {
		const { authorization, contact, account } = await setup();
		await send("put", linkPath(contact.id), authorization, {
			userId: account.id
		});

		await send("delete", `/admin/users/${account.id}`, authorization);

		expect(await contactById(contact.id)).toMatchObject({
			name: "La Cami",
			linkedUserId: null,
			deletedAt: null
		});
	});

	it("is protected by the database against the own account and duplicates", async () => {
		const { admin, account } = await setup();

		await expect(
			createContact(admin.id, { linkedUserId: admin.id })
		).rejects.toThrow("chk_contacts_linked_user_id");
		await createContact(admin.id, { linkedUserId: account.id });
		await expect(
			createContact(admin.id, { linkedUserId: account.id })
		).rejects.toThrow("idx_contacts_owner_user_id_linked_user_id");
	});
});
