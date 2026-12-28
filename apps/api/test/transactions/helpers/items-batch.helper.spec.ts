import {
	amountFromItems,
	assertValidBatch,
	isOutOfRange,
	newItemsOf
} from "../../../src/transactions/helpers/items-batch.helper";
import {
	InvalidItemShareError,
	ItemsTotalMismatchError,
	TransactionAmountOutOfRangeError,
	TransactionShareOutOfRangeError
} from "../../../src/transactions/transactions.errors";

const TRANSACTION_ID = "5d0c8f3e-7a21-4b6e-9f43-2c1d0e9b8a76";
const CREATED_AT = new Date("2026-09-01T12:00:00.000Z");
const MAX = Number.MAX_SAFE_INTEGER;
const COFFEE = { description: "Café", amount: 20_000, date: "2026-09-12" };
const REFUND = { description: "Abono", amount: -5_000, date: "2026-09-13" };

describe("assertValidBatch", () => {
	it.each([undefined, 15_000])(
		"accepts items that add up to an expected total of %p",
		expectedTotal => {
			expect(() => {
				assertValidBatch({ items: [COFFEE, REFUND], expectedTotal });
			}).not.toThrow();
		}
	);

	it("tells both totals when they do not match", () => {
		expect(() => {
			assertValidBatch({ items: [COFFEE, REFUND], expectedTotal: 1 });
		}).toThrow(new ItemsTotalMismatchError(15_000n, 1));
	});

	it("rejects an expected total without items", () => {
		expect(() => {
			assertValidBatch({ items: [], expectedTotal: 1 });
		}).toThrow(ItemsTotalMismatchError);
	});

	it("compares sums that a number cannot represent", () => {
		const max = { ...COFFEE, amount: MAX };

		expect(() => {
			assertValidBatch({ items: [max, max], expectedTotal: MAX });
		}).toThrow("18014398509481982");
	});

	it("tells the position of the item with an invalid share", () => {
		expect(() => {
			assertValidBatch({
				items: [COFFEE, { ...COFFEE, shareType: "percent" }]
			});
		}).toThrow(new InvalidItemShareError("percent", null, 1));
	});
});

describe("newItemsOf", () => {
	it("dates each item after the previous one to keep the order given", () => {
		expect(
			newItemsOf(TRANSACTION_ID, [COFFEE, REFUND], CREATED_AT)
		).toEqual([
			{
				...COFFEE,
				shareType: null,
				shareValue: null,
				transactionId: TRANSACTION_ID,
				createdAt: CREATED_AT
			},
			{
				...REFUND,
				shareType: null,
				shareValue: null,
				transactionId: TRANSACTION_ID,
				createdAt: new Date("2026-09-01T12:00:00.001Z")
			}
		]);
	});
});

describe("amountFromItems", () => {
	const whole = { shareType: null, shareValue: null };

	it("adds the items up with their sign", () => {
		expect(
			amountFromItems(TRANSACTION_ID, [
				{ amount: 20_000, ...whole },
				{ amount: -5_000, ...whole }
			])
		).toBe(15_000);
	});

	it("rejects a sum out of range", () => {
		expect(() =>
			amountFromItems(TRANSACTION_ID, [
				{ amount: MAX, ...whole },
				{ amount: 1, ...whole }
			])
		).toThrow(TransactionAmountOutOfRangeError);
	});

	it("rejects shares that add up out of range", () => {
		expect(() =>
			amountFromItems(TRANSACTION_ID, [
				{ amount: MAX, ...whole },
				{ amount: -MAX, shareType: "fixed", shareValue: 0 },
				{ amount: 1, ...whole }
			])
		).toThrow(TransactionShareOutOfRangeError);
	});
});

describe("isOutOfRange", () => {
	it.each([
		[BigInt(MAX), false],
		[-BigInt(MAX), false],
		[BigInt(MAX) + 1n, true],
		[-BigInt(MAX) - 1n, true]
	])("tells whether %p cannot be stored: %p", (total, expected) => {
		expect(isOutOfRange(total)).toBe(expected);
	});
});
