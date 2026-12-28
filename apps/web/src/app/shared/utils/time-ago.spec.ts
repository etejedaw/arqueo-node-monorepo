import { timeAgo } from "./time-ago";

const NOW = new Date("2026-12-28T12:00:00.000Z").getTime();

describe("timeAgo", () => {
	it.each([
		["2026-12-28T12:00:05.000Z", "hace un momento"],
		["2026-12-28T11:59:30.000Z", "hace un momento"],
		["2026-12-28T11:59:00.000Z", "hace 1 minuto"],
		["2026-12-28T11:01:00.000Z", "hace 59 minutos"],
		["2026-12-28T11:00:00.000Z", "hace 1 hora"],
		["2026-12-27T12:00:01.000Z", "hace 23 horas"],
		["2026-12-25T12:00:00.000Z", "hace 3 días"]
	])("says %s is %s", (moment, expected) => {
		expect(timeAgo(moment, NOW)).toBe(expected);
	});
});
