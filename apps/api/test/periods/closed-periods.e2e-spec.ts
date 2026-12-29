import type { Response } from "supertest";

import type { Adjustment } from "../../src/adjustments/entities/adjustment.entity";
import type { Contact } from "../../src/contacts/entities/contact.entity";
import type { Period } from "../../src/periods/entities/period.entity";
import type { Section } from "../../src/sections/entities/section.entity";
import type { Transaction } from "../../src/transactions/entities/transaction.entity";
import type { TransactionItem } from "../../src/transactions/entities/transaction-item.entity";
import { api, useTestApp } from "../helpers/app.helper";
import { createUserWithSession } from "../helpers/auth.helper";
import {
	adjustmentsOf,
	createAdjustment,
	createContact,
	createPeriod,
	createSection,
	createSeries,
	createTransaction,
	createTransactionItem,
	itemsOf,
	periodsOf,
	sectionsOf,
	seriesById,
	transactionById
} from "../helpers/factories.helper";
import { expectError } from "../helpers/http.helper";
import { expectSeriesInvariants, seriesMonths } from "../helpers/series.helper";

const YEAR = 2026;
const MONTH = 9;
const MONTH_PATH = `/api/v1/periods/${YEAR}/${MONTH}`;
const FUTURE_MONTHS = [10, 11];

type Method = "get" | "put" | "post" | "patch" | "delete";

interface Ledger {
	userId: string;
	authorization: string;
	contact: Contact;
	period: Period;
	section: Section;
	transaction: Transaction;
	detailed: Transaction;
	item: TransactionItem;
	adjustment: Adjustment;
}

interface SeriesLedger {
	authorization: string;
	seriesId: string;
	rows: Transaction[];
	sections: Section[];
}

interface PropagatedBody {
	propagation: unknown;
}

useTestApp();

describe.each(["close", "reopen"])(
	"PATCH /api/v1/periods/:year/:month/%s",
	action => {
		it("rejects a request without a session", async () => {
			expectError(
				await api().patch(`${MONTH_PATH}/${action}`),
				401,
				"UNAUTHORIZED"
			);
		});

		it("answers 404 for a month that does not exist or belongs to someone else", async () => {
			const { user } = await createUserWithSession();
			const period = await createPeriod(user.id, YEAR, MONTH);
			const { authorization } = await createUserWithSession();

			expectError(
				await send(authorization, "patch", `${MONTH_PATH}/${action}`),
				404,
				"PERIOD_NOT_FOUND"
			);
			const [stored] = await periodsOf(user.id);
			expect(stored.updatedAt).toEqual(period.updatedAt);
		});

		it("rejects a month out of range", async () => {
			const { authorization } = await createUserWithSession();

			expectError(
				await send(
					authorization,
					"patch",
					`/api/v1/periods/${YEAR}/13/${action}`
				),
				400,
				"INVALID_PERIOD"
			);
		});
	}
);

describe("closing and reopening a month", () => {
	it("answers the month with its closing date, keeps the first one and lists it", async () => {
		const { authorization, period } = await givenLedger();

		const first = await close(authorization);
		const second = await close(authorization);

		expect(first.status).toBe(200);
		expect(first.body).toEqual({
			id: period.id,
			year: YEAR,
			month: MONTH,
			closedAt: expect.any(String) as string
		});
		expect(second.body).toEqual(first.body);
		const list = await send(authorization, "get", "/api/v1/periods");
		expect(list.body).toEqual([first.body]);
	});

	it("reopens it, also when it was already open, and accepts changes again", async () => {
		const { authorization, transaction } = await givenLedger();
		await close(authorization);

		const reopened = await reopen(authorization);
		const again = await reopen(authorization);

		expect(reopened.status).toBe(200);
		expect(reopened.body).toMatchObject({ closedAt: null });
		expect(again.body).toEqual(reopened.body);
		const edited = await send(
			authorization,
			"patch",
			`${MONTH_PATH}/transactions/${transaction.id}`,
			{ paid: true }
		);
		expect(edited.status).toBe(200);
	});

	it("still answers everything that only reads", async () => {
		const { authorization, contact } = await givenLedger();
		await close(authorization);

		for (const path of [
			"",
			"/summary",
			"/sections",
			"/transactions",
			"/contact-summaries"
		]) {
			const response = await send(
				authorization,
				"get",
				`${MONTH_PATH}${path}`
			);
			expect(response.status).toBe(200);
		}
		const summary = await send(
			authorization,
			"get",
			`${MONTH_PATH}/contacts/${contact.id}/summary`
		);
		expect(summary.body).toMatchObject({
			closedAt: expect.any(String) as string
		});
	});

	it("copies a closed month into a new open one", async () => {
		const { authorization, userId } = await givenLedger();
		await close(authorization);

		const created = await send(authorization, "post", "/api/v1/periods", {
			year: YEAR,
			month: 10
		});

		expect(created.status).toBe(201);
		expect(created.body).toMatchObject({ closedAt: null });
		const [, october] = await periodsOf(userId);
		await expect(sectionsOf(october.id)).resolves.toHaveLength(1);
	});
});

