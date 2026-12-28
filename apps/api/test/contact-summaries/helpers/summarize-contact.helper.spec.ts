import { ContactSummaryOutOfRangeError } from "../../../src/contact-summaries/contact-summaries.errors";
import {
	hasLines,
	summarizeContact
} from "../../../src/contact-summaries/helpers/summarize-contact.helper";
import type { SummaryRow } from "../../../src/contact-summaries/interfaces/summary-row.interface";
import type { SummarySection } from "../../../src/contact-summaries/interfaces/summary-section.interface";

const PRICI = { id: "prici", name: "Prici", email: null, deletedAt: null };

function section(overrides: Partial<SummarySection> = {}): SummarySection {
	return {
		id: "hogar",
		name: "Hogar",
		type: "expense",
		defaultContactId: PRICI.id,
		...overrides
	};
}

function row(overrides: Partial<SummaryRow> = {}): SummaryRow {
	return {
		id: "arriendo",
		sectionId: "hogar",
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

function summarize(sections: SummarySection[], rows: SummaryRow[]) {
	return summarizeContact(PRICI, {
		closedAt: null,
		sections,
		rows,
		adjustments: []
	});
}

describe("summarizeContact", () => {
	it("gives the rest of a row to the default contact of its section", () => {
		expect(summarize([section()], [row()]).shared).toMatchObject({
			lines: [{ transactionId: "arriendo", amount: 600 }],
			subtotal: 600
		});
	});

	it("lets the split of the row win over the default contact", () => {
		const toAnother = row({ splitContactId: "juan" });
		const toPrici = row({ splitContactId: PRICI.id });

		expect(summarize([section()], [toAnother]).shared.lines).toEqual([]);
		expect(
			summarize([section({ defaultContactId: "juan" })], [toPrici]).total
		).toBe(600);
	});

	it.each([
		[
			"an income section by its default contact",
			section({ type: "income" }),
			row()
		],
		[
			"an income row without rest",
			section({ type: "income" }),
			row({ splitContactId: PRICI.id, myShare: 1_000 })
		],
		["a row without rest", section(), row({ myShare: 1_000 })],
		[
			"a section without contact",
			section({ defaultContactId: null }),
			row()
		]
	])("shares nothing of %s", (_case, ofSection, ofRow) => {
		expect(summarize([ofSection], [ofRow]).shared.lines).toEqual([]);
	});

	it.each([
		["positive", 1_000, 600, -400],
		["negative", -1_000, -600, 400]
	])(
		"owes the contact its part of a %s income row split with it",
		(_case, amount, myShare, expected) => {
			const shared = summarize(
				[section({ type: "income", defaultContactId: null })],
				[row({ amount, myShare, splitContactId: PRICI.id })]
			);

			expect(shared).toMatchObject({
				shared: {
					lines: [
						{
							transactionId: "arriendo",
							sectionType: "income",
							amount: expected,
							items: []
						}
					],
					subtotal: expected
				},
				total: expected
			});
		}
	);

	it("asks only for my share of an income row that the same contact owes and shares", () => {
		expect(
			summarize(
				[section({ type: "income" })],
				[row({ contactId: PRICI.id, splitContactId: PRICI.id })]
			)
		).toMatchObject({
			shared: { lines: [], subtotal: 0 },
			owed: { subtotal: 400 },
			total: 400
		});
	});

	it("asks for the whole income, with its items, when its rest belongs to someone else", () => {
		const income = section({ type: "income" });
		const owedByPrici = row({
			contactId: PRICI.id,
			splitContactId: "ana",
			items: [
				{
					id: "logo",
					description: "Logo",
					date: "2026-12-01",
					amount: 1_000,
					myShare: 400
				}
			]
		});

		expect(summarize([income], [owedByPrici])).toMatchObject({
			shared: { lines: [] },
			owed: {
				lines: [{ amount: 1_000, items: [{ amount: 1_000 }] }],
				subtotal: 1_000
			},
			total: 1_000
		});
		expect(
			summarizeContact(
				{ id: "ana", name: "Ana", email: null, deletedAt: null },
				{
					closedAt: null,
					sections: [income],
					rows: [owedByPrici],
					adjustments: []
				}
			).total
		).toBe(-600);
	});

	it("asks for the whole income even when none of it is mine", () => {
		expect(
			summarize(
				[section({ type: "income" })],
				[
					row({
						contactId: PRICI.id,
						splitContactId: "ana",
						myShare: 0
					})
				]
			).total
		).toBe(1_000);
	});

	it.each([
		[
			"an income whose rest has no owner",
			section({ type: "income" }),
			null
		],
		["an expense shared with someone else", section(), "ana"]
	])("asks only for my share of %s", (_case, ofSection, splitContactId) => {
		expect(
			summarize(
				[ofSection],
				[row({ contactId: PRICI.id, splitContactId })]
			).owed.subtotal
		).toBe(400);
	});

	it("counts a row of the contact by my share, in any section, and in both groups when it applies", () => {
		const own = row({ contactId: PRICI.id });

		expect(summarize([section()], [own])).toMatchObject({
			shared: { subtotal: 600 },
			owed: { subtotal: 400 },
			total: 1_000
		});
		expect(
			summarize([section({ type: "income" })], [own]).owed.subtotal
		).toBe(400);
	});

	it("charges the rows of an income section to its default contact", () => {
		const income = section({ type: "income" });

		expect(
			summarize(
				[income],
				[
					row({ amount: 1_000, myShare: 1_000 }),
					row({ id: "abono", amount: -300, myShare: -300 })
				]
			)
		).toMatchObject({
			shared: { lines: [] },
			owed: { lines: [{ amount: 1_000 }, { amount: -300 }] },
			total: 700
		});
	});

	it("keeps the date of the row", () => {
		expect(
			summarize([section()], [row({ date: "2026-12-05" })]).shared.lines
		).toMatchObject([{ date: "2026-12-05" }]);
	});

	it("lets the contact of an income row win over the one of its section", () => {
		const owedByJuan = row({ contactId: "juan" });
		const owedByPrici = row({ contactId: PRICI.id });

		expect(
			summarize([section({ type: "income" })], [owedByJuan]).owed.lines
		).toEqual([]);
		expect(
			summarize(
				[section({ type: "income", defaultContactId: "juan" })],
				[owedByPrici]
			).owed.subtotal
		).toBe(400);
	});

	it.each([
		["the same contact", PRICI.id, 400],
		["someone else", "ana", 1_000]
	])(
		"charges the default contact of an income section when the rest is of %s",
		(_case, splitContactId, expected) => {
			expect(
				summarize(
					[section({ type: "income" })],
					[row({ splitContactId })]
				)
			).toMatchObject({
				shared: { lines: [] },
				owed: { subtotal: expected },
				total: expected
			});
		}
	);

	it("does not charge an expense to the default contact of its section", () => {
		expect(summarize([section()], [row()]).owed.lines).toEqual([]);
	});

	it("leaves out a row of the contact without share of mine", () => {
		expect(
			summarize([section()], [row({ contactId: PRICI.id, myShare: 0 })])
				.owed.lines
		).toEqual([]);
	});

	it("keeps the sign of negative amounts", () => {
		expect(
			summarize([section()], [row({ amount: -1_000, myShare: -400 })])
				.total
		).toBe(-600);
	});

	it("follows the order of the sections and then the one of the rows", () => {
		const summary = summarize(
			[section({ id: "b" }), section({ id: "a" })],
			[
				row({ id: "1", sectionId: "a" }),
				row({ id: "2", sectionId: "b" }),
				row({ id: "3", sectionId: "b" })
			]
		);

		expect(
			summary.shared.lines.map(({ transactionId }) => transactionId)
		).toEqual(["2", "3", "1"]);
	});

	it("takes only the adjustments of the contact", () => {
		const adjustment = {
			id: "x",
			contactId: PRICI.id,
			description: "Remanente",
			amount: -50,
			sortOrder: 0
		};
		const summary = summarizeContact(PRICI, {
			closedAt: null,
			sections: [],
			rows: [],
			adjustments: [adjustment, { ...adjustment, contactId: "juan" }]
		});

		expect(summary.adjustments).toEqual({
			lines: [adjustment],
			subtotal: -50
		});
		expect(hasLines(summary)).toBe(true);
	});

	it("rejects a line that cannot be shown exactly", () => {
		expect(() =>
			summarize(
				[section()],
				[
					row({
						amount: Number.MAX_SAFE_INTEGER,
						myShare: -Number.MAX_SAFE_INTEGER
					})
				]
			)
		).toThrow(ContactSummaryOutOfRangeError);
	});

	it("has no lines without accounts with the contact", () => {
		expect(hasLines(summarize([section()], []))).toBe(false);
	});
});
