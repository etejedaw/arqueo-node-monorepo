import { MailError } from "@nestjs/mail";
import { DataSource } from "typeorm";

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
			closedAt: null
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
			closedAt: null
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
				total: 0
			},
			{
				contact: {
					id: beto.id,
					name: "beto",
					email: null,
					deletedAt: expect.any(String) as string
				},
				total: 300
			},
			{
				contact: {
					id: contact.id,
					name: "Prici",
					email: null,
					deletedAt: null
				},
				total: 500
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
