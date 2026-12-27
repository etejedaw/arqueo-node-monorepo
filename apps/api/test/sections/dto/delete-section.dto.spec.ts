import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { DeleteSectionDto } from "../../../src/sections/dto/delete-section.dto";

async function failingFields(query: Record<string, unknown>) {
	const errors = await validate(plainToInstance(DeleteSectionDto, query));

	return errors.map(error => error.property);
}

describe("DeleteSectionDto", () => {
	it.each([
		[{}, undefined],
		[{ withTransactions: "true" }, true],
		[{ withTransactions: "false" }, false]
	])("reads %p as %p", async (query, expected) => {
		expect(await failingFields(query)).toEqual([]);
		expect(plainToInstance(DeleteSectionDto, query).withTransactions).toBe(
			expected
		);
	});

	it.each(["", "TRUE", "1", "yes", ["true", "true"]])(
		"rejects %p",
		async withTransactions => {
			expect(await failingFields({ withTransactions })).toEqual([
				"withTransactions"
			]);
		}
	);
});