describe("writing in a closed month", () => {
	const writes: [
		string,
		Method,
		(ledger: Ledger) => string,
		object | undefined
	][] = [
		["deleting it", "delete", () => "", undefined],
		[
			"adding a section",
			"post",
			() => "/sections",
			{ name: "Servicios", type: "expense" }
		],
		[
			"editing a section",
			"patch",
			({ section }) => `/sections/${section.id}`,
			{ name: "Otra" }
		],
		[
			"deleting a section",
			"delete",
			({ section }) => `/sections/${section.id}?withTransactions=true`,
			undefined
		],
		[
			"paying a section",
			"patch",
			({ section }) => `/sections/${section.id}/transactions`,
			{ paid: true }
		],
		[
			"editing a row",
			"patch",
			({ transaction }) => `/transactions/${transaction.id}`,
			{ amount: 1 }
		],
		[
			"paying a row",
			"patch",
			({ transaction }) => `/transactions/${transaction.id}`,
			{ paid: true }
		],
		[
			"starting a series",
			"patch",
			({ transaction }) =>
				`/transactions/${transaction.id}?scope=following`,
			{ recurring: true }
		],
		[
			"deleting a row",
			"delete",
			({ transaction }) => `/transactions/${transaction.id}`,
			undefined
		],
		[
			"deleting a row with the following ones",
			"delete",
			({ transaction }) =>
				`/transactions/${transaction.id}?scope=following`,
			undefined
		],
		[
			"adding an item",
			"post",
			({ detailed }) => `/transactions/${detailed.id}/items`,
			{ description: "Pan", amount: 1_000, date: "2026-09-04" }
		],
		[
			"editing an item",
			"patch",
			({ detailed, item }) =>
				`/transactions/${detailed.id}/items/${item.id}`,
			{ amount: 1 }
		],
		[
			"deleting an item",
			"delete",
			({ detailed, item }) =>
				`/transactions/${detailed.id}/items/${item.id}`,
			undefined
		],
		[
			"editing an adjustment",
			"patch",
			({ adjustment }) => `/adjustments/${adjustment.id}`,
			{ amount: 1 }
		],
		[
			"deleting an adjustment",
			"delete",
			({ adjustment }) => `/adjustments/${adjustment.id}`,
			undefined
		]
	];

	it.each(writes)(
		"rejects %s and changes nothing",
		async (_case, method, path, body) => {
			const ledger = await givenLedger();
			await close(ledger.authorization);
			const before = await stateOf(ledger);

			const response = await send(
				ledger.authorization,
				method,
				`${MONTH_PATH}${path(ledger)}`,
				body
			);

			expectError(response, 409, "PERIOD_CLOSED");
			await expect(stateOf(ledger)).resolves.toEqual(before);
		}
	);

	it.each([
		[
			"a row",
			"/transactions",
			({ section }: Ledger) => ({
				sectionId: section.id,
				description: "Luz",
				amount: 20_000
			})
		],
		[
			"a row of a series",
			"/transactions?scope=following",
			({ section }: Ledger) => ({
				sectionId: section.id,
				description: "Luz",
				amount: 20_000,
				recurring: true
			})
		],
		[
			"an adjustment",
			"/adjustments",
			({ contact }: Ledger) => ({
				contactId: contact.id,
				description: "Saldo",
				amount: 5_000
			})
		]
	])("rejects adding %s", async (_case, path, body) => {
		const ledger = await givenLedger();
		await close(ledger.authorization);
		const before = await stateOf(ledger);

		const response = await send(
			ledger.authorization,
			"post",
			`${MONTH_PATH}${path}`,
			body(ledger)
		);

		expectError(response, 409, "PERIOD_CLOSED");
		await expect(stateOf(ledger)).resolves.toEqual(before);
	});

	it("rejects reordering its sections", async () => {
		const { authorization, section } = await givenLedger();
		await close(authorization);

		expectError(
			await send(authorization, "put", `${MONTH_PATH}/sections/order`, {
				sectionIds: [section.id]
			}),
			409,
			"PERIOD_CLOSED"
		);
	});

	it("rejects reordering the rows of a section", async () => {
		const { authorization, section, transaction } = await givenLedger();
		await close(authorization);

		expectError(
			await send(
				authorization,
				"put",
				`${MONTH_PATH}/sections/${section.id}/transactions/order`,
				{ transactionIds: [transaction.id] }
			),
			409,
			"PERIOD_CLOSED"
		);
	});

	it("never changes a row after the month was closed at the same time", async () => {
		const { authorization, transaction } = await givenLedger();

		const [closed, edited] = await Promise.all([
			close(authorization),
			send(
				authorization,
				"patch",
				`${MONTH_PATH}/transactions/${transaction.id}`,
				{ amount: 1 }
			)
		]);

		expect(closed.status).toBe(200);
		expect([200, 409]).toContain(edited.status);
		const stored = await transactionById(transaction.id);
		expect(stored?.amount).toBe(
			edited.status === 200 ? 1 : transaction.amount
		);
	});
});

