import { MailError } from "@nestjs/mail";
import { DataSource } from "typeorm";

import { SectionNoticesMailerService } from "../../src/contact-summaries/section-notices-mailer.service";
import { Contact } from "../../src/contacts/entities/contact.entity";
import { MailService } from "../../src/mail/mail.service";
import { SectionNotice } from "../../src/section-notices/entities/section-notice.entity";
import { testApp, testMailbox, useTestApp } from "../helpers/app.helper";
import {
	type Method,
	monthPath,
	send,
	setupMonths
} from "../helpers/contacts.helper";
import {
	createContact,
	createSection,
	createTransaction,
	createTransactionItem
} from "../helpers/factories.helper";

const MONTH = 12;
const EMAIL = "prici@example.com";
const OVERDUE = new Date("2026-01-01T00:00:00.000Z");
const ONE_MINUTE_MS = 60_000;

useTestApp();

afterEach(() => {
	jest.restoreAllMocks();
});

async function setup() {
	const { userId, authorization, months } = await setupMonths(MONTH, 11);
	const contact = await createContact(userId, { email: EMAIL });
	const section = await createSection(months[0].id, {
		name: "Hogar",
		code: "hogar",
		shareValue: 50,
		defaultContactId: contact.id,
		notifyContact: true
	});

	return { userId, authorization, months, contact, section };
}

function notices() {
	return testApp().get(DataSource).getRepository(SectionNotice);
}

async function makeDue(): Promise<void> {
	await notices().updateAll({ sendAt: OVERDUE });
}

async function sendDue(): Promise<void> {
	await makeDue();
	await testApp().get(SectionNoticesMailerService).sendDue();
}

async function addRow(
	authorization: string,
	sectionId: string,
	body: object = {},
	query = ""
): Promise<string> {
	const response = await send(
		"post",
		monthPath(MONTH, `/transactions${query}`),
		authorization,
		{ sectionId, description: "Arriendo", amount: 950_000, ...body }
	);
	expect(response.status).toBe(201);

	return (response.body as { id: string }).id;
}

