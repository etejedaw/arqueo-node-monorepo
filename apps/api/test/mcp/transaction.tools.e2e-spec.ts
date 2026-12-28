import type { CallToolResult } from "@modelcontextprotocol/server";
import type { DeepPartial } from "typeorm";

import { PeriodsService } from "../../src/periods/periods.service";
import type { Transaction } from "../../src/transactions/entities/transaction.entity";
import { TransactionsService } from "../../src/transactions/transactions.service";
import { testApp, useTestApp } from "../helpers/app.helper";
import {
	createContact,
	createPeriod,
	createSection,
	createSeries,
	createSplit,
	createTransaction,
	createTransactionItem,
	createUser,
	itemsOf,
	seriesById,
	transactionById
} from "../helpers/factories.helper";
import {
	callTool,
	connectUser,
	expectToolError,
	toolBody,
	useMcpClient
} from "../helpers/mcp.helper";
import { seriesMonths, storedSeriesRows } from "../helpers/series.helper";

const YEAR = 2026;
const MONTH = 9;
const NEXT_MONTH = 10;
const LAST_MONTH = 11;
const PERIOD = { year: YEAR, month: MONTH };
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const PAID_AT = new Date("2026-08-20T15:30:00.000Z");
const STATEMENT = Array.from({ length: 44 }, (_, position) => ({
	description: `Compra ${position + 1}`,
	amount: 1_000 + position,
	date: "2026-09-12"
}));
const STATEMENT_TOTAL = 44_946;
const COFFEE = { description: "Café", amount: 20_000, date: "2026-09-12" };

useTestApp();
useMcpClient();

describe("tools/list", () => {
	it("marks which transaction tools can destroy data", async () => {
		const { assistant } = await connectUser();

		const { tools } = await assistant.listTools();

		const destructiveByName = Object.fromEntries(
			tools
				.filter(({ annotations }) => !annotations?.readOnlyHint)
				.map(({ name, annotations }) => [
					name,
					annotations?.destructiveHint
				])
		);
		expect(destructiveByName).toMatchObject({
			create_transaction: false,
			update_transaction: true,
			delete_transaction: true,
			add_item: false,
			add_items: false,
			update_item: true,
			delete_item: true,
			pay_section: false
		});
	});
});

