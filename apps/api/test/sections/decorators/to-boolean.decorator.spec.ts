import { plainToInstance } from "class-transformer";

import { ToBoolean } from "../../../src/sections/decorators/to-boolean.decorator";

class Fixture {
	@ToBoolean() value: unknown;
}

function transform(plain: object): unknown {
	return plainToInstance(Fixture, plain).value;
}

describe("ToBoolean", () => {
	it.each([
		["true", true],
		["false", false]
	])("turns the text %p into %p", (input, expected) => {
		expect(transform({ value: input })).toBe(expected);
	});

	it.each(["", "TRUE", "1", "yes", 1, null])(
		"passes %p through for the validation to judge",
		input => {
			expect(transform({ value: input })).toBe(input);
		}
	);

	it("leaves the property undefined when the key is absent", () => {
		expect(transform({})).toBeUndefined();
	});
});