describe("notices of a shared section", () => {
	it("waits without changes before sending", async () => {
		const { authorization, section } = await setup();
		const startedAt = Date.now();

		await addRow(authorization, section.id);
		await testApp().get(SectionNoticesMailerService).sendDue();

		expect(testMailbox().mails).toHaveLength(0);
		const [notice] = await notices().find();
		expect(notice.sendAt.getTime()).toBeGreaterThanOrEqual(
			startedAt + ONE_MINUTE_MS
		);
	});

	it("restarts the wait with each change", async () => {
		const { authorization, section } = await setup();
		await addRow(authorization, section.id);
		await makeDue();

		await addRow(authorization, section.id);
		await testApp().get(SectionNoticesMailerService).sendDue();

		expect(testMailbox().mails).toHaveLength(0);
	});

	it("groups what was added, edited and deleted with the updated section", async () => {
		const { authorization, section } = await setup();
		const edited = await createTransaction(section.id, {
			description: "Agua",
			amount: 20_000
		});
		const deleted = await createTransaction(section.id, {
			description: "Gas",
			amount: 10_000
		});

		await addRow(authorization, section.id);
		await send(
			"patch",
			monthPath(MONTH, `/transactions/${edited.id}`),
			authorization,
			{ amount: 30_000 }
		);
		await send(
			"delete",
			monthPath(MONTH, `/transactions/${deleted.id}`),
			authorization
		);
		await sendDue();

		expect(testMailbox().mails).toHaveLength(1);
		const mail = testMailbox().assertSent({ to: EMAIL });
		expect(mail.subject).toMatch(/ actualizó Hogar de diciembre 2026$/);
		expect(mail.text).toContain("Se añadió Arriendo: $475.000");
		expect(mail.text).toContain("Se editó Agua: pasó de $10.000 a $15.000");
		expect(mail.text).toContain("Se borró Gas: $5.000");
		expect(mail.text).toContain("$950.000 en total");
		expect(mail.text).toContain("$490.000");
		expect(await notices().count()).toBe(0);
	});

	it("sends one email for each section", async () => {
		const { authorization, months, contact, section } = await setup();
		const other = await createSection(months[0].id, {
			name: "Viaje",
			shareValue: 50,
			defaultContactId: contact.id,
			notifyContact: true
		});

		await addRow(authorization, section.id);
		await addRow(authorization, other.id);
		await sendDue();

		expect(testMailbox().mails).toHaveLength(2);
	});

	it("tells about the items of a row", async () => {
		const { authorization, section } = await setup();
		const row = await createTransaction(section.id, {
			description: "Super",
			amount: 10_000
		});
		await createTransactionItem(row.id, {
			amount: 10_000,
			shareType: "percent",
			shareValue: 50
		});

		const response = await send(
			"post",
			monthPath(MONTH, `/transactions/${row.id}/items`),
			authorization,
			{
				description: "Pan",
				amount: 4_000,
				date: "2026-12-03",
				shareType: "percent",
				shareValue: 50
			}
		);
		await sendDue();

		expect(response.status).toBe(201);
		expect(testMailbox().assertSent({ to: EMAIL }).text).toContain(
			"Se editó Super: pasó de $5.000 a $7.000"
		);
	});

	it("says that a change also reached the following months", async () => {
		const { userId, authorization, months, contact, section } =
			await setup();
		const november = await createSection(months[1].id, {
			code: "hogar",
			shareValue: 50,
			defaultContactId: contact.id,
			notifyContact: true
		});

		const response = await send(
			"post",
			monthPath(11, "/transactions?scope=following"),
			authorization,
			{
				sectionId: november.id,
				description: "Arriendo",
				amount: 950_000,
				recurring: true
			}
		);
		await sendDue();

		expect(response.status).toBe(201);
		expect(userId).toBe(contact.ownerUserId);
		expect(section.code).toBe(november.code);
		expect(testMailbox().mails).toHaveLength(1);
		expect(testMailbox().mails[0].text).toContain("meses siguientes");
	});

	it("only tells about amounts of the contact", async () => {
		const { userId, authorization, section } = await setup();
		const ana = await createContact(userId, { name: "Ana" });
		const row = await createTransaction(section.id);

		await send(
			"patch",
			monthPath(MONTH, `/transactions/${row.id}`),
			authorization,
			{
				paid: true,
				notes: "Privada",
				sortOrder: 4,
				description: "Depto",
				date: "2026-12-05"
			}
		);
		expect(await notices().count()).toBe(0);

		await addRow(authorization, section.id, {
			description: "Regalo",
			splitContactId: ana.id
		});
		await sendDue();

		expect(testMailbox().mails).toHaveLength(0);
		expect(await notices().count()).toBe(0);
	});

	it("does not send anything when the changes cancel out", async () => {
		const { authorization, section } = await setup();

		const id = await addRow(authorization, section.id);
		await send(
			"delete",
			monthPath(MONTH, `/transactions/${id}`),
			authorization
		);
		await sendDue();

		expect(testMailbox().mails).toHaveLength(0);
		expect(await notices().count()).toBe(0);
	});

	it.each([
		["the notices were turned off", { notifyContact: false }],
		["the section changed of contact", { defaultContactId: null }]
	])("does not send a pending notice when %s", async (_case, body) => {
		const { authorization, section } = await setup();
		await addRow(authorization, section.id);

		const response = await send(
			"patch",
			monthPath(MONTH, `/sections/${section.id}`),
			authorization,
			body
		);
		await sendDue();

		expect(response.status).toBe(200);
		expect(testMailbox().mails).toHaveLength(0);
	});

	it("does not tell about a new order of the rows, nor delays what is pending", async () => {
		const { authorization, section } = await setup();
		const first = await createTransaction(section.id, { sortOrder: 0 });
		const second = await createTransaction(section.id, { sortOrder: 1 });
		const reorder = async (transactionIds: string[]) =>
			await send(
				"put",
				monthPath(MONTH, `/sections/${section.id}/transactions/order`),
				authorization,
				{ transactionIds }
			);

		expect((await reorder([second.id, first.id])).status).toBe(204);
		expect(await notices().count()).toBe(0);

		const added = await addRow(authorization, section.id);
		const [pending] = await notices().find();
		expect((await reorder([added, first.id, second.id])).status).toBe(204);
		expect(await notices().find()).toEqual([pending]);
	});

	it("does not tell about the rows that a new month copies", async () => {
		const { authorization, section } = await setup();
		await addRow(authorization, section.id, { recurring: true });
		await sendDue();
		testMailbox().clear();

		const created = await send("post", "/periods", authorization, {
			year: 2027,
			month: 1
		});
		const copied = await send(
			"get",
			"/periods/2027/1/transactions",
			authorization
		);
		const pending = await notices().count();
		await sendDue();

		expect(created.status).toBe(201);
		expect(copied.body).toMatchObject([{ description: "Arriendo" }]);
		expect(pending).toBe(0);
		expect(testMailbox().mails).toHaveLength(0);
	});

	it("does not register anything in a section without notices", async () => {
		const { authorization, months, contact } = await setup();
		const quiet = await createSection(months[0].id, {
			shareValue: 50,
			defaultContactId: contact.id
		});

		await addRow(authorization, quiet.id);

		expect(await notices().count()).toBe(0);
	});

	it("tries again later when the email could not be sent", async () => {
		const { authorization, section } = await setup();
		await addRow(authorization, section.id);
		testMailbox().failNext(new MailError("rejected", { permanent: true }));

		await sendDue();
		const [notice] = await notices().find();
		expect(notice.attempts).toBe(1);
		expect(notice.sendAt.getTime()).toBeGreaterThan(Date.now());

		await sendDue();
		expect(testMailbox().mails).toHaveLength(1);
		expect(await notices().count()).toBe(0);
	});

	it("leaves for the next email what changes while one is being sent", async () => {
		const { authorization, section } = await setup();
		await addRow(authorization, section.id);
		const mailService = testApp().get(MailService, { strict: false });
		const realSend = mailService.send.bind(mailService);
		jest.spyOn(mailService, "send").mockImplementationOnce(
			async (to, content) => {
				await addRow(authorization, section.id, {
					description: "Luz"
				});
				await realSend(to, content);
			}
		);

		await sendDue();
		await sendDue();

		expect(testMailbox().mails).toHaveLength(2);
		const [first, second] = testMailbox().mails;
		expect(first.text).toContain("Se añadió Arriendo");
		expect(first.text).not.toContain("Luz");
		expect(second.text).toContain("Se añadió Luz");
		expect(second.text).not.toContain("Se añadió Arriendo");
	});

	it("keeps every change of simultaneous requests in one notice", async () => {
		const { authorization, section } = await setup();

		await Promise.all(
			["Uno", "Dos", "Tres", "Cuatro"].map(
				async description =>
					await addRow(authorization, section.id, { description })
			)
		);
		await sendDue();

		expect(testMailbox().mails).toHaveLength(1);
		for (const description of ["Uno", "Dos", "Tres", "Cuatro"])
			expect(testMailbox().mails[0].text).toContain(
				`Se añadió ${description}`
			);
	});

	it("does not keep its contact from being deleted", async () => {
		const { authorization, contact, section } = await setup();
		await addRow(authorization, section.id);
		await send(
			"patch",
			monthPath(MONTH, `/sections/${section.id}`),
			authorization,
			{ defaultContactId: null }
		);
		await testApp()
			.get(DataSource)
			.getRepository(Contact)
			.softDelete({ id: contact.id });
		expect(await notices().count()).toBe(1);

		const response = await send(
			"delete",
			`/contacts/${contact.id}`,
			authorization
		);

		expect(response.status).toBe(204);
		expect(await notices().count()).toBe(0);
	});

	it("disappears with its section", async () => {
		const { authorization, section } = await setup();
		await addRow(authorization, section.id);

		const response = await send(
			"delete",
			monthPath(MONTH, `/sections/${section.id}?withTransactions=true`),
			authorization
		);

		expect(response.status).toBe(204);
		expect(await notices().count()).toBe(0);
	});
});

