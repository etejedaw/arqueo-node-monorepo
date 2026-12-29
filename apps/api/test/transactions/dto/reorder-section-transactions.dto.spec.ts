import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { ReorderSectionTransactionsDto } from "../../../src/transactions/dto/reorder-section-transactions.dto";

const TRANSACTION_ID = "c4d5e6f7-a8b9-4c0d-8e1f-2a3b4c5d6e7f";

async function failingFields(body: Record<string, unknown>) {
	const errors = await validate(
		plainToInstance(ReorderSectionTransactionsDto, body)
	);

	return errors.map(error => error.property);
}

describe("ReorderSectionTransactionsDto", () => {
	it.each([[[]], [[TRANSACTION_ID]], [[TRANSACTION_ID, TRANSACTION_ID]]])(
		"accepts %p",
		async transactionIds => {
			expect(await failingFields({ transactionIds })).toEqual([]);
		}
	);

	it.each([
		undefined,
		null,
		TRANSACTION_ID,
		{},
		["abc"],
		[TRANSACTION_ID, null],
		[1]
	])("rejects %p", async transactionIds => {
		expect(await failingFields({ transactionIds })).toEqual([
			"transactionIds"
		]);
	});
});
