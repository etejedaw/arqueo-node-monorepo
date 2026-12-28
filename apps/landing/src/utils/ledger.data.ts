import type { LedgerState } from "./ledger.model";

export const SHARE_OPTIONS = [50, 60, 100];

export function createLedgerState(): LedgerState {
	return {
		monthId: "december",
		sharePercent: 50,
		view: "month",
		page: "expense",
		theme: "dia",
		collapsed: new Set(),
		januaryCreated: false,
		months: {
			december: {
				name: "Diciembre",
				year: 2026,
				income: [
					{
						name: "Trabajo",
						rows: [
							{
								id: "salary",
								description: "Sueldo",
								recurring: true,
								amount: 2000000
							},
							{
								id: "bonus",
								description: "Bono de fin de año",
								amount: 150000
							}
						]
					},
					{
						name: "Otros",
						rows: [
							{
								id: "notebook-ana",
								description: "Notebook de Ana",
								installment: "Cuota 3 de 8",
								amount: 210000,
								owedByAna: true
							},
							{
								id: "debt-ana",
								description: "Deuda de Ana",
								amount: 95000,
								owedByAna: true
							}
						]
					}
				],
				expenses: [
					{
						name: "Hogar",
						shared: true,
						rows: [
							{
								id: "rent",
								description: "Arriendo",
								recurring: true,
								amount: 950000,
								paid: true
							},
							{
								id: "building",
								description: "Gastos comunes",
								recurring: true,
								amount: 124000,
								paid: true
							},
							{
								id: "water",
								description: "Agua",
								recurring: true,
								amount: 29800,
								paid: false
							}
						]
					},
					{
						name: "Créditos",
						rows: [
							{
								id: "notebook",
								description: "Notebook",
								installment: "Cuota 3 de 8",
								amount: 510000,
								paid: true
							},
							{
								id: "card",
								description: "Tarjeta",
								installment: "Cuota 16 de 18",
								amount: 708340,
								paid: false
							}
						]
					}
				]
			},
			january: {
				name: "Enero",
				year: 2027,
				income: [
					{
						name: "Trabajo",
						rows: [
							{
								id: "salary",
								description: "Sueldo",
								recurring: true,
								amount: 2000000
							}
						]
					},
					{
						name: "Otros",
						rows: [
							{
								id: "notebook-ana",
								description: "Notebook de Ana",
								installment: "Cuota 4 de 8",
								amount: 210000,
								owedByAna: true,
								isNew: true
							}
						]
					}
				],
				expenses: [
					{
						name: "Hogar",
						shared: true,
						rows: [
							{
								id: "rent",
								description: "Arriendo",
								recurring: true,
								amount: 950000,
								paid: false,
								isNew: true
							},
							{
								id: "building",
								description: "Gastos comunes",
								recurring: true,
								amount: 124000,
								paid: false,
								isNew: true
							},
							{
								id: "water",
								description: "Agua",
								recurring: true,
								amount: 29800,
								paid: false,
								isNew: true
							}
						]
					},
					{
						name: "Créditos",
						rows: [
							{
								id: "notebook",
								description: "Notebook",
								installment: "Cuota 4 de 8",
								amount: 510000,
								paid: false,
								isNew: true
							},
							{
								id: "card",
								description: "Tarjeta",
								installment: "Cuota 17 de 18",
								amount: 708340,
								paid: false,
								isNew: true
							}
						]
					}
				]
			}
		}
	};
}