describe("notices of an income section owed by the contact", () => {
	async function setupDebt() {
		const { userId, authorization, months } = await setupMonths(MONTH);
		const contact = await createContact(userId, { email: EMAIL });
		const section = await createSection(months[0].id, {
			name: "Deudas",
			type: "income",
			defaultContactId: contact.id,
			notifyContact: true
		});
		const row = await createTransaction(section.id, {
			description: "Préstamo",
			amount: 50_000
		});
		const detailed = await createTransaction(section.id, {
			description: "Compras",
			amount: 8_000
		});
		const item = await createTransactionItem(detailed.id, {
			amount: 5_000
		});
		await createTransactionItem(detailed.id, { amount: 3_000 });
		const rowPath = `/transactions/${row.id}`;
		const itemsPath = `/transactions/${detailed.id}/items`;

		return {
			authorization,
			section,
			rowPath,
			itemsPath,
			itemPath: `${itemsPath}/${item.id}`
		};
	}

	const NEW_ITEM = { description: "Pan", amount: 5_000, date: "2026-12-03" };

	it.each<
		[
			string,
			(
				paths: Awaited<ReturnType<typeof setupDebt>>
			) => [Method, string, object?],
			string
		]
	>([
		[
			"adding a row",
			({ section }) => [
				"post",
				"/transactions",
				{ sectionId: section.id, description: "Cena", amount: 9_000 }
			],
			"Se añadió Cena: $9.000"
		],
		[
			"deleting a row",
			({ rowPath }) => ["delete", rowPath],
			"Se borró Préstamo: $50.000"
		],
		[
			"editing the amount of a row",
			({ rowPath }) => ["patch", rowPath, { amount: 60_000 }],
			"Se editó Préstamo: pasó de $50.000 a $60.000"
		],
		[
			"adding an item",
			({ itemsPath }) => ["post", itemsPath, NEW_ITEM],
			"Se editó Compras: pasó de $8.000 a $13.000"
		],
		[
			"editing the amount of an item",
			({ itemPath }) => ["patch", itemPath, { amount: 6_000 }],
			"Se editó Compras: pasó de $8.000 a $9.000"
		],
		[
			"deleting an item",
			({ itemPath }) => ["delete", itemPath],
			"Se editó Compras: pasó de $8.000 a $3.000"
		]
	])("emails the contact after %s", async (_case, requestOf, text) => {
		const debt = await setupDebt();
		const [method, path, body] = requestOf(debt);

		const response = await send(
			method,
			monthPath(MONTH, path),
			debt.authorization,
			body
		);
		await sendDue();

		expect(response.status).toBeLessThan(300);
		expect(testMailbox().mails).toHaveLength(1);
		expect(testMailbox().assertSent({ to: EMAIL }).text).toContain(text);
	});

	it("emails the contact when an item is replaced by another of the same amount", async () => {
		const { authorization, itemPath, itemsPath } = await setupDebt();

		await send("delete", monthPath(MONTH, itemPath), authorization);
		await send(
			"post",
			monthPath(MONTH, itemsPath),
			authorization,
			NEW_ITEM
		);
		await sendDue();

		expect(testMailbox().assertSent({ to: EMAIL }).text).toContain(
			"Se editó el detalle de Compras"
		);
	});
});