describe("create_transaction", () => {
	it("saves the transaction without adding what was not asked for", async () => {
		const { section } = await setupMonth();

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: {
				sectionId: section.id,
				description: " Farmacia ",
				amount: -12_990
			}
		});

		const { id } = transactionIn(result);
		expect(await transactionById(id)).toMatchObject({
			sectionId: section.id,
			description: "Farmacia",
			amount: -12_990,
			shareType: null,
			shareValue: null,
			paid: false,
			date: null,
			notes: null,
			seriesId: null,
			contactId: null
		});
		expect(toolBody(result)).toMatchObject({
			itemCount: 0,
			itemIds: [],
			splitContactId: null,
			propagation: null
		});
	});

	it("saves the share and who gets the rest", async () => {
		const { user, section } = await setupMonth();
		const contact = await createContact(user.id);

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: {
				sectionId: section.id,
				description: "Regalo",
				amount: 30_000,
				shareType: "fixed",
				shareValue: 10_000,
				splitContactId: contact.id,
				paid: true,
				date: "2026-09-05",
				notes: "Con boleta"
			}
		});

		expect(result.isError).toBeFalsy();
		expect(toolBody(result)).toMatchObject({
			shareType: "fixed",
			shareValue: 10_000,
			myShare: 10_000,
			splitContactId: contact.id,
			paid: true,
			date: "2026-09-05",
			notes: "Con boleta"
		});
	});

	it("takes whether it repeats from its section when it is omitted", async () => {
		const { period } = await setupMonth();
		const fixed = await createSection(period.id, {
			recurringByDefault: true
		});

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: {
				sectionId: fixed.id,
				description: "Internet",
				amount: 20_000
			}
		});

		expect(toolBody(result)).toMatchObject({
			series: { kind: "recurring" }
		});
	});

	it("creates it only in the given month when scope is omitted", async () => {
		const { section } = await setupFollowingMonths();

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: {
				sectionId: section.id,
				description: "Internet",
				amount: 20_000,
				recurring: true
			}
		});

		expect(toolBody(result)).toMatchObject({ propagation: null });
		expect(await seriesMonths(seriesIdIn(result))).toEqual(["2026-09"]);
	});

	it("tells which following months it skipped", async () => {
		const { section } = await setupFollowingMonths();

		const result = await callTool("create_transaction", {
			...PERIOD,
			scope: "following",
			transaction: {
				sectionId: section.id,
				description: "Internet",
				amount: 20_000,
				recurring: true
			}
		});

		expect(toolBody(result)).toMatchObject({
			propagation: {
				applied: [{ year: YEAR, month: NEXT_MONTH }],
				skipped: [{ year: YEAR, month: LAST_MONTH }],
				closed: []
			}
		});
		expect(await seriesMonths(seriesIdIn(result))).toEqual([
			"2026-09",
			"2026-10"
		]);
	});

	it("saves an installment with its debtor", async () => {
		const { user, period, section } = await setupMonth();
		const income = await createSection(period.id, { type: "income" });
		const contact = await createContact(user.id);
		const debtor = {
			contactId: contact.id,
			amount: 210_000,
			sectionId: income.id
		};

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: {
				sectionId: section.id,
				description: "CMR",
				amount: 510_000,
				installment: { number: 3, total: 12 },
				debtor
			}
		});

		expect(result.isError).toBeFalsy();
		expect(toolBody(result)).toMatchObject({
			installment: { number: 3, total: 12 },
			debtor
		});
	});

	it.each([
		["description", { description: "---" }],
		["date", { date: "2026-02-30" }],
		[
			"recurring",
			{ recurring: true, installment: { number: 1, total: 2 } }
		],
		["description", { description: "ab\u0000cd" }]
	])(
		"tells which nested field breaks the rules of the endpoint: %s",
		async (field, invalid) => {
			const { period, section } = await setupMonth();

			const result = await callTool("create_transaction", {
				...PERIOD,
				transaction: {
					sectionId: section.id,
					description: "Farmacia",
					amount: 1_000,
					...invalid
				}
			});

			expectInvalidField(result, `transaction.${field}`);
			expect(await transactionsIn(period)).toEqual([]);
		}
	);

	it.each([
		["an unknown field", { myShare: 500 }],
		["a decimal amount", { amount: 10.5 }]
	])("rejects %s", async (_case, invalid) => {
		const { period, section } = await setupMonth();

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: {
				sectionId: section.id,
				description: "Farmacia",
				amount: 1_000,
				...invalid
			}
		});

		expect(result.isError).toBe(true);
		expect(resultText(result)).not.toContain("INTERNAL_ERROR");
		expect(await transactionsIn(period)).toEqual([]);
	});

	it("explains that a share needs its type and its value", async () => {
		const { period, section } = await setupMonth();

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: {
				sectionId: section.id,
				description: "Farmacia",
				amount: 1_000,
				shareType: "percent"
			}
		});

		expectToolError(result, "INVALID_SHARE");
		expect(await transactionsIn(period)).toEqual([]);
	});

	it("does not find a month that does not exist", async () => {
		const { section } = await setupMonth();

		const result = await callTool("create_transaction", {
			year: YEAR,
			month: NEXT_MONTH,
			transaction: {
				sectionId: section.id,
				description: "Farmacia",
				amount: 1_000
			}
		});

		expectToolError(result, "PERIOD_NOT_FOUND");
	});

	it("does not find a section that does not exist or belongs to someone else", async () => {
		await setupMonth();
		const other = await setupOtherUser();

		for (const sectionId of [UNKNOWN_ID, other.section.id])
			expectToolError(
				await callTool("create_transaction", {
					...PERIOD,
					transaction: {
						sectionId,
						description: "Farmacia",
						amount: 1_000
					}
				}),
				"SECTION_NOT_FOUND"
			);

		expect(await transactionsIn(other.period)).toEqual([
			other.transaction.id
		]);
	});
});

