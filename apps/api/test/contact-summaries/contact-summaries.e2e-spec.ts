import { MailError } from "@nestjs/mail";
import { DataSource } from "typeorm";

import { Contact } from "../../src/contacts/entities/contact.entity";
import { LoggedEmail } from "../../src/email-log/entities/logged-email.entity";
import { Transaction } from "../../src/transactions/entities/transaction.entity";
import { User } from "../../src/users/entities/user.entity";
import { testApp, testMailbox, useTestApp } from "../helpers/app.helper";
import {
	monthPath,
	send,
	setupMonths,
	UNKNOWN_ID
} from "../helpers/contacts.helper";
import {
	createAdjustment,
	createContact,
	createInactiveContact,
	createSection,
	createSeries,
	createSplit,
	createTransaction,
	createTransactionItem
} from "../helpers/factories.helper";
import { expectError } from "../helpers/http.helper";

const MONTH = 12;

interface LastEmail {
	sentAt: string;
	to: string;
	cc: string[];
	hasChanged: boolean;
}

useTestApp();

async function setup() {
	const { userId, authorization, months } = await setupMonths(MONTH);
	const contact = await createContact(userId);

	return { userId, authorization, periodId: months[0].id, contact };
}

function summaryPath(contactId: string, month = MONTH): string {
	return monthPath(month, `/contacts/${contactId}/summary`);
}

