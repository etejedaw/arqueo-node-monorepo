import { findSectionChanges } from "../../../src/contact-summaries/helpers/section-changes.helper";
import type { SummaryRow } from "../../../src/contact-summaries/interfaces/summary-row.interface";
import type { SummarySection } from "../../../src/contact-summaries/interfaces/summary-section.interface";

const PRICI = { id: "prici", name: "Prici", email: null, deletedAt: null };
const HOME: SummarySection = {
	id: "hogar",
	name: "Hogar",
	type: "expense",
	defaultContactId: PRICI.id
};

function row(overrides: Partial<SummaryRow> = {}): SummaryRow {
	return {
		id: "arriendo",
		sectionId: HOME.id,
		description: "Arriendo",
		date: null,
		amount: 1_000,
		myShare: 400,
		contactId: null,
		splitContactId: null,
		installment: null,
		items: [],
		...overrides
	};
}

describe("findSectionChanges", () => {
	it("tells what was added, edited and deleted", () => {
		const kept = row({ id: "agua" });
		const changes = findSectionChanges(
			PRICI,
			HOME,
			[kept, row(), row({ id: "luz" })],
			[kept, row({ amount: 2_000 }), row({ id: "gas" })]
		);

		expect(
			changes.map(({ before, after }) => [
				before?.transactionId,
				before?.amount,
				after?.transactionId,
				after?.amount
			])
		).toEqual([
			["arriendo", 600, "arriendo", 1_600],
			[undefined, undefined, "gas", 600],
			["luz", 600, undefined, undefined]
		]);
	});

	it("only takes a change of amount as an edit", () => {
		expect(
			findSectionChanges(
				PRICI,
				HOME,
				[row()],
				[row({ description: "Depto", date: "2026-12-05" })]
			)
		).toEqual([]);
	});

	it("ignores the rows of someone else and the ones that are only of the owner", () => {
		expect(
			findSectionChanges(
				PRICI,
				HOME,
				[],
				[
					row({ id: "ajeno", splitContactId: "ana" }),
					row({ id: "propio", myShare: 1_000 })
				]
			)
		).toEqual([]);
	});

	it("takes a row that passes to someone else as deleted", () => {
		const [change] = findSectionChanges(
			PRICI,
			HOME,
			[row()],
			[row({ splitContactId: "ana" })]
		);

		expect(change.after).toBeNull();
	});

	it("notices a change of the whole amount that keeps the part", () => {
		expect(
			findSectionChanges(
				PRICI,
				HOME,
				[row()],
				[row({ amount: 1_600, myShare: 1_000 })]
			)
		).toHaveLength(1);
	});
});