describe("create_transaction with items", () => {
	const DEBT = { description: "CMR Adicional", amount: 0 };

	it("saves a whole statement in one call and answers without repeating it", async () => {
		const { period, section } = await setupMonth();

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: { ...DEBT, sectionId: section.id },
			items: STATEMENT,
			expectedTotal: STATEMENT_TOTAL
		});

		const { id } = transactionIn(result);
		const items = await itemsInMonth(id);
		expect(items).toMatchObject(STATEMENT);
		expect(toolBody(result)).toMatchObject({
			description: "CMR Adicional",
			amount: STATEMENT_TOTAL,
			myShare: STATEMENT_TOTAL,
			itemCount: 44,
			itemIds: items.map(item => item.id)
		});
		expect(toolBody(result)).not.toHaveProperty("items");
		expect(await transactionById(id)).toMatchObject({
			amount: STATEMENT_TOTAL
		});
		expect(await transactionsIn(period)).toEqual([id]);
	});

	it("answers the ids in the order given even if the dates are not", async () => {
		const { section } = await setupMonth();
		const later = { ...COFFEE, description: "Cena", date: "2026-09-20" };

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: { ...DEBT, sectionId: section.id },
			items: [later, COFFEE]
		});

		const [coffee, dinner] = await itemsInMonth(transactionIn(result).id);
		expect(toolBody(result)).toMatchObject({
			itemIds: [dinner.id, coffee.id]
		});
	});

	it.each([
		["recurring", { recurring: true }, 0],
		["installment", { installment: { number: 1, total: 3 } }, 20_000]
	])(
		"copies the amount of the series to the next month: %s",
		async (_kind, series, nextAmount) => {
			const { section } = await setupFollowingMonths();

			const result = await callTool("create_transaction", {
				...PERIOD,
				scope: "following",
				transaction: { ...DEBT, sectionId: section.id, ...series },
				items: [COFFEE]
			});

			expect(await amountsOf(seriesIdIn(result))).toEqual([
				20_000,
				nextAmount
			]);
		}
	);

	it.each([
		[
			"an amount of its own",
			{ amount: 20_000 },
			{ items: [COFFEE] },
			"VALIDATION_FAILED"
		],
		[
			"a total that does not match",
			{},
			{ items: [COFFEE], expectedTotal: 19_999 },
			"ITEMS_TOTAL_MISMATCH"
		],
		[
			"an invalid share",
			{},
			{ items: [COFFEE, { ...COFFEE, shareValue: 50 }] },
			"INVALID_SHARE"
		],
		[
			"a sum out of range",
			{},
			{
				items: [{ ...COFFEE, amount: Number.MAX_SAFE_INTEGER }, COFFEE]
			},
			"TRANSACTION_AMOUNT_OUT_OF_RANGE"
		]
	])("saves nothing with %s", async (_case, transaction, batch, code) => {
		const { period, section } = await setupMonth();

		const result = await callTool("create_transaction", {
			...PERIOD,
			transaction: { ...DEBT, sectionId: section.id, ...transaction },
			...batch
		});

		expectToolError(result, code);
		expect(await transactionsIn(period)).toEqual([]);
	});
});

