import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { ReorderSectionsDto } from "../../../src/sections/dto/reorder-sections.dto";

const SECTION_ID = "c4d5e6f7-a8b9-4c0d-8e1f-2a3b4c5d6e7f";

async function failingFields(body: Record<string, unknown>) {
	const errors = await validate(plainToInstance(ReorderSectionsDto, body));

	return errors.map(error => error.property);
}

describe("ReorderSectionsDto", () => {
	it.each([[[]], [[SECTION_ID]], [[SECTION_ID, SECTION_ID]]])(
		"accepts %p",
		async sectionIds => {
			expect(await failingFields({ sectionIds })).toEqual([]);
		}
	);

	it.each([
		undefined,
		null,
		SECTION_ID,
		{},
		["abc"],
		[SECTION_ID, null],
		[1]
	])("rejects %p", async sectionIds => {
		expect(await failingFields({ sectionIds })).toEqual(["sectionIds"]);
	});
});
