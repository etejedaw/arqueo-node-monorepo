import { composeSectionEmail } from "../../../src/contact-summaries/helpers/compose-section-email.helper";
import type { SectionReport } from "../../../src/contact-summaries/interfaces/section-report.interface";
import type { SectionRowView } from "../../../src/contact-summaries/interfaces/section-row-view.interface";
import { SUMMARY_LINE } from "../../helpers/contact-summary.helper";

const VIEW: SectionRowView = {
	transactionId: "t-rent",
	description: "Arriendo",
	total: 950_000,
	amount: 475_000,
	itemAmounts: new Map()
};
const EMPTY = { lines: [], subtotal: 0 };
const REPORT: SectionReport = {
	sectionName: "Hogar",
	month: { year: 2026, month: 12 },
	ownerName: "Esteban",
	shared: { lines: [SUMMARY_LINE], subtotal: 475_000 },
	owed: EMPTY,
	total: 475_000,
	rowTotals: new Map([["t-rent", 950_000]]),
	changes: [{ before: null, after: VIEW }],
	reachesFollowing: false
};

describe("composeSectionEmail", () => {
	it("carries the whole section with what each row costs", () => {
		expect(composeSectionEmail(REPORT)).toMatchObject({
			subject: "Esteban actualizó Hogar de diciembre 2026",
			month: "Diciembre 2026",
			name: "Hogar",
			total: "$475.000",
			columns: [
				[
					{
						heading: "Gastos que compartimos",
						subtotal: "$475.000",
						lines: [
							{
								description: "Arriendo",
								detail: "$950.000 en total",
								amount: "$475.000"
							}
						]
					}
				]
			],
			changes: { lines: ["Se añadió Arriendo: $475.000"], note: "" }
		});
	});

	it.each([
		[{ before: VIEW, after: null }, "Se borró Arriendo: $475.000"],
		[
			{ before: VIEW, after: { ...VIEW, amount: 500_000 } },
			"Se editó Arriendo: pasó de $475.000 a $500.000"
		],
		[
			{ before: VIEW, after: { ...VIEW, total: 1_000_000 } },
			"Se editó Arriendo: el total pasó de $950.000 a $1.000.000"
		],
		[
			{
				before: VIEW,
				after: { ...VIEW, itemAmounts: new Map([["i", [1, 1]]]) }
			},
			"Se editó el detalle de Arriendo"
		]
	])("describes the change %#", (change, text) => {
		expect(
			composeSectionEmail({ ...REPORT, changes: [change] }).changes?.lines
		).toEqual([text]);
	});

	it("shows no groups when the section was left empty", () => {
		const email = composeSectionEmail({
			...REPORT,
			shared: EMPTY,
			total: 0
		});

		expect(email.columns).toEqual([]);
		expect(email.total).toBe("$0");
	});

	it("says that the change also reached the following months", () => {
		expect(
			composeSectionEmail({ ...REPORT, reachesFollowing: true }).changes
				?.note
		).toMatch(/meses siguientes/);
	});
});