describe("update_transaction", () => {
	it("changes only the given fields", async () => {
		const { section } = await setupMonth();
		const transaction = await createTransaction(section.id, {
			notes: "Con boleta",
			date: "2026-09-05",
			shareType: "percent",
			shareValue: 40
		});

		const result = await callTool("update_transaction", {
			...PERIOD,
			transactionId: transaction.id,
			changes: { amount: 980_000, paid: true }
		});

		expect(toolBody(result)).toMatchObject({
			id: transaction.id,
			amount: 980_000,
			paid: true,
			description: transaction.description,
			notes: "Con boleta",
			date: "2026-09-05",
			shareType: "percent",
			shareValue: 40,
			propagation: null
		});
		expect(await transactionById(transaction.id)).toMatchObject({
			amount: 980_000,
			paid: true,
			notes: "Con boleta"
		});
	});

	it("clears the fields sent as null", async () => {
		const { user, section } = await setupMonth();
		const contact = await createContact(user.id);
		const transaction = await createTransaction(section.id, {
			notes: "Con boleta",
			date: "2026-09-05",
			shareType: "percent",
			shareValue: 40,
			contactId: contact.id
		});
		await createSplit(transaction.id, contact.id);
		const cleared = {
			notes: null,
			date: null,
			shareType: null,
			shareValue: null,
			contactId: null,
			splitContactId: null
		};

		const result = await callTool("update_transaction", {
			...PERIOD,
			transactionId: transaction.id,
			changes: cleared
		});

		expect(result.isError).toBeFalsy();
		expect(toolBody(result)).toMatchObject({
			...cleared,
			amount: transaction.amount
		});
	});

	it("changes only the given month when scope is omitted", async () => {
		const { rows, series } = await setupSeriesRows();

		const result = await callTool("update_transaction", {
			...PERIOD,
			transactionId: rows[0].id,
			changes: { amount: 25_000 }
		});

		expect(toolBody(result)).toMatchObject({ propagation: null });
		expect(await amountsOf(series.id)).toEqual([25_000, 20_000]);
	});

	it("tells in which following months it applied the change", async () => {
		const { rows, series } = await setupSeriesRows();

		const result = await callTool("update_transaction", {
			...PERIOD,
			scope: "following",
			transactionId: rows[0].id,
			changes: { amount: 25_000 }
		});

		expect(toolBody(result)).toMatchObject({
			propagation: {
				applied: [{ year: YEAR, month: NEXT_MONTH }],
				skipped: [],
				closed: []
			}
		});
		expect(await amountsOf(series.id)).toEqual([25_000, 25_000]);
	});

	it("stops repeating it and deletes the following months", async () => {
		const { rows, series } = await setupSeriesRows();

		const result = await callTool("update_transaction", {
			...PERIOD,
			transactionId: rows[0].id,
			changes: { recurring: false }
		});

		expect(result.isError).toBeFalsy();
		expect(await seriesMonths(series.id)).toEqual(["2026-09"]);
		expect((await seriesById(series.id))?.endedAt).toBeInstanceOf(Date);
	});

	it("tells which nested field breaks the rules of the endpoint", async () => {
		const { section } = await setupMonth();
		const transaction = await createTransaction(section.id);

		const result = await callTool("update_transaction", {
			...PERIOD,
			transactionId: transaction.id,
			changes: { description: "   " }
		});

		expectInvalidField(result, "changes.description");
		expect(await transactionById(transaction.id)).toMatchObject({
			description: transaction.description
		});
	});

	it("does not change the amount of a transaction with items", async () => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);

		const result = await callTool("update_transaction", {
			...PERIOD,
			transactionId: transaction.id,
			changes: { amount: 1_000 }
		});

		expectToolError(result, "TRANSACTION_AMOUNT_FROM_ITEMS");
		expect(await transactionById(transaction.id)).toMatchObject({
			amount: 45_990
		});
	});

	it("does not find a transaction that does not exist or belongs to someone else", async () => {
		await setupMonth();
		const other = await setupOtherUser();

		for (const transactionId of [UNKNOWN_ID, other.transaction.id])
			expectToolError(
				await callTool("update_transaction", {
					...PERIOD,
					transactionId,
					changes: { amount: 1_000 }
				}),
				"TRANSACTION_NOT_FOUND"
			);

		expect(await transactionById(other.transaction.id)).toMatchObject({
			amount: other.transaction.amount
		});
	});
});

describe("delete_transaction", () => {
	it("deletes the transaction with its items", async () => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);

		const result = await callTool("delete_transaction", {
			...PERIOD,
			transactionId: transaction.id
		});

		expect(toolBody(result)).toEqual({ done: true, propagation: null });
		expect(await transactionById(transaction.id)).toBeNull();
		expect(await itemsOf(transaction.id)).toEqual([]);
	});

	it("keeps the following months when scope is omitted", async () => {
		const { rows, series } = await setupSeriesRows();

		const result = await callTool("delete_transaction", {
			...PERIOD,
			transactionId: rows[0].id
		});

		expect(toolBody(result)).toEqual({ done: true, propagation: null });

		expect(await seriesMonths(series.id)).toEqual(["2026-10"]);
		expect((await seriesById(series.id))?.endedAt).toBeNull();
	});

	it("deletes the following months with scope following", async () => {
		const { rows, series } = await setupSeriesRows();

		const result = await callTool("delete_transaction", {
			...PERIOD,
			scope: "following",
			transactionId: rows[0].id
		});

		expect(toolBody(result)).toEqual({
			done: true,
			propagation: {
				applied: [{ year: 2026, month: 10 }],
				skipped: [],
				closed: []
			}
		});
		expect(await seriesMonths(series.id)).toEqual([]);
	});

	it("rejects writing in a closed month and says why", async () => {
		const { rows, series } = await setupSeriesRows();
		await testApp()
			.get(PeriodsService)
			.close(series.userId, PERIOD.year, PERIOD.month);

		const result = await callTool("delete_transaction", {
			...PERIOD,
			transactionId: rows[0].id
		});

		expectToolError(result, "PERIOD_CLOSED");
		expect(await seriesMonths(series.id)).toHaveLength(2);
	});

	it("rejects a scope that does not exist and deletes nothing", async () => {
		const { rows, series } = await setupSeriesRows();

		const result = await callTool("delete_transaction", {
			...PERIOD,
			scope: "all",
			transactionId: rows[0].id
		});

		expect(result.isError).toBe(true);
		expect(await seriesMonths(series.id)).toEqual(["2026-09", "2026-10"]);
	});

	it("does not find a transaction that does not exist or belongs to someone else", async () => {
		await setupMonth();
		const other = await setupOtherUser();

		for (const transactionId of [UNKNOWN_ID, other.transaction.id])
			expectToolError(
				await callTool("delete_transaction", {
					...PERIOD,
					transactionId
				}),
				"TRANSACTION_NOT_FOUND"
			);

		expect(await transactionById(other.transaction.id)).not.toBeNull();
	});
});