describe("a series that reaches a closed month", () => {
	it("edits the open months and tells which one was closed", async () => {
		const { authorization, rows } = await givenSeriesWithClosedOctober();

		const response = await send(
			authorization,
			"patch",
			`${MONTH_PATH}/transactions/${rows[0].id}?scope=following`,
			{ amount: 500 }
		);

		expect(response.status).toBe(200);
		expectClosedOctober(response, [{ year: YEAR, month: 11 }]);
		await expect(amountsOf(rows)).resolves.toEqual([500, 973_750, 500]);
	});

	it("deletes only the rows of the open months", async () => {
		const { authorization, rows, seriesId } =
			await givenSeriesWithClosedOctober();

		const response = await send(
			authorization,
			"delete",
			`${MONTH_PATH}/transactions/${rows[0].id}?scope=following`
		);

		expect(response.status).toBe(200);
		expectClosedOctober(response, [{ year: YEAR, month: 11 }]);
		await expect(seriesMonths(seriesId)).resolves.toEqual(["2026-10"]);
		expect((await seriesById(seriesId))?.endedAt).not.toBeNull();
	});

	it("tells about the closed month when the series is cut, whatever the scope", async () => {
		const { authorization, rows, seriesId } =
			await givenSeriesWithClosedOctober();

		const response = await send(
			authorization,
			"patch",
			`${MONTH_PATH}/transactions/${rows[0].id}`,
			{ recurring: false }
		);

		expectClosedOctober(response, [{ year: YEAR, month: 11 }]);
		await expect(seriesMonths(seriesId)).resolves.toEqual([
			"2026-09",
			"2026-10"
		]);
	});

	it("creates the row only in the open months", async () => {
		const { authorization, sections } =
			await givenSeriesWithClosedOctober();

		const response = await send(
			authorization,
			"post",
			`${MONTH_PATH}/transactions?scope=following`,
			{
				sectionId: sections[0].id,
				description: "Luz",
				amount: 20_000,
				recurring: true
			}
		);

		expect(response.status).toBe(201);
		expectClosedOctober(response, [{ year: YEAR, month: 11 }]);
		await expectSeriesInvariants();
	});
});

async function send(
	authorization: string,
	method: Method,
	path: string,
	body?: object
): Promise<Response> {
	return await api()
		[method](path)
		.set("Authorization", authorization)
		.send(body);
}

async function close(authorization: string, month = MONTH): Promise<Response> {
	return await send(
		authorization,
		"patch",
		`/api/v1/periods/${YEAR}/${month}/close`
	);
}

async function reopen(authorization: string): Promise<Response> {
	return await send(authorization, "patch", `${MONTH_PATH}/reopen`);
}

async function givenLedger(): Promise<Ledger> {
	const { user, authorization } = await createUserWithSession();
	const contact = await createContact(user.id);
	const period = await createPeriod(user.id, YEAR, MONTH);
	const section = await createSection(period.id);
	const transaction = await createTransaction(section.id);
	const detailed = await createTransaction(section.id, { amount: 45_990 });
	const item = await createTransactionItem(detailed.id);
	const adjustment = await createAdjustment(period.id, contact.id);

	return {
		userId: user.id,
		authorization,
		contact,
		period,
		section,
		transaction,
		detailed,
		item,
		adjustment
	};
}

async function stateOf({ userId, period, transaction, detailed }: Ledger) {
	return {
		periods: await periodsOf(userId),
		sections: await sectionsOf(period.id),
		transaction: await transactionById(transaction.id),
		detailed: await transactionById(detailed.id),
		items: await itemsOf(detailed.id),
		adjustments: await adjustmentsOf(period.id)
	};
}

async function givenSeriesWithClosedOctober(): Promise<SeriesLedger> {
	const { user, authorization } = await createUserWithSession();
	const series = await createSeries(user.id);
	const rows: Transaction[] = [];
	const sections: Section[] = [];
	for (const month of [MONTH, ...FUTURE_MONTHS]) {
		const period = await createPeriod(user.id, YEAR, month);
		const section = await createSection(period.id, { code: "hogar" });
		sections.push(section);
		rows.push(await createTransaction(section.id, { seriesId: series.id }));
	}
	await close(authorization, 10);

	return { authorization, seriesId: series.id, rows, sections };
}

async function amountsOf(rows: Transaction[]): Promise<unknown[]> {
	const stored = await Promise.all(rows.map(({ id }) => transactionById(id)));

	return stored.map(row => row?.amount);
}

function expectClosedOctober(response: Response, applied: object[]): void {
	expect((response.body as PropagatedBody).propagation).toEqual({
		applied,
		skipped: [],
		closed: [{ year: YEAR, month: 10 }]
	});
}