describe("GET /api/v1/periods/:year/:month/contacts/:contactId/summary", () => {
	it("answers the three groups with their lines in order and the total", async () => {
		const { userId, authorization, periodId, contact } = await setup();
		const others = await createSection(periodId, {
			name: "Otros",
			type: "income",
			sortOrder: 2,
			countsInTotal: false
		});
		const home = await createSection(periodId, {
			name: "Hogar",
			sortOrder: 1,
			shareValue: 50,
			defaultContactId: contact.id
		});
		const series = await createSeries(userId, {
			kind: "installment",
			installmentTotal: 8
		});
		const rent = await createTransaction(home.id, { amount: 950_000 });
		const debt = await createTransaction(others.id, {
			description: "Deuda Prici",
			date: "2026-12-05",
			amount: 70_000,
			contactId: contact.id,
			sortOrder: 1
		});
		const item = await createTransactionItem(debt.id, {
			description: "Farmacia",
			date: "2026-12-03",
			amount: 70_000,
			shareType: "percent",
			shareValue: 50
		});
		const ripley = await createTransaction(others.id, {
			description: "Ripley Prici",
			amount: 210_000,
			contactId: contact.id,
			seriesId: series.id,
			installmentNumber: 3
		});
		const adjustment = await createAdjustment(periodId, contact.id);

		const response = await send(
			"get",
			summaryPath(contact.id),
			authorization
		);

		expect(response.status).toBe(200);
		expect(response.body).toEqual({
			contact: {
				id: contact.id,
				name: "Prici",
				email: null,
				deletedAt: null
			},
			shared: {
				lines: [
					{
						transactionId: rent.id,
						sectionId: home.id,
						sectionName: "Hogar",
						sectionType: "expense",
						description: "Arriendo",
						date: null,
						amount: 475_000,
						installment: null,
						items: []
					}
				],
				subtotal: 475_000
			},
			owed: {
				lines: [
					{
						transactionId: ripley.id,
						sectionId: others.id,
						sectionName: "Otros",
						sectionType: "income",
						description: "Ripley Prici",
						date: null,
						amount: 210_000,
						installment: { number: 3, total: 8 },
						items: []
					},
					{
						transactionId: debt.id,
						sectionId: others.id,
						sectionName: "Otros",
						sectionType: "income",
						description: "Deuda Prici",
						date: "2026-12-05",
						amount: 35_000,
						installment: null,
						items: [
							{
								id: item.id,
								description: "Farmacia",
								date: "2026-12-03",
								amount: 35_000
							}
						]
					}
				],
				subtotal: 245_000
			},
			adjustments: {
				lines: [
					{
						id: adjustment.id,
						description: "Remanente Crédito",
						amount: 90_000,
						sortOrder: 0
					}
				],
				subtotal: 90_000
			},
			total: 810_000,
			closedAt: null,
			payment: { status: "unpaid", paid: 0, pending: 810_000 },
			revision: expect.stringMatching(/^[0-9a-f]{64}$/) as string,
			lastEmail: null
		});
	});

	it("subtracts the part of the contact of an income and ignores the share of its section", async () => {
		const { authorization, periodId, contact } = await setup();
		const work = await createSection(periodId, {
			name: "Trabajo",
			type: "income",
			shareValue: 50
		});
		await createTransaction(work.id, {
			description: "Sueldo",
			amount: 1_000_000
		});
		const freelance = await createTransaction(work.id, {
			description: "Freelance",
			amount: 400_000,
			shareType: "percent",
			shareValue: 60
		});
		await createSplit(freelance.id, contact.id);
		const detailed = await createTransaction(work.id, {
			description: "Ventas",
			amount: 10_000
		});
		await createSplit(detailed.id, contact.id);
		await createTransactionItem(detailed.id, {
			amount: 10_000,
			shareType: "fixed",
			shareValue: 7_000
		});

		const response = await send(
			"get",
			summaryPath(contact.id),
			authorization
		);
		const month = await send(
			"get",
			monthPath(MONTH, "/summary"),
			authorization
		);

		expect(response.body).toMatchObject({
			shared: {
				lines: [
					{ description: "Freelance", amount: -160_000 },
					{ description: "Ventas", amount: -3_000, items: [] }
				],
				subtotal: -163_000
			},
			owed: { lines: [] },
			total: -163_000
		});
		expect(month.body).toMatchObject({ income: 1_247_000 });
	});

	it("charges the entries of an income section to its default contact unless they name another", async () => {
		const { userId, authorization, periodId, contact } = await setup();
		const juan = await createContact(userId, { name: "Juan" });
		const debts = await createSection(periodId, {
			name: "Deuda Prici",
			type: "income",
			defaultContactId: contact.id
		});
		await createTransaction(debts.id, {
			description: "Farmacia",
			amount: 9_000
		});
		await createTransaction(debts.id, {
			description: "Abono",
			amount: -4_000,
			sortOrder: 1
		});
		await createTransaction(debts.id, {
			description: "Pizza",
			amount: 14_000,
			contactId: juan.id,
			sortOrder: 2
		});

		const ofPrici = await send(
			"get",
			summaryPath(contact.id),
			authorization
		);
		const ofJuan = await send("get", summaryPath(juan.id), authorization);

		expect(ofPrici.body).toMatchObject({
			shared: { lines: [] },
			owed: {
				lines: [
					{ description: "Farmacia", amount: 9_000 },
					{ description: "Abono", amount: -4_000 }
				]
			},
			total: 5_000
		});
		expect(ofJuan.body).toMatchObject({
			owed: { lines: [{ description: "Pizza", amount: 14_000 }] },
			total: 14_000
		});
	});

	it("answers empty groups for a deactivated contact without lines", async () => {
		const { userId, authorization } = await setup();
		const inactive = await createInactiveContact(userId);

		const response = await send(
			"get",
			summaryPath(inactive.id),
			authorization
		);

		expect(response.body).toEqual({
			contact: {
				id: inactive.id,
				name: "Prici",
				email: null,
				deletedAt: expect.any(String) as string
			},
			shared: { lines: [], subtotal: 0 },
			owed: { lines: [], subtotal: 0 },
			adjustments: { lines: [], subtotal: 0 },
			total: 0,
			closedAt: null,
			payment: { status: "unpaid", paid: 0, pending: 0 },
			revision: expect.any(String) as string,
			lastEmail: null
		});
	});

	it("answers 422 when a total is out of range", async () => {
		const { authorization, periodId, contact } = await setup();
		for (let count = 0; count < 2; count++)
			await createAdjustment(periodId, contact.id, {
				amount: Number.MAX_SAFE_INTEGER
			});

		expectError(
			await send("get", summaryPath(contact.id), authorization),
			422,
			"SUMMARY_OUT_OF_RANGE"
		);
	});

	it("rejects what the user cannot reach", async () => {
		const { authorization, contact } = await setup();
		const foreign = await setup();

		expectError(await send("get", summaryPath(contact.id)), 401);
		for (const id of [UNKNOWN_ID, foreign.contact.id])
			expectError(
				await send("get", summaryPath(id), authorization),
				404,
				"CONTACT_NOT_FOUND"
			);
		expectError(
			await send("get", summaryPath(contact.id, 1), authorization),
			404,
			"PERIOD_NOT_FOUND"
		);
		expectError(
			await send("get", summaryPath("abc"), authorization),
			400,
			"BAD_REQUEST"
		);
	});
});