describe("add_item", () => {
	it("adds a coffee to the debt that already has items", async () => {
		const { period, section } = await setupMonth();
		const { transaction, item } = await createDebtWithItems(section.id);
		const month = toolBody(await callTool("get_month", PERIOD)) as {
			transactions: { id: string; description: string }[];
		};
		const debt = month.transactions.find(
			({ description }) => description === "Deuda Prici"
		);

		const result = await callTool("add_item", {
			...PERIOD,
			transactionId: debt?.id,
			item: COFFEE
		});

		expect(toolBody(result)).toMatchObject({
			transactionId: transaction.id,
			amount: 65_990,
			myShare: 65_990,
			itemCount: 2
		});
		expect(toolBody(result)).not.toHaveProperty("items");
		const items = await itemsOf(transaction.id);
		expect(items).toMatchObject([{ id: item.id, amount: 45_990 }, COFFEE]);
		expect(toolBody(result)).toMatchObject({ itemIds: [items[1].id] });
		expect(await transactionsIn(period)).toEqual([transaction.id]);
	});

	it("explains that a transaction with its own amount cannot have items", async () => {
		const { section } = await setupMonth();
		const transaction = await createTransaction(section.id, {
			description: "Deuda Prici",
			amount: 90_000
		});

		const result = await callTool("add_item", {
			...PERIOD,
			transactionId: transaction.id,
			item: COFFEE
		});

		expectToolError(result, "TRANSACTION_HAS_OWN_AMOUNT");
		expect(await itemsOf(transaction.id)).toEqual([]);
		expect(await transactionById(transaction.id)).toMatchObject({
			amount: 90_000
		});
	});

	it("saves the share of the first item of an empty transaction", async () => {
		const { section } = await setupMonth();
		const transaction = await createTransaction(section.id, { amount: 0 });

		const result = await callTool("add_item", {
			...PERIOD,
			transactionId: transaction.id,
			item: { ...COFFEE, shareType: "percent", shareValue: 50 }
		});

		expect(toolBody(result)).toMatchObject({
			amount: 20_000,
			myShare: 10_000
		});
		expect(await itemsOf(transaction.id)).toMatchObject([
			{ shareType: "percent", shareValue: 50 }
		]);
	});

	it("tells which nested field breaks the rules of the endpoint", async () => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);

		const result = await callTool("add_item", {
			...PERIOD,
			transactionId: transaction.id,
			item: { ...COFFEE, date: "12/09/2026" }
		});

		expectInvalidField(result, "item.date");
		expect(await itemsOf(transaction.id)).toHaveLength(1);
	});

	it("does not find a transaction that does not exist or belongs to someone else", async () => {
		await setupMonth();
		const other = await setupOtherUser();

		for (const transactionId of [UNKNOWN_ID, other.transaction.id])
			expectToolError(
				await callTool("add_item", {
					...PERIOD,
					transactionId,
					item: COFFEE
				}),
				"TRANSACTION_NOT_FOUND"
			);

		expect(await itemsOf(other.transaction.id)).toHaveLength(1);
	});
});

