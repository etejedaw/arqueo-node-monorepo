import { contentOfSummary } from "../../../src/summary-versions/helpers/content-of-summary.helper";
import { SUMMARY } from "../../helpers/contact-summary.helper";

describe("contentOfSummary", () => {
	const { contact, shared, owed, adjustments } = SUMMARY;
	const content = contentOfSummary({
		contactName: contact.name,
		shared,
		owed,
		adjustments
	});

	it("keeps what the contact sees and the ids of the lines", () => {
		expect(content).toEqual({
			contactName: "Prici",
			shared: {
				lines: [
					{
						transactionId: "t-rent",
						sectionType: "expense",
						description: "Arriendo",
						date: null,
						installment: null,
						amount: 475_000,
						items: []
					}
				],
				subtotal: 475_000
			},
			owed: {
				lines: [
					{
						transactionId: "t-ripley",
						sectionType: "income",
						description: "Ripley Prici",
						date: null,
						installment: { number: 3, total: 8 },
						amount: 210_000,
						items: []
					},
					{
						transactionId: "t-debt",
						sectionType: "income",
						description: "Deuda Prici",
						date: "2026-12-05",
						installment: null,
						amount: 35_000,
						items: [
							{
								id: "i-pharmacy",
								description: "Farmacia",
								date: "2026-12-03",
								amount: 35_000
							}
						]
					}
				],
				subtotal: 245_000
			},
			adjustments: {
				lines: [
					{
						id: "a-credit",
						description: "Remanente Crédito",
						amount: 90_000
					}
				],
				subtotal: 90_000
			}
		});
	});

	it("drops the email and the sections", () => {
		const saved = JSON.stringify(content);

		for (const secret of ["prici@example.com", "Hogar", "Otros", "s-home"])
			expect(saved).not.toContain(secret);
	});
});