describe("the last email of a summary", () => {
	const EMAIL = "prici@example.com";

	async function setupSection() {
		const { userId, authorization, months } = await setupMonths(MONTH);
		const contact = await createContact(userId, { email: EMAIL });
		const section = await createSection(months[0].id, {
			shareValue: 50,
			defaultContactId: contact.id
		});
		const row = await createTransaction(section.id, { amount: 950_000 });

		return {
			userId,
			authorization,
			periodId: months[0].id,
			contact,
			section,
			row
		};
	}

	async function email(id: string, authorization: string, cc?: string[]) {
		const response = await send(
			"post",
			`${summaryPath(id)}/email`,
			authorization,
			{ cc }
		);
		expect(response.status).toBe(204);
	}

	async function lastEmail(id: string, authorization: string) {
		const response = await send("get", summaryPath(id), authorization);
		expect(response.status).toBe(200);

		return (response.body as { lastEmail: LastEmail | null }).lastEmail;
	}

	function loggedEmails() {
		return testApp().get(DataSource).getRepository(LoggedEmail);
	}

	it("is null until it is sent, and then tells when, to whom and the copies", async () => {
		const { authorization, contact } = await setupSection();
		expect(await lastEmail(contact.id, authorization)).toBeNull();
		const before = Date.now();

		await email(contact.id, authorization, ["ana@example.com"]);

		const sent = await lastEmail(contact.id, authorization);
		expect(sent).toEqual({
			sentAt: expect.any(String) as string,
			to: EMAIL,
			cc: ["ana@example.com"],
			hasChanged: false,
			version: {
				number: 1,
				total: 475_000,
				revision: expect.any(String) as string
			}
		});
		expect(
			Math.abs(new Date(sent?.sentAt ?? 0).getTime() - before)
		).toBeLessThan(60_000);
	});

	it("keeps every email and answers the latest, with the address it went to", async () => {
		const { authorization, contact } = await setupSection();
		await email(contact.id, authorization, ["ana@example.com"]);
		await send("patch", `/contacts/${contact.id}`, authorization, {
			email: "nueva@example.com"
		});
		expect(await lastEmail(contact.id, authorization)).toMatchObject({
			to: EMAIL,
			hasChanged: false
		});

		await email(contact.id, authorization);

		expect(await lastEmail(contact.id, authorization)).toMatchObject({
			to: "nueva@example.com",
			cc: []
		});
		expect(await loggedEmails().count()).toBe(2);
	});

	it("says the summary changed, and stops when the change is undone", async () => {
		const { authorization, contact, row } = await setupSection();
		await email(contact.id, authorization);
		const rowPath = monthPath(MONTH, `/transactions/${row.id}`);

		await send("patch", rowPath, authorization, { amount: 900_000 });
		expect(await lastEmail(contact.id, authorization)).toMatchObject({
			hasChanged: true
		});

		await send("patch", rowPath, authorization, { amount: 950_000 });
		expect(await lastEmail(contact.id, authorization)).toMatchObject({
			hasChanged: false
		});
	});

	it("ignores what the contact does not see", async () => {
		const { authorization, contact, section, row, periodId } =
			await setupSection();
		await email(contact.id, authorization);

		await send(
			"patch",
			monthPath(MONTH, `/transactions/${row.id}`),
			authorization,
			{ notes: "Pagado en efectivo", isPaid: true }
		);
		await send(
			"patch",
			monthPath(MONTH, `/sections/${section.id}`),
			authorization,
			{ name: "Casa" }
		);
		await createTransaction((await createSection(periodId)).id, {
			amount: 5_000
		});

		expect(await lastEmail(contact.id, authorization)).toMatchObject({
			hasChanged: false
		});
	});

	it("belongs to one contact and one month", async () => {
		const { userId, authorization, months } = await setupMonths(11, MONTH);
		const contact = await createContact(userId, { email: EMAIL });
		const other = await createContact(userId, { name: "Ana" });
		await email(contact.id, authorization);

		expect(await lastEmail(other.id, authorization)).toBeNull();
		const november = await send(
			"get",
			summaryPath(contact.id, 11),
			authorization
		);
		expect(november.body).toMatchObject({ lastEmail: null });
		expect(await loggedEmails().find()).toEqual([
			expect.objectContaining({
				contactId: contact.id,
				periodId: months[1].id
			})
		]);
	});

	it("is not recorded when the mail server rejects it", async () => {
		const { authorization, contact } = await setupSection();
		testMailbox().failNext(new MailError("rejected", { permanent: true }));

		expectError(
			await send(
				"post",
				`${summaryPath(contact.id)}/email`,
				authorization
			),
			502,
			"MAIL_SEND_ERROR"
		);

		expect(await lastEmail(contact.id, authorization)).toBeNull();
	});

	it("is recorded in a closed month, without changing it", async () => {
		const { authorization, contact } = await setupSection();
		const closed = await send(
			"patch",
			monthPath(MONTH, "/close"),
			authorization
		);

		await email(contact.id, authorization);

		expect(await lastEmail(contact.id, authorization)).toMatchObject({
			to: EMAIL
		});
		const month = await send("get", monthPath(MONTH), authorization);
		expect(month.body).toEqual(closed.body);
	});

	it.each(["contacts", "periods", "users"])(
		"still answers a success when its row in %s is deleted while it is being sent",
		async table => {
			const { userId, authorization, periodId } = await setupSection();
			const contact = await createContact(userId, {
				email: "ana@example.com"
			});
			const ids: Record<string, string> = {
				contacts: contact.id,
				periods: periodId,
				users: userId
			};
			const mailbox = testMailbox();
			const deliver = mailbox.send.bind(mailbox);
			const sending = jest
				.spyOn(mailbox, "send")
				.mockImplementationOnce(async mail => {
					await testApp()
						.get(DataSource)
						.query(`DELETE FROM ${table} WHERE id = $1`, [
							ids[table]
						]);
					return await deliver(mail);
				});

			await email(contact.id, authorization);

			sending.mockRestore();
			testMailbox().assertSent({ to: "ana@example.com" });
			expect(await loggedEmails().count()).toBe(0);
		}
	);

	it("never prevents deleting its contact or its month", async () => {
		const { userId, authorization } = await setupMonths(11, MONTH);
		const contact = await createInactiveContact(userId, { email: EMAIL });
		const kept = await createContact(userId, { email: "ana@example.com" });
		await email(contact.id, authorization);
		await email(kept.id, authorization);

		const contactRemoval = await send(
			"delete",
			`/contacts/${contact.id}`,
			authorization
		);
		expect(contactRemoval.status).toBe(204);
		expect(await loggedEmails().count()).toBe(1);

		const monthRemoval = await send(
			"delete",
			monthPath(MONTH),
			authorization
		);
		expect(monthRemoval.status).toBe(204);
		expect(await loggedEmails().count()).toBe(0);
	});

	it("goes away with the account", async () => {
		const { userId, authorization, contact } = await setupSection();
		await email(contact.id, authorization);

		await testApp()
			.get(DataSource)
			.getRepository(User)
			.delete({ id: userId });

		expect(await loggedEmails().count()).toBe(0);
	});

	function whileSending(act: () => Promise<unknown>) {
		const transport = testMailbox();
		const deliver = transport.send.bind(transport);
		return jest
			.spyOn(transport, "send")
			.mockImplementationOnce(async mail => {
				await act();
				return await deliver(mail);
			});
	}

	it("says the summary changed when an entry is edited while it is being sent", async () => {
		const { authorization, contact, row } = await setupSection();
		const delivery = whileSending(() =>
			testApp()
				.get(DataSource)
				.getRepository(Transaction)
				.update(row.id, { amount: 800_000 })
		);

		await email(contact.id, authorization);
		delivery.mockRestore();

		expect(await lastEmail(contact.id, authorization)).toMatchObject({
			hasChanged: true
		});
	});

	it("keeps the address it went to when the contact changes it while it is being sent", async () => {
		const { authorization, contact } = await setupSection();
		const delivery = whileSending(() =>
			testApp()
				.get(DataSource)
				.getRepository(Contact)
				.update(contact.id, { email: "other@example.com" })
		);

		await email(contact.id, authorization);
		delivery.mockRestore();

		expect(await lastEmail(contact.id, authorization)).toMatchObject({
			to: EMAIL,
			hasChanged: false
		});
	});

	it("still succeeds when the account is deleted while it is being sent", async () => {
		const { userId, authorization, contact } = await setupSection();
		const delivery = whileSending(() =>
			testApp().get(DataSource).getRepository(User).delete({ id: userId })
		);

		await email(contact.id, authorization);
		delivery.mockRestore();

		expect(await loggedEmails().count()).toBe(0);
	});

	it("records both emails when it is sent from two tabs at once", async () => {
		const { authorization, contact } = await setupSection();

		await Promise.all([
			email(contact.id, authorization),
			email(contact.id, authorization)
		]);

		expect(await loggedEmails().count()).toBe(2);
		expect(await lastEmail(contact.id, authorization)).toMatchObject({
			hasChanged: false
		});
	});

	it("survives sending twice while the month is deleted", async () => {
		const { authorization, contact } = await setupSection();
		const path = `${summaryPath(contact.id)}/email`;

		const [first, second, removal] = await Promise.all([
			send("post", path, authorization),
			send("post", path, authorization),
			send("delete", monthPath(MONTH), authorization)
		]);

		expect(removal.status).toBe(204);
		for (const { status } of [first, second])
			expect([204, 404]).toContain(status);
		expect(await loggedEmails().count()).toBe(0);
	});
});