describe("add_items", () => {
	it("adds every item in the order given to a debt that already has items", async () => {
		const { section } = await setupMonth();
		const { transaction, item } = await createDebtWithItems(section.id);

		const result = await callTool("add_items", {
			...PERIOD,
			transactionId: transaction.id,
			items: STATEMENT,
			expectedTotal: STATEMENT_TOTAL
		});

		const [first, ...added] = await itemsInMonth(transaction.id);
		expect(first.id).toBe(item.id);
		expect(added).toMatchObject(STATEMENT);
		expect(toolBody(result)).toEqual({
			transactionId: transaction.id,
			amount: 45_990 + STATEMENT_TOTAL,
			myShare: 45_990 + STATEMENT_TOTAL,
			itemCount: 45,
			itemIds: added.map(({ id }) => id)
		});
	});

	it("tells the position of the invalid item and saves none", async () => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);
		const add = async (invalid: Record<string, unknown>) =>
			await callTool("add_items", {
				...PERIOD,
				transactionId: transaction.id,
				items: [COFFEE, { ...COFFEE, ...invalid }]
			});

		expectInvalidField(await add({ date: "12/09/2026" }), "items.1.date");
		const invalidShare = await add({
			shareType: "percent",
			shareValue: 101
		});
		expectToolError(invalidShare, "INVALID_SHARE");
		expect(toolBody(invalidShare)).toMatchObject({
			details: [{ field: "items.1.shareValue" }]
		});
		expect(await itemsOf(transaction.id)).toHaveLength(1);
	});

	it("saves nothing when the total does not match and tells both", async () => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);

		const result = await callTool("add_items", {
			...PERIOD,
			transactionId: transaction.id,
			items: [COFFEE, COFFEE],
			expectedTotal: 45_000
		});

		expectToolError(result, "ITEMS_TOTAL_MISMATCH");
		expect(toolBody(result)).toMatchObject({
			message: "The items add up to 40000, not to 45000"
		});
		expect(await itemsOf(transaction.id)).toHaveLength(1);
	});

	it("rolls every item back when the sum is out of range", async () => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);

		const result = await callTool("add_items", {
			...PERIOD,
			transactionId: transaction.id,
			items: [COFFEE, { ...COFFEE, amount: Number.MAX_SAFE_INTEGER }]
		});

		expectToolError(result, "TRANSACTION_AMOUNT_OUT_OF_RANGE");
		expect(await itemsOf(transaction.id)).toHaveLength(1);
		expect(await transactionById(transaction.id)).toMatchObject({
			amount: 45_990
		});
	});

	it.each([0, 201])("rejects a list of %p items", async length => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);

		const result = await callTool("add_items", {
			...PERIOD,
			transactionId: transaction.id,
			items: Array.from({ length }, () => COFFEE)
		});

		expectInvalidField(result, "items");
		expect(await itemsOf(transaction.id)).toHaveLength(1);
	});

	it("does not add items to a transaction with its own amount", async () => {
		const { section } = await setupMonth();
		const transaction = await createTransaction(section.id, {
			amount: 90_000
		});

		const result = await callTool("add_items", {
			...PERIOD,
			transactionId: transaction.id,
			items: [COFFEE]
		});

		expectToolError(result, "TRANSACTION_HAS_OWN_AMOUNT");
		expect(await itemsOf(transaction.id)).toEqual([]);
	});

	it("does not find a transaction that does not exist or belongs to someone else", async () => {
		await setupMonth();
		const other = await setupOtherUser();

		for (const transactionId of [UNKNOWN_ID, other.transaction.id])
			expectToolError(
				await callTool("add_items", {
					...PERIOD,
					transactionId,
					items: [COFFEE]
				}),
				"TRANSACTION_NOT_FOUND"
			);

		expect(await itemsOf(other.transaction.id)).toHaveLength(1);
	});
});