describe("turning on the notices of a section", () => {
	it("needs a contact with an email", async () => {
		const { userId, authorization, months } = await setup();
		const silent = await createContact(userId, { email: null });
		const section = await createSection(months[0].id, {
			defaultContactId: silent.id
		});
		const path = monthPath(MONTH, `/sections/${section.id}`);

		const rejected = await send("patch", path, authorization, {
			notifyContact: true
		});
		expect(rejected.status).toBe(422);
		expect(rejected.body).toMatchObject({
			code: "VALIDATION_FAILED",
			details: [{ field: "notifyContact" }]
		});

		const withoutContact = await send(
			"post",
			monthPath(MONTH, "/sections"),
			authorization,
			{ name: "Viaje", type: "expense", notifyContact: true }
		);
		expect(withoutContact.status).toBe(422);
	});

	it("turns them on when creating and when editing", async () => {
		const { authorization, contact } = await setup();

		const created = await send(
			"post",
			monthPath(MONTH, "/sections"),
			authorization,
			{
				name: "Viaje",
				type: "expense",
				defaultContactId: contact.id,
				notifyContact: true
			}
		);
		expect(created.status).toBe(201);
		expect(created.body).toMatchObject({ notifyContact: true });

		const { id } = created.body as { id: string };
		const edited = await send(
			"patch",
			monthPath(MONTH, `/sections/${id}`),
			authorization,
			{ notifyContact: false }
		);
		expect(edited.body).toMatchObject({ notifyContact: false });
	});

	it("turns them off when the contact changes, unless it asks for them", async () => {
		const { userId, authorization, section } = await setup();
		const ana = await createContact(userId, { email: "ana@example.com" });
		const beto = await createContact(userId, { email: "beto@example.com" });
		const path = monthPath(MONTH, `/sections/${section.id}`);

		const changed = await send("patch", path, authorization, {
			defaultContactId: ana.id
		});
		expect(changed.body).toMatchObject({ notifyContact: false });

		const asked = await send("patch", path, authorization, {
			defaultContactId: beto.id,
			notifyContact: true
		});
		expect(asked.body).toMatchObject({ notifyContact: true });
	});

	it("copies them to a new month", async () => {
		const { authorization } = await setup();

		await send("post", "/periods", authorization, {
			year: 2027,
			month: 1
		});
		const response = await send(
			"get",
			"/periods/2027/1/sections",
			authorization
		);

		expect(response.body).toMatchObject([{ notifyContact: true }]);
	});
});