describe("GET /api/v1/periods/:year/:month/contact-summaries", () => {
	it("lists by name the contacts with a line or an adjustment, also with total 0", async () => {
		const { userId, authorization, periodId, contact } = await setup();
		const beto = await createInactiveContact(userId, { name: "beto" });
		const ana = await createContact(userId, { name: "Ana" });
		await createContact(userId, { name: "Sin cuentas" });
		const section = await createSection(periodId, {
			shareValue: 50,
			defaultContactId: contact.id
		});
		await createTransaction(section.id, { amount: 1_000 });
		const split = await createTransaction(section.id, { amount: 600 });
		await createSplit(split.id, beto.id);
		await createAdjustment(periodId, ana.id, { amount: 10 });
		await createAdjustment(periodId, ana.id, { amount: -10 });

		const response = await send(
			"get",
			monthPath(MONTH, "/contact-summaries"),
			authorization
		);

		expect(response.status).toBe(200);
		expect(response.body).toEqual([
			{
				contact: {
					id: ana.id,
					name: "Ana",
					email: null,
					deletedAt: null
				},
				total: 0,
				payment: { status: "unpaid", paid: 0, pending: 0 }
			},
			{
				contact: {
					id: beto.id,
					name: "beto",
					email: null,
					deletedAt: expect.any(String) as string
				},
				total: 300,
				payment: { status: "unpaid", paid: 0, pending: 300 }
			},
			{
				contact: {
					id: contact.id,
					name: "Prici",
					email: null,
					deletedAt: null
				},
				total: 500,
				payment: { status: "unpaid", paid: 0, pending: 500 }
			}
		]);
	});

	it("rejects a missing session and a month that does not exist", async () => {
		const { authorization } = await setup();

		expectError(
			await send("get", monthPath(MONTH, "/contact-summaries")),
			401
		);
		expectError(
			await send(
				"get",
				monthPath(1, "/contact-summaries"),
				authorization
			),
			404,
			"PERIOD_NOT_FOUND"
		);
	});
});

