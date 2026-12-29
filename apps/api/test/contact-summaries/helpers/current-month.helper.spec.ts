import {
	currentMonth,
	isAfterMonth
} from "../../../src/contact-summaries/helpers/current-month.helper";

describe("current month helper", () => {
	it.each([
		["2027-01-01T02:59:59.000Z", { year: 2026, month: 12 }],
		["2027-01-01T03:00:00.000Z", { year: 2027, month: 1 }],
		["2026-07-01T03:59:59.000Z", { year: 2026, month: 6 }],
		["2026-07-01T04:00:00.000Z", { year: 2026, month: 7 }]
	])("reads %s in the time of Santiago", (moment, expected) => {
		expect(currentMonth(new Date(moment))).toEqual(expected);
	});

	it.each([
		[{ year: 2026, month: 11 }, false],
		[{ year: 2026, month: 12 }, false],
		[{ year: 2025, month: 12 }, false],
		[{ year: 2027, month: 1 }, true]
	])("tells if %p is after December 2026: %p", (month, expected) => {
		expect(isAfterMonth(month, { year: 2026, month: 12 })).toBe(expected);
	});
});