describe("update_item", () => {
	it("changes only the given fields and recalculates the amount", async () => {
		const { section } = await setupMonth();
		const { transaction, item } = await createDebtWithItems(section.id, {
			shareType: "percent",
			shareValue: 50
		});

		const result = await callTool("update_item", {
			...PERIOD,
			transactionId: transaction.id,
			itemId: item.id,
			changes: { amount: 40_000 }
		});

		expect(toolBody(result)).toMatchObject({
			amount: 40_000,
			myShare: 20_000
		});
		expect(await itemsOf(transaction.id)).toMatchObject([
			{
				amount: 40_000,
				description: item.description,
				date: item.date,
				shareType: "percent",
				shareValue: 50
			}
		]);
	});

	it("clears the share sent as null", async () => {
		const { section } = await setupMonth();
		const { transaction, item } = await createDebtWithItems(section.id, {
			shareType: "percent",
			shareValue: 50
		});

		const result = await callTool("update_item", {
			...PERIOD,
			transactionId: transaction.id,
			itemId: item.id,
			changes: { shareType: null, shareValue: null }
		});

		expect(toolBody(result)).toMatchObject({ myShare: 45_990 });
		expect(await itemsOf(transaction.id)).toMatchObject([
			{ shareType: null, shareValue: null }
		]);
	});

	it("tells which nested field breaks the rules of the endpoint", async () => {
		const { section } = await setupMonth();
		const { transaction, item } = await createDebtWithItems(section.id);

		const result = await callTool("update_item", {
			...PERIOD,
			transactionId: transaction.id,
			itemId: item.id,
			changes: { shareType: "fixed", shareValue: -1 }
		});

		expectInvalidField(result, "changes.shareValue");
	});

	it("rejects a percent over 100", async () => {
		const { section } = await setupMonth();
		const { transaction, item } = await createDebtWithItems(section.id);

		const result = await callTool("update_item", {
			...PERIOD,
			transactionId: transaction.id,
			itemId: item.id,
			changes: { shareType: "percent", shareValue: 101 }
		});

		expectToolError(result, "INVALID_SHARE");
		expect(await itemsOf(transaction.id)).toMatchObject([
			{ shareType: null, shareValue: null }
		]);
	});

	it("does not find an item that does not exist or belongs to someone else", async () => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);
		const other = await setupOtherUser();
		const change = async (transactionId: string, itemId: string) =>
			await callTool("update_item", {
				...PERIOD,
				transactionId,
				itemId,
				changes: { amount: 1 }
			});

		expectToolError(
			await change(transaction.id, UNKNOWN_ID),
			"TRANSACTION_ITEM_NOT_FOUND"
		);
		expectToolError(
			await change(transaction.id, other.item.id),
			"TRANSACTION_ITEM_NOT_FOUND"
		);
		expectToolError(
			await change(other.transaction.id, other.item.id),
			"TRANSACTION_NOT_FOUND"
		);
		expect(await itemsOf(other.transaction.id)).toMatchObject([
			{ amount: other.item.amount }
		]);
	});
});

describe("delete_item", () => {
	it("deletes the item and leaves the transaction in zero without items", async () => {
		const { section } = await setupMonth();
		const { transaction, item } = await createDebtWithItems(section.id);

		const result = await callTool("delete_item", {
			...PERIOD,
			transactionId: transaction.id,
			itemId: item.id
		});

		expectDone(result);
		expect(await itemsOf(transaction.id)).toEqual([]);
		expect(await transactionById(transaction.id)).toMatchObject({
			amount: 0
		});
	});

	it("rejects an id that is not valid", async () => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);

		const result = await callTool("delete_item", {
			...PERIOD,
			transactionId: transaction.id,
			itemId: "Supermercado"
		});

		expect(result.isError).toBe(true);
		expect(await itemsOf(transaction.id)).toHaveLength(1);
	});

	it("does not find an item that does not exist or belongs to someone else", async () => {
		const { section } = await setupMonth();
		const { transaction } = await createDebtWithItems(section.id);
		const other = await setupOtherUser();
		const remove = async (transactionId: string, itemId: string) =>
			await callTool("delete_item", { ...PERIOD, transactionId, itemId });

		expectToolError(
			await remove(transaction.id, UNKNOWN_ID),
			"TRANSACTION_ITEM_NOT_FOUND"
		);
		expectToolError(
			await remove(other.transaction.id, other.item.id),
			"TRANSACTION_NOT_FOUND"
		);
		expect(await itemsOf(other.transaction.id)).toHaveLength(1);
	});
});

