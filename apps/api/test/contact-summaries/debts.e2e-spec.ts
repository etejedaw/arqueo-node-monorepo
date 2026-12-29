import { currentMonth } from "../../src/contact-summaries/helpers/current-month.helper";
import type { SummaryMonth } from "../../src/contact-summaries/interfaces/summary-month.interface";
import { useTestApp } from "../helpers/app.helper";
import { createUserWithSession } from "../helpers/auth.helper";
import { send, UNKNOWN_ID } from "../helpers/contacts.helper";
import {
	createAdjustment,
	createContact,
	createInactiveContact,
	createPeriod,
	createSection,
	createSeries,
	createTransaction,
	createTransactionItem,
	usersRepository
} from "../helpers/factories.helper";
import { expectError } from "../helpers/http.helper";

const NOT_FOUND = "DEBT_NOT_FOUND";
const NOW = currentMonth(new Date());
const PREVIOUS = monthsFromNow(-1);
const NEXT = monthsFromNow(1);

useTestApp();

function monthsFromNow(distance: number): SummaryMonth {
	const index = NOW.year * 12 + NOW.month - 1 + distance;

	return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function debtPath(creditorId: string, { year, month }: SummaryMonth): string {
	return `/debts/${creditorId}/${year}/${month}`;
}

async function setup() {
	const { user: owner, authorization: ownerAuthorization } =
		await createUserWithSession({ name: "Esteban", isAdmin: true });
	const { user: debtor, authorization } = await createUserWithSession({
		name: "Camila"
	});
	const contact = await createContact(owner.id, {
		name: "La Cami secreta",
		alias: "Apodo secreto",
		linkedUserId: debtor.id
	});

	return { owner, ownerAuthorization, debtor, authorization, contact };
}

async function createDebt(
	ownerId: string,
	contactId: string,
	{ year, month }: SummaryMonth,
	amount = 10_000
) {
	const period = await createPeriod(ownerId, year, month);
	const section = await createSection(period.id, {
		name: "Sección secreta",
		type: "income"
	});
	await createTransaction(section.id, { amount, contactId });

	return { period, section };
}

describe("session on every debts endpoint", () => {
	it.each(["/debts", `/debts/${UNKNOWN_ID}`, debtPath(UNKNOWN_ID, PREVIOUS)])(
		"GET /api/v1%s answers 401 without a session",
		async path => {
			expectError(await send("get", path), 401, "UNAUTHORIZED");
		}
	);
});

describe("GET /api/v1/debts", () => {
	it("lists who linked the user by the name of their account", async () => {
		const { authorization, debtor, contact } = await setup();
		const { user: other } = await createUserWithSession({
			name: "Ana",
			isAdmin: true
		});
		const second = await createInactiveContact(other.id, {
			linkedUserId: debtor.id
		});

		const response = await send("get", "/debts", authorization);

		expect(response.status).toBe(200);
		expect(response.body).toEqual([
			{ id: second.id, name: "Ana" },
			{ id: contact.id, name: "Esteban" }
		]);
	});

	it("is empty without links, also when the email of a contact matches", async () => {
		const { owner } = await setup();
		const { user, authorization } = await createUserWithSession();
		await createContact(owner.id, { email: user.email });

		const response = await send("get", "/debts", authorization);

		expect(response.status).toBe(200);
		expect(response.body).toEqual([]);
	});
});

describe("GET /api/v1/debts/:creditorId", () => {
	it("lists the past and current months with something to show", async () => {
		const { owner, authorization, contact } = await setup();
		await createDebt(owner.id, contact.id, monthsFromNow(-3), 5_000);
		await createPeriod(
			owner.id,
			monthsFromNow(-2).year,
			monthsFromNow(-2).month
		);
		await createDebt(owner.id, contact.id, PREVIOUS, -7_000);
		await createDebt(owner.id, contact.id, NOW);
		await createDebt(owner.id, contact.id, NEXT);

		const response = await send(
			"get",
			`/debts/${contact.id}`,
			authorization
		);

		expect(response.status).toBe(200);
		expect(response.body).toEqual({
			id: contact.id,
			name: "Esteban",
			months: [
				{ ...monthsFromNow(-3), total: 5_000 },
				{ ...PREVIOUS, total: -7_000 },
				{ ...NOW, total: 10_000 }
			]
		});
	});

	it("answers no months when there is nothing yet", async () => {
		const { authorization, contact } = await setup();

		const response = await send(
			"get",
			`/debts/${contact.id}`,
			authorization
		);

		expect(response.status).toBe(200);
		expect(response.body).toMatchObject({ months: [] });
	});
});

describe("GET /api/v1/debts/:creditorId/:year/:month", () => {
	it("answers the same groups as the owner sees, without anything else of theirs", async () => {
		const { owner, ownerAuthorization, authorization, contact } =
			await setup();
		const { year, month } = PREVIOUS;
		const other = await createContact(owner.id, { name: "Otra persona" });
		const period = await createPeriod(owner.id, year, month);
		const home = await createSection(period.id, {
			name: "Hogar secreto",
			sortOrder: 1,
			shareValue: 50,
			defaultContactId: contact.id
		});
		const income = await createSection(period.id, {
			name: "Otros secretos",
			type: "income",
			sortOrder: 2
		});
		await createTransaction(home.id, {
			amount: 950_000,
			notes: "Nota secreta"
		});
		const series = await createSeries(owner.id, {
			kind: "installment",
			installmentTotal: 8
		});
		await createTransaction(income.id, {
			description: "Ripley",
			amount: 210_000,
			contactId: contact.id,
			seriesId: series.id,
			installmentNumber: 3
		});
		const purchase = await createTransaction(income.id, {
			description: "Farmacia",
			date: "2026-01-05",
			amount: 70_000,
			contactId: contact.id,
			sortOrder: 1
		});
		await createTransactionItem(purchase.id, {
			description: "Remedios",
			date: "2026-01-03",
			amount: 70_000,
			shareType: "percent",
			shareValue: 50
		});
		await createTransaction(income.id, {
			description: "De otra persona",
			contactId: other.id
		});
		await createAdjustment(period.id, contact.id, { amount: -20_000 });
		await createAdjustment(period.id, other.id, {
			description: "Ajuste ajeno"
		});

		const response = await send(
			"get",
			debtPath(contact.id, PREVIOUS),
			authorization
		);

		expect(response.status).toBe(200);
		expect(response.body).toEqual({
			creditor: { id: contact.id, name: "Esteban" },
			year,
			month,
			shared: {
				lines: [
					{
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
						sectionType: "income",
						description: "Ripley",
						date: null,
						amount: 210_000,
						installment: { number: 3, total: 8 },
						items: []
					},
					{
						sectionType: "income",
						description: "Farmacia",
						date: "2026-01-05",
						amount: 35_000,
						installment: null,
						items: [
							{
								description: "Remedios",
								date: "2026-01-03",
								amount: 35_000
							}
						]
					}
				],
				subtotal: 245_000
			},
			adjustments: {
				lines: [{ description: "Remanente Crédito", amount: -20_000 }],
				subtotal: -20_000
			},
			total: 700_000
		});
		const ownerView = await send(
			"get",
			`/periods/${year}/${month}/contacts/${contact.id}/summary`,
			ownerAuthorization
		);
		expect((ownerView.body as { total: number }).total).toBe(700_000);
		const sent = JSON.stringify(response.body);
		for (const secret of ["secret", "Otra persona", home.id, income.id])
			expect(sent).not.toContain(secret);
	});

	it("follows the changes of the owner live", async () => {
		const { owner, authorization, contact } = await setup();
		const { section } = await createDebt(owner.id, contact.id, NOW);
		await createTransaction(section.id, {
			amount: 1_000,
			contactId: contact.id
		});

		const response = await send(
			"get",
			debtPath(contact.id, NOW),
			authorization
		);

		expect((response.body as { total: number }).total).toBe(11_000);
	});

	it("answers the same 404 for everything that cannot be seen", async () => {
		const { owner, debtor, authorization, contact } = await setup();
		const { user: stranger } = await createUserWithSession({
			isAdmin: true
		});
		const foreign = await createContact(stranger.id, {
			linkedUserId: owner.id
		});
		const unlinked = await createContact(owner.id, {
			email: debtor.email
		});
		await createDebt(stranger.id, foreign.id, PREVIOUS);
		await createDebt(owner.id, unlinked.id, PREVIOUS);
		await createDebt(owner.id, contact.id, NEXT);

		const responses = await Promise.all(
			[
				`/debts/${UNKNOWN_ID}`,
				`/debts/${foreign.id}`,
				`/debts/${unlinked.id}`,
				debtPath(UNKNOWN_ID, PREVIOUS),
				debtPath(foreign.id, PREVIOUS),
				debtPath(unlinked.id, PREVIOUS),
				debtPath(contact.id, PREVIOUS),
				debtPath(contact.id, NEXT),
				debtPath(contact.id, monthsFromNow(-5)),
				debtPath(contact.id, { year: 2026, month: 13 }),
				debtPath(contact.id, { year: 1, month: 1 })
			].map(path => send("get", path, authorization))
		);

		for (const response of responses) {
			expectError(response, 404, NOT_FOUND);
			expect(response.body).toEqual(responses[0].body);
		}
	});
});

describe("who can still see a debt", () => {
	async function statuses(creditorId: string, authorization: string) {
		const responses = await Promise.all(
			[`/debts/${creditorId}`, debtPath(creditorId, PREVIOUS)].map(path =>
				send("get", path, authorization)
			)
		);

		return responses.map(({ status }) => status);
	}

	it("is cut at once by unlinking the contact", async () => {
		const { owner, ownerAuthorization, authorization, contact } =
			await setup();
		await createDebt(owner.id, contact.id, PREVIOUS);
		expect(await statuses(contact.id, authorization)).toEqual([200, 200]);

		await send(
			"delete",
			`/contact-links/${contact.id}`,
			ownerAuthorization
		);

		expect(await statuses(contact.id, authorization)).toEqual([404, 404]);
		expect((await send("get", "/debts", authorization)).body).toEqual([]);
	});

	it("is kept while the contact is deactivated", async () => {
		const { owner, ownerAuthorization, authorization, contact } =
			await setup();
		await createDebt(owner.id, contact.id, PREVIOUS);

		await send(
			"patch",
			`/contacts/${contact.id}/deactivate`,
			ownerAuthorization
		);

		expect(await statuses(contact.id, authorization)).toEqual([200, 200]);
	});

	it.each([
		["deactivated", { deletedAt: new Date() }],
		["no longer an admin", { isAdmin: false }]
	])(
		"is hidden while the owner is %s, and comes back",
		async (_reason, change) => {
			const { owner, authorization, contact } = await setup();
			await createDebt(owner.id, contact.id, PREVIOUS);

			await usersRepository().update(owner.id, change);
			expect(await statuses(contact.id, authorization)).toEqual([
				404, 404
			]);
			expect((await send("get", "/debts", authorization)).body).toEqual(
				[]
			);

			await usersRepository().update(owner.id, {
				deletedAt: null,
				isAdmin: true
			});
			expect(await statuses(contact.id, authorization)).toEqual([
				200, 200
			]);
		}
	);

	it("never opens the rest of the finances of the owner", async () => {
		const { owner, authorization, contact } = await setup();
		await createDebt(owner.id, contact.id, PREVIOUS);
		const { year, month } = PREVIOUS;

		for (const path of [
			`/periods/${year}/${month}`,
			`/periods/${year}/${month}/contacts/${contact.id}/summary`,
			`/contacts/${contact.id}`
		])
			expectError(await send("get", path, authorization), 404);
	});

	it("does not need the debtor to have finances of their own", async () => {
		const { owner, contact } = await setup();
		await createDebt(owner.id, contact.id, PREVIOUS);
		const { user, authorization } = await createUserWithSession();
		const second = await createContact(owner.id, {
			linkedUserId: user.id
		});

		expect(
			(await send("get", `/debts/${second.id}`, authorization)).body
		).toEqual({ id: second.id, name: "Esteban", months: [] });
	});
});
