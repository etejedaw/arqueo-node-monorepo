import { provideAppLocale } from "../../core/locale/app-locale";
import { summaryText } from "./summary-text";
import {
	lineFixture,
	PRICI_ID,
	summaryFixture
} from "./testing/contact-summary-fixtures";

const DECEMBER = { year: 2026, month: 12 };

describe("summaryText", () => {
	beforeAll(() => {
		provideAppLocale();
	});

	it("details every group, its subtotal and the total for the contact", () => {
		expect(summaryText(summaryFixture(), DECEMBER)).toBe(
			[
				"Resumen de diciembre 2026",
				"",
				"Compartido (tu parte)",
				"• Arriendo: $475.000",
				"Subtotal: $475.000",
				"",
				"Me debes",
				"• Ripley Prici, cuota 3 de 8: $210.000",
				"• Deuda Prici: $35.000",
				"   ◦ Farmacia: $35.000",
				"Subtotal: $245.000",
				"",
				"Ajustes",
				"• Remanente Crédito: +$90.000",
				"Subtotal: +$90.000",
				"",
				"Total que te toca pagar: $810.000"
			].join("\n")
		);
	});

	it("explains the part of a shared income that is discounted", () => {
		const text = summaryText(
			summaryFixture({
				shared: {
					lines: [
						lineFixture(),
						lineFixture({
							sectionType: "income",
							description: "Freelance",
							amount: -160000
						})
					],
					subtotal: 315000
				}
			}),
			DECEMBER
		);

		expect(text).toContain(
			"• Freelance: −$160.000 (tu parte de una entrada que recibí, se descuenta)\nSubtotal: $315.000"
		);
	});

	it("does not say that a shared negative income is discounted", () => {
		const text = summaryText(
			summaryFixture({
				shared: {
					lines: [
						lineFixture({
							sectionType: "income",
							description: "Devolución",
							amount: 20000
						})
					],
					subtotal: 20000
				}
			}),
			DECEMBER
		);

		expect(text).toContain(
			"• Devolución: $20.000 (tu parte de una entrada que recibí)\n"
		);
		expect(text).not.toContain("se descuenta");
	});

	it("omits the adjustments entirely when there are none", () => {
		const text = summaryText(
			summaryFixture({
				adjustments: { lines: [], subtotal: 0 },
				total: 720000
			}),
			DECEMBER
		);

		expect(text).not.toMatch(/ajuste/i);
		expect(text).toMatch(
			/Subtotal: \$245\.000\n\nTotal que te toca pagar: \$720\.000$/
		);
	});

	it("keeps adjustments that cancel each other out", () => {
		const text = summaryText(
			summaryFixture({
				adjustments: {
					lines: [
						{
							id: "a-1",
							description: "Cargo",
							amount: 5000,
							sortOrder: 0
						},
						{
							id: "a-2",
							description: "Abono",
							amount: -5000,
							sortOrder: 1
						}
					],
					subtotal: 0
				}
			}),
			DECEMBER
		);

		expect(text).toContain(
			"Ajustes\n• Cargo: +$5.000\n• Abono: −$5.000\nSubtotal: $0"
		);
	});

	it("omits every empty group", () => {
		const empty = { lines: [], subtotal: 0 };

		expect(
			summaryText(
				summaryFixture({
					shared: empty,
					owed: empty,
					adjustments: empty,
					total: 0
				}),
				DECEMBER
			)
		).toBe("Resumen de diciembre 2026\n\nTotal: $0");
	});

	it("says that a negative total is in favor of the contact", () => {
		expect(
			summaryText(summaryFixture({ total: -50000 }), DECEMBER)
		).toMatch(/\nTotal: −\$50\.000 \(a tu favor\)$/);
	});

	it("takes the subtotals and the total from the API", () => {
		const summary = summaryFixture({ total: 999 });
		summary.owed.subtotal = 111;

		const text = summaryText(summary, DECEMBER);

		expect(text).toContain("Subtotal: $111");
		expect(text).toContain("Total que te toca pagar: $999");
	});

	it("leaves out ids, section names and the deactivated mark", () => {
		const text = summaryText(
			summaryFixture({
				contact: {
					id: PRICI_ID,
					name: "Prici",
					deletedAt: "2026-12-10T12:00:00.000Z"
				}
			}),
			DECEMBER
		);

		expect(text).toBe(summaryText(summaryFixture(), DECEMBER));
		expect(text).not.toMatch(
			/Hogar|Otros|desactivado|t-rent|i-pharmacy|a-credit/i
		);
		expect(text).not.toContain(PRICI_ID);
	});
});
