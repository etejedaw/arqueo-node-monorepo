import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { PaySectionTransactionsDto } from "../../../src/transactions/dto/pay-section-transactions.dto";

async function failingFields(body: Record<string, unknown>) {
	const errors = await validate(
		plainToInstance(PaySectionTransactionsDto, body)
	);

	return errors.map(error => error.property);
}

describe("PaySectionTransactionsDto", () => {
	it("accepts paid true", async () => {
		expect(await failingFields({ paid: true })).toEqual([]);
	});

	it("rejects a body without paid", async () => {
		expect(await failingFields({})).toEqual(["paid"]);
	});

	it.each([false, null, "true", "", 1, 0, [true], {}])(
		"rejects paid %p",
		async paid => {
			expect(await failingFields({ paid })).toEqual(["paid"]);
		}
	);
});