describe("POST /api/v1/periods/:year/:month/contacts/:contactId/summary/email", () => {
	const EMAIL = "prici@example.com";

	function emailPath(contactId: string, month = MONTH): string {
		return `${summaryPath(contactId, month)}/email`;
	}

	it("emails the summary of the month only to the contact", async () => {
		const { userId, authorization, months } = await setupMonths(MONTH);
		const owner = await testApp()
			.get(DataSource)
			.getRepository(User)
			.findOneByOrFail({ id: userId });
		const contact = await createContact(userId, { email: EMAIL });
		const section = await createSection(months[0].id, {
			shareValue: 50,
			defaultContactId: contact.id
		});
		await createTransaction(section.id, {
			description: "Arriendo & <b>agua</b>",
			amount: 950_000
		});

		const response = await send(
			"post",
			emailPath(contact.id),
			authorization
		);

		expect(response.status).toBe(204);
		expect(response.body).toEqual({});
		expect(testMailbox().mails).toHaveLength(1);
		const mail = testMailbox().assertSent({ to: EMAIL });
		expect(mail.cc).toEqual([]);
		expect(mail.bcc).toEqual([]);
		expect(mail.message.replyTo).toEqual([
			{ name: owner.name, address: owner.email }
		]);
		expect(mail.subject).toMatch(/^Resumen de diciembre 2026 con /);
		expect(mail.html).toContain("Arriendo &amp; &lt;b&gt;agua&lt;/b&gt;");
		expect(mail.text).toContain("Arriendo & <b>agua</b>");
		expect(mail.text).toContain("$475.000");
	});

	it("copies the email to the addresses in cc", async () => {
		const { userId, authorization } = await setup();
		const contact = await createContact(userId, { email: EMAIL });
		const cc = ["ana@example.com", "beto@example.com", "caro@example.com"];

		const response = await send(
			"post",
			emailPath(contact.id),
			authorization,
			{ cc }
		);

		expect(response.status).toBe(204);
		expect(testMailbox().mails).toHaveLength(1);
		const mail = testMailbox().assertSent({ to: EMAIL });
		expect(mail.cc.map(({ address }) => address)).toEqual(cc);
	});

	it.each([
		["an empty body", {}],
		["no copies", { cc: [] }],
		["null", { cc: null }]
	])("sends only to the contact with %s", async (_, body) => {
		const { userId, authorization } = await setup();
		const contact = await createContact(userId, { email: EMAIL });

		const response = await send(
			"post",
			emailPath(contact.id),
			authorization,
			body
		);

		expect(response.status).toBe(204);
		expect(testMailbox().assertSent().cc).toEqual([]);
	});

	it.each([
		["a text", "ana@example.com"],
		["an invalid address", ["ana@example.com", "ana"]],
		["two addresses in one", ["ana@example.com, beto@example.com"]],
		["a header injection", ["ana@example.com\r\nBcc: x@example.com"]],
		["more than 3", Array(4).fill("ana@example.com")]
	])("rejects %s in cc and sends nothing", async (_, cc) => {
		const { userId, authorization } = await setup();
		const contact = await createContact(userId, { email: EMAIL });

		expectError(
			await send("post", emailPath(contact.id), authorization, { cc }),
			422,
			"VALIDATION_FAILED"
		);
		testMailbox().assertNotSent();
	});

	it("also emails a deactivated contact", async () => {
		const { userId, authorization } = await setup();
		const contact = await createInactiveContact(userId, { email: EMAIL });

		const response = await send(
			"post",
			emailPath(contact.id),
			authorization
		);

		expect(response.status).toBe(204);
		testMailbox().assertSent({ to: EMAIL });
	});

	it("rejects a contact without an email", async () => {
		const { authorization, contact } = await setup();

		expectError(
			await send("post", emailPath(contact.id), authorization),
			409,
			"CONTACT_WITHOUT_EMAIL"
		);
		testMailbox().assertNotSent();
	});

	it("answers 502 when the mail server rejects the email", async () => {
		const { userId, authorization } = await setup();
		const contact = await createContact(userId, { email: EMAIL });
		testMailbox().failNext(new MailError("rejected", { permanent: true }));

		expectError(
			await send("post", emailPath(contact.id), authorization),
			502,
			"MAIL_SEND_ERROR"
		);
	});

	it("sends nothing without a session, a month or a contact of the user", async () => {
		const { authorization, userId } = await setup();
		const contact = await createContact(userId, { email: EMAIL });
		const other = await setupMonths(MONTH);
		const foreign = await createContact(other.userId, { email: EMAIL });

		expectError(await send("post", emailPath(contact.id)), 401);
		expectError(
			await send("post", emailPath(contact.id, 1), authorization),
			404,
			"PERIOD_NOT_FOUND"
		);
		for (const id of [foreign.id, UNKNOWN_ID])
			expectError(
				await send("post", emailPath(id), authorization),
				404,
				"CONTACT_NOT_FOUND"
			);
		expectError(await send("post", emailPath("abc"), authorization), 400);
		testMailbox().assertNotSent();
	});
});
