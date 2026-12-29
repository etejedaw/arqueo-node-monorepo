import { type Creditor, type Debt } from "../../../core/models";

export const ESTEBAN: Creditor = {
	id: "7f1c2f0e-3b5a-4c1d-9e2f-0a1b2c3d4e5f",
	name: "Esteban"
};

export const DECEMBER_DEBT: Debt = {
	creditor: ESTEBAN,
	year: 2026,
	month: 12,
	shared: {
		lines: [
			{
				sectionType: "expense",
				description: "Arriendo",
				date: null,
				amount: 475_000,
				installment: null,
				items: []
			},
			{
				sectionType: "income",
				description: "Freelance",
				date: null,
				amount: -160_000,
				installment: null,
				items: []
			}
		],
		subtotal: 315_000
	},
	owed: {
		lines: [
			{
				sectionType: "income",
				description: "Ripley",
				date: "2026-12-05",
				amount: 210_000,
				installment: { number: 3, total: 8 },
				items: [
					{
						description: "Zapatos",
						date: "2026-12-03",
						amount: 210_000
					}
				]
			}
		],
		subtotal: 210_000
	},
	adjustments: {
		lines: [{ description: "Remanente Crédito", amount: 90_000 }],
		subtotal: 90_000
	},
	total: 615_000
};
