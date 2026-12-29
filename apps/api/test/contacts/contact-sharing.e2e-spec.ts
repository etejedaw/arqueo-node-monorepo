import type { Contact } from "../../src/contacts/entities/contact.entity";
import { useTestApp } from "../helpers/app.helper";
import { createUserWithSession } from "../helpers/auth.helper";
import { send, UNKNOWN_ID } from "../helpers/contacts.helper";
import {
	createContact,
	createInactiveContact,
	usersRepository
} from "../helpers/factories.helper";
import { expectError } from "../helpers/http.helper";

const DEBTOR_EMAIL = "camila@arqueo.test";

useTestApp();

function sharingPath(contactId: string): string {
	return `/contacts/${contactId}/sharing`;
}

async function setup(contact: Partial<Contact> = {}) {
	const { user: owner, authorization } = await createUserWithSession({
		name: "Pedro"
	});
	const shared = await createContact(owner.id, {
		email: DEBTOR_EMAIL,
		...contact
	});

	return { owner, authorization, contact: shared };
}

async function creditorsOf(authorization: string) {
	const response = await send("get", "/debts", authorization);

	return response.body as { id: string; name: string }[];
}

describe("access to the sharing endpoints", () => {
	it.each(["put", "delete"] as const)(
		"%s answers 401 without a session, 400 for a malformed id and 404 for an unknown or foreign contact",
		async method => {
			const { contact } = await setup();
			const { authorization } = await createUserWithSession();

			expectError(
				await send(method, sharingPath(contact.id)),
				401,
				"UNAUTHORIZED"
			);
			expectError(
				await send(method, sharingPath("nope"), authorization),
				400
			);
			for (const id of [UNKNOWN_ID, contact.id])
				expectError(
					await send(method, sharingPath(id), authorization),
					404,
					"CONTACT_NOT_FOUND"
				);
		}
	);
});

describe("PUT /api/v1/contacts/:id/sharing", () => {
	it("lets a common user show the summary to the account with that email", async () => {
		const { authorization, contact } = await setup();
		const debtor = await createUserWithSession({ email: DEBTOR_EMAIL });
		const other = await createUserWithSession();
		expect(await creditorsOf(debtor.authorization)).toEqual([]);

		const response = await send(
			"put",
			sharingPath(contact.id),
			authorization
		);

		expect(response.status).toBe(204);
		expect(await creditorsOf(debtor.authorization)).toEqual([
			{ id: contact.id, name: "Pedro" }
		]);
		expect(await creditorsOf(other.authorization)).toEqual([]);
	});

	it("answers the same without the account, which sees it once it is created", async () => {
		const { authorization, contact } = await setup();

		const response = await send(
			"put",
			sharingPath(contact.id),
			authorization
		);

		expect(response.status).toBe(204);
		expect(response.body).toEqual({});
		const debtor = await createUserWithSession({ email: DEBTOR_EMAIL });
		expect(await creditorsOf(debtor.authorization)).toHaveLength(1);
	});

	it("answers 409 for a contact without an email and 404 for a deactivated one", async () => {
		const { owner, authorization, contact } = await setup({ email: null });
		const inactive = await createInactiveContact(owner.id, {
			email: DEBTOR_EMAIL
		});

		expectError(
			await send("put", sharingPath(contact.id), authorization),
			409,
			"CONTACT_WITHOUT_EMAIL"
		);
		expectError(
			await send("put", sharingPath(inactive.id), authorization),
			404,
			"CONTACT_NOT_FOUND"
		);
	});
});

describe("DELETE /api/v1/contacts/:id/sharing", () => {
	it("cuts the access at once, also with the contact deactivated or repeated", async () => {
		const { authorization, contact } = await setup({ sharedByEmail: true });
		const debtor = await createUserWithSession({ email: DEBTOR_EMAIL });
		await send(
			"patch",
			`/contacts/${contact.id}/deactivate`,
			authorization
		);
		expect(await creditorsOf(debtor.authorization)).toHaveLength(1);

		for (let attempt = 0; attempt < 2; attempt++)
			expect(
				(await send("delete", sharingPath(contact.id), authorization))
					.status
			).toBe(204);

		expect(await creditorsOf(debtor.authorization)).toEqual([]);
	});
});

describe("a shared contact", () => {
	it.each([
		["another email", { email: "otra@arqueo.test" }, false],
		["no email", { email: null }, false],
		["the same email", { email: DEBTOR_EMAIL }, true],
		["another name", { name: "Cami" }, true]
	])(
		"with %s after an edit answers whether it is still shared",
		async (_change, body, isShared) => {
			const { authorization, contact } = await setup({
				sharedByEmail: true
			});

			const response = await send(
				"patch",
				`/contacts/${contact.id}`,
				authorization,
				body
			);

			expect(response.status).toBe(200);
			expect(response.body).toMatchObject({ sharedByEmail: isShared });
		}
	);

	it("follows the current email of the account", async () => {
		await setup({ sharedByEmail: true });
		const { user, authorization } = await createUserWithSession({
			email: DEBTOR_EMAIL
		});

		await usersRepository().update(user.id, { email: "nueva@arqueo.test" });

		expect(await creditorsOf(authorization)).toEqual([]);
	});

	it("is hidden while its owner is deactivated", async () => {
		const { owner } = await setup({ sharedByEmail: true });
		const debtor = await createUserWithSession({ email: DEBTOR_EMAIL });

		await usersRepository().softDelete(owner.id);
		expect(await creditorsOf(debtor.authorization)).toEqual([]);

		await usersRepository().restore(owner.id);
		expect(await creditorsOf(debtor.authorization)).toHaveLength(1);
	});

	it("is never shown to its own owner", async () => {
		const { user: owner, authorization } = await createUserWithSession();
		await createContact(owner.id, {
			email: owner.email,
			sharedByEmail: true
		});

		expect(await creditorsOf(authorization)).toEqual([]);
	});

	it("shows each owner apart, whatever their role", async () => {
		const { contact } = await setup({ sharedByEmail: true });
		const debtor = await createUserWithSession({ email: DEBTOR_EMAIL });
		const { user: admin } = await createUserWithSession({
			name: "Ada",
			isAdmin: true
		});
		const second = await createContact(admin.id, {
			email: DEBTOR_EMAIL,
			sharedByEmail: true
		});

		expect(await creditorsOf(debtor.authorization)).toEqual([
			{ id: second.id, name: "Ada" },
			{ id: contact.id, name: "Pedro" }
		]);
	});

	it("cannot be stored without an email", async () => {
		await expect(
			setup({ email: null, sharedByEmail: true })
		).rejects.toThrow(/chk_contacts_shared_by_email/);
	});
});
