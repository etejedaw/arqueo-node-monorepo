import { Logger, UnprocessableEntityException } from "@nestjs/common";

import { McpErrorsFilter } from "../../../src/mcp/filters/mcp-errors.filter";
import { PeriodNotFoundError } from "../../../src/periods/periods.errors";

describe("McpErrorsFilter", () => {
	const filter = new McpErrorsFilter();

	function bodyOf(exception: unknown): unknown {
		const { isError, content } = filter.catch(exception);
		expect(isError).toBe(true);
		const [block] = content;
		if (block.type !== "text") throw new Error("Expected a text block");

		return JSON.parse(block.text) as unknown;
	}

	it("gives the assistant the code and message of a domain error", () => {
		const error = new PeriodNotFoundError(2026, 12);

		expect(bodyOf(error)).toEqual({
			code: error.code,
			message: error.message
		});
	});

	it("keeps the details of a validation error", () => {
		const body = {
			code: "VALIDATION_FAILED",
			message: "Some fields are not valid",
			details: [{ field: "year", messages: ["Must be a number"] }]
		};

		expect(bodyOf(new UnprocessableEntityException(body))).toEqual(body);
	});

	it("logs an unexpected error without telling its message", () => {
		const log = jest.spyOn(Logger.prototype, "error").mockReturnValue();

		expect(bodyOf(new Error("password=hunter2"))).toEqual({
			code: "INTERNAL_ERROR",
			message: "An unexpected error occurred. Please try again later"
		});
		expect(log).toHaveBeenCalledTimes(1);
		log.mockRestore();
	});
});
