import {
	haveSameAmounts,
	rowsOfSection
} from "../../../src/section-notices/helpers/section-rows.helper";

const ROW = {
	id: "arriendo",
	sectionId: "hogar",
	description: "Arriendo",
	date: null,
	amount: 950_000,
	myShare: 475_000,
	contactId: null,
	splitContactId: null,
	installment: null,
	items: []
};

describe("rowsOfSection", () => {
	it("keeps only the rows of the section, without what the contact never sees", () => {
		const stored = { ...ROW, paid: true, notes: "Privada", sortOrder: 4 };

		expect(
			rowsOfSection([stored, { ...ROW, sectionId: "otra" }], "hogar")
		).toEqual([ROW]);
	});
});

describe("haveSameAmounts", () => {
	it("ignores the order of the rows", () => {
		const other = { ...ROW, id: "luz" };

		expect(haveSameAmounts([ROW, other], [other, ROW])).toBe(true);
	});

	it("ignores what is not an amount", () => {
		const renamed = {
			...ROW,
			description: "Depto",
			date: "2026-12-05"
		};

		expect(haveSameAmounts([ROW], [renamed])).toBe(true);
	});

	it.each([
		["the amount", [{ ...ROW, amount: 1 }]],
		["the contact", [{ ...ROW, splitContactId: "ana" }]],
		["the rows", []]
	])("notices a change in %s", (_change, after) => {
		expect(haveSameAmounts([ROW], after)).toBe(false);
	});
});
