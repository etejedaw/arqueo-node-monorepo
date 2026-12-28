import {
	formatAdjustment,
	formatDate,
	formatMoney,
	formatMonth
} from "../../../src/contact-summaries/utils/format-for-email";

describe("format for email", () => {
	it.each([
		[2_935_000, "$2.935.000"],
		[1_000, "$1.000"],
		[0, "$0"],
		[-12_999_370, "−$12.999.370"]
	])("writes %i as Chilean pesos", (value, text) => {
		expect(formatMoney(value)).toBe(text);
	});

	it.each([
		[90_000, "+$90.000"],
		[-5_000, "−$5.000"],
		[0, "$0"]
	])("signs an adjustment of %i", (value, text) => {
		expect(formatAdjustment(value)).toBe(text);
	});

	it("does not move a day or a month with the time zone of the server", () => {
		expect(formatDate("2026-12-01")).toBe("1 dic");
		expect(formatMonth({ year: 2026, month: 1 })).toBe("enero 2026");
	});
});