describe("pay_section", () => {
	it("pays what is unpaid and keeps the date of what was already paid", async () => {
		const { section } = await setupMonth();
		const unpaid = await createTransaction(section.id);
		const paid = await createTransaction(section.id, {
			paid: true,
			paidAt: PAID_AT
		});

		const result = await callTool("pay_section", {
			...PERIOD,
			sectionId: section.id
		});

		expectDone(result);
		const saved = await transactionById(unpaid.id);
		expect(saved?.paid).toBe(true);
		expect(saved?.paidAt).toBeInstanceOf(Date);
		expect(await transactionById(paid.id)).toMatchObject({
			paid: true,
			paidAt: PAID_AT
		});
	});

	it("explains that an income is not paid", async () => {
		const { period } = await setupMonth();
		const income = await createSection(period.id, { type: "income" });
		const transaction = await createTransaction(income.id);

		const result = await callTool("pay_section", {
			...PERIOD,
			sectionId: income.id
		});

		expectInvalidField(result, "paid");
		expect(await transactionById(transaction.id)).toMatchObject({
			paid: false
		});
	});

	it("rejects a field it does not know", async () => {
		const { section } = await setupMonth();
		const transaction = await createTransaction(section.id);

		const result = await callTool("pay_section", {
			...PERIOD,
			sectionId: section.id,
			paid: false
		});

		expect(result.isError).toBe(true);
		expect(await transactionById(transaction.id)).toMatchObject({
			paid: false
		});
	});

	it("does not find a section that does not exist or belongs to someone else", async () => {
		await setupMonth();
		const other = await setupOtherUser();

		for (const sectionId of [UNKNOWN_ID, other.section.id])
			expectToolError(
				await callTool("pay_section", { ...PERIOD, sectionId }),
				"SECTION_NOT_FOUND"
			);

		expect(await transactionById(other.transaction.id)).toMatchObject({
			paid: false
		});
	});
});

async function setupMonth() {
	const { user } = await connectUser();
	const period = await createPeriod(user.id, YEAR, MONTH);
	const section = await createSection(period.id, { code: "hogar" });

	return { user, period, section };
}

async function setupFollowingMonths() {
	const context = await setupMonth();
	const next = await createPeriod(context.user.id, YEAR, NEXT_MONTH);
	const nextSection = await createSection(next.id, { code: "hogar" });
	await createPeriod(context.user.id, YEAR, LAST_MONTH);

	return { ...context, nextSection };
}

async function setupSeriesRows() {
	const { user, section, nextSection } = await setupFollowingMonths();
	const series = await createSeries(user.id);
	const row: DeepPartial<Transaction> = {
		seriesId: series.id,
		description: "Internet",
		amount: 20_000
	};
	const rows = [
		await createTransaction(section.id, row),
		await createTransaction(nextSection.id, row)
	];

	return { series, rows };
}

async function setupOtherUser() {
	const user = await createUser();
	const period = await createPeriod(user.id, YEAR, MONTH);
	const section = await createSection(period.id);

	return { period, section, ...(await createDebtWithItems(section.id)) };
}

async function createDebtWithItems(
	sectionId: string,
	share: Parameters<typeof createTransactionItem>[1] = {}
) {
	const transaction = await createTransaction(sectionId, {
		description: "Deuda Prici",
		amount: 45_990
	});
	const item = await createTransactionItem(transaction.id, share);

	return { transaction, item };
}

async function transactionsIn({ id }: { id: string }): Promise<string[]> {
	const transactions = await testApp()
		.get(TransactionsService)
		.findAllByPeriod(id);

	return transactions.map(transaction => transaction.id);
}

async function itemsInMonth(transactionId: string) {
	const { transactions } = toolBody(await callTool("get_month", PERIOD)) as {
		transactions: { id: string; items: { id: string }[] }[];
	};

	return transactions.find(({ id }) => id === transactionId)?.items ?? [];
}

async function amountsOf(seriesId: string): Promise<number[]> {
	return (await storedSeriesRows(seriesId)).map(({ amount }) => amount);
}

function transactionIn(result: CallToolResult) {
	expect(result.isError).toBeFalsy();

	return toolBody(result) as { id: string; series: { id: string } | null };
}

function seriesIdIn(result: CallToolResult): string {
	const { series } = transactionIn(result);
	if (!series) throw new Error("Expected a transaction in a series");

	return series.id;
}

function resultText(result: CallToolResult): string {
	return JSON.stringify(result.content);
}

function expectDone(result: CallToolResult): void {
	expect(result.isError).toBeFalsy();
	expect(toolBody(result)).toEqual({ done: true });
}

function expectInvalidField(result: CallToolResult, field: string): void {
	expectToolError(result, "VALIDATION_FAILED");
	expect(toolBody(result)).toMatchObject({ details: [{ field }] });
}
