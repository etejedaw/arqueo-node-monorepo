import { composeSummaryEmail } from "../../../src/contact-summaries/helpers/compose-summary-email.helper";
import { SUMMARY, SUMMARY_LINE } from "../../helpers/contact-summary.helper";

const DECEMBER = { year: 2026, month: 12 };
const EMPTY = { lines: [], subtotal: 0 };

describe("composeSummaryEmail", () => {
	it("carries the whole summary, written for the contact", () => {
		expect(composeSummaryEmail(SUMMARY, DECEMBER, "Esteban")).toEqual({
			subject: "Resumen de diciembre 2026 con Esteban",
			month: "Diciembre 2026",
			name: "Prici",
			totalLabel: "Total que te toca pagar",
			total: "$810.000",
			footnote: "Esteban te envía este resumen desde Arqueo.",
			columns: [
				[
					{
						heading: "Gastos que compartimos",
						hint: "Tu parte de cada uno.",
						subtotal: "$475.000",
						lines: [
							{
								description: "Arriendo",
								detail: "",
								amount: "$475.000",
								items: []
							}
						]
					}
				],
				[
					{
						heading: "Lo que me pagas a mí",
						hint: "Deudas y cuotas a tu nombre.",
						subtotal: "$245.000",
						lines: [
							{
								description: "Ripley Prici",
								detail: "cuota 3 de 8",
								amount: "$210.000",
								items: []
							},
							{
								description: "Deuda Prici",
								detail: "5 dic",
								amount: "$35.000",
								items: [
									{
										date: "3 dic",
										description: "Farmacia",
										amount: "$35.000"
									}
								]
							}
						]
					},
					{
						heading: "Ajustes",
						hint: "Montos que suman o restan al total.",
						subtotal: "+$90.000",
						lines: [
							{
								description: "Remanente Crédito",
								detail: "",
								amount: "+$90.000",
								items: []
							}
						]
					}
				]
			]
		});
	});

	it("omits the empty groups and the columns left without any", () => {
		const { columns } = composeSummaryEmail(
			{ ...SUMMARY, shared: EMPTY, adjustments: EMPTY },
			DECEMBER,
			"Esteban"
		);

		expect(
			columns.map(groups => groups.map(({ heading }) => heading))
		).toEqual([["Lo que me pagas a mí"]]);
	});

	it.each([
		[-160_000, "tu parte de un ingreso que recibí, se descuenta"],
		[20_000, "tu parte de un ingreso que recibí"]
	])("explains a shared income of %i", (amount, detail) => {
		const { columns } = composeSummaryEmail(
			{
				...SUMMARY,
				shared: {
					lines: [{ ...SUMMARY_LINE, sectionType: "income", amount }],
					subtotal: amount
				}
			},
			DECEMBER,
			"Esteban"
		);

		expect(columns[0][0].lines[0].detail).toBe(detail);
	});

	it.each([
		[-50_000, "Total a tu favor", "−$50.000"],
		[0, "Total", "$0"]
	])("labels a total of %i", (total, totalLabel, text) => {
		expect(
			composeSummaryEmail({ ...SUMMARY, total }, DECEMBER, "Esteban")
		).toMatchObject({ totalLabel, total: text });
	});
});
