import { UrlSegment } from "@angular/router";

import { creditorPath, creditorUrl, debtUrl } from "./debts-route";

const ID = "7f1c2f0e-3b5a-4c1d-9e2f-0a1b2c3d4e5f";

function match(url: string) {
	const segments = url
		.split("/")
		.filter(Boolean)
		.map(path => new UrlSegment(path, {}));
	const params = creditorPath(segments)?.posParams;
	return (
		params &&
		Object.fromEntries(
			Object.entries(params).map(([name, { path }]) => [name, path])
		)
	);
}

describe("debts route", () => {
	it("matches a person, with or without a month", () => {
		expect(match(creditorUrl(ID))).toEqual({ creditorId: ID });
		expect(match(debtUrl(ID, { year: 2026, month: 12 }))).toEqual({
			creditorId: ID,
			year: "2026",
			month: "12"
		});
	});

	it.each([
		"/debts/camila",
		`/debts/${ID}/2026`,
		`/debts/${ID}/2026/13`,
		`/debts/${ID}/1999/1`,
		`/debts/${ID}/2026/12/items`,
		`/contacts/${ID}`
	])("does not match %s", url => {
		expect(match(url)).toBeUndefined();
	});
});
