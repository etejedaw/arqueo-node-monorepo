import type { ContactSummary } from "../../src/contact-summaries/interfaces/contact-summary.interface";
import type { SummaryLine } from "../../src/contact-summaries/interfaces/summary-line.interface";

export const SUMMARY_LINE: SummaryLine = {
	transactionId: "t-rent",
	sectionId: "s-home",
	sectionName: "Hogar",
	sectionType: "expense",
	description: "Arriendo",
	date: null,
	amount: 475_000,
	installment: null,
	items: []
};

export const SUMMARY: ContactSummary = {
	contact: {
		id: "prici",
		name: "Prici",
		email: "prici@example.com",
		deletedAt: null
	},
	shared: { lines: [SUMMARY_LINE], subtotal: 475_000 },
	owed: {
		lines: [
			{
				...SUMMARY_LINE,
				transactionId: "t-ripley",
				sectionName: "Otros",
				sectionType: "income",
				description: "Ripley Prici",
				amount: 210_000,
				installment: { number: 3, total: 8 }
			},
			{
				...SUMMARY_LINE,
				transactionId: "t-debt",
				sectionName: "Otros",
				sectionType: "income",
				description: "Deuda Prici",
				date: "2026-12-05",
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
				contactId: "prici",
				description: "Remanente Crédito",
				amount: 90_000,
				sortOrder: 0
			}
		],
		subtotal: 90_000
	},
	total: 810_000
};
