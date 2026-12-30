import { fingerprintSummary } from "../../../src/contact-summaries/helpers/fingerprint-summary.helper";
import type { ContactSummary } from "../../../src/contact-summaries/interfaces/contact-summary.interface";
import { SUMMARY, SUMMARY_LINE } from "../../helpers/contact-summary.helper";

const [RIPLEY, DEBT] = SUMMARY.owed.lines;
const [PHARMACY] = DEBT.items;
const [CREDIT] = SUMMARY.adjustments.lines;
const BAKERY = { ...PHARMACY, id: "i-bakery", description: "Panadería" };

function withShared(line: Partial<typeof SUMMARY_LINE>): ContactSummary {
	return {
		...SUMMARY,
		shared: { ...SUMMARY.shared, lines: [{ ...SUMMARY_LINE, ...line }] }
	};
}

function withOwed(lines: ContactSummary["owed"]["lines"]): ContactSummary {
	return { ...SUMMARY, owed: { ...SUMMARY.owed, lines } };
}

function withAdjustment(adjustment: Partial<typeof CREDIT>): ContactSummary {
	return {
		...SUMMARY,
		adjustments: {
			...SUMMARY.adjustments,
			lines: [{ ...CREDIT, ...adjustment }]
		}
	};
}

describe("fingerprintSummary", () => {
	it("stays the same between versions, so an update does not warn about every summary already sent", () => {
		expect(fingerprintSummary(SUMMARY)).toBe(
			"8b969c0e41f58965e8da38515d398de7ab4734a4d4354bc84ae65d741c541b0f"
		);
	});

	it.each<[string, ContactSummary]>([
		[
			"the email of the contact",
			{
				...SUMMARY,
				contact: { ...SUMMARY.contact, email: "otra@example.com" }
			}
		],
		[
			"the deactivation of the contact",
			{
				...SUMMARY,
				contact: { ...SUMMARY.contact, deletedAt: new Date(0) }
			}
		],
		[
			"the ids and the section of a line",
			withShared({
				transactionId: "t-new",
				sectionId: "s-new",
				sectionName: "Casa"
			})
		],
		[
			"the type of the section of a debt",
			withOwed([{ ...RIPLEY, sectionType: "expense" }, DEBT])
		],
		["the order of the lines", withOwed([DEBT, RIPLEY])],
		[
			"the id and the order of an adjustment",
			withAdjustment({ id: "a-new", sortOrder: 7 })
		]
	])("ignores %s", (_, summary) => {
		expect(fingerprintSummary(summary)).toBe(fingerprintSummary(SUMMARY));
	});

	it("ignores the order of the items", () => {
		const inOrder = withOwed([{ ...DEBT, items: [PHARMACY, BAKERY] }]);
		const reversed = withOwed([{ ...DEBT, items: [BAKERY, PHARMACY] }]);

		expect(fingerprintSummary(reversed)).toBe(fingerprintSummary(inOrder));
	});

	it.each<[string, ContactSummary]>([
		[
			"the name of the contact",
			{ ...SUMMARY, contact: { ...SUMMARY.contact, name: "Priscila" } }
		],
		["a description", withShared({ description: "Arriendo depto" })],
		["a date", withShared({ date: "2026-12-01" })],
		["an amount", withShared({ amount: 475_001 })],
		["the note of an income", withShared({ sectionType: "income" })],
		[
			"an installment",
			withOwed([
				{ ...RIPLEY, installment: { number: 4, total: 8 } },
				DEBT
			])
		],
		["a line less", withOwed([RIPLEY])],
		["a line twice", withOwed([RIPLEY, DEBT, DEBT])],
		[
			"an item",
			withOwed([
				RIPLEY,
				{ ...DEBT, items: [{ ...PHARMACY, date: "2026-12-04" }] }
			])
		],
		["an adjustment", withAdjustment({ amount: -90_000 })],
		[
			"a line that moves to the other group",
			{
				...SUMMARY,
				shared: SUMMARY.owed,
				owed: SUMMARY.shared
			}
		]
	])("changes with %s", (_, summary) => {
		expect(fingerprintSummary(summary)).not.toBe(
			fingerprintSummary(SUMMARY)
		);
	});
});
