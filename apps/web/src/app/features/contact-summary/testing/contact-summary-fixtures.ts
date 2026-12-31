import {
	type ContactSummary,
	type ContactSummaryLine,
	type LastSummaryEmail,
	type SummaryHistory,
	type SummaryVersion
} from "../../../core/models";

export const PRICI_ID = "7f1c2f0e-3b5a-4c1d-9e2f-0a1b2c3d4e5f";

export function lineFixture(
	extra: Partial<ContactSummaryLine> = {}
): ContactSummaryLine {
	return {
		transactionId: "t-rent",
		sectionId: "s-home",
		sectionName: "Hogar",
		sectionType: "expense",
		description: "Arriendo",
		date: null,
		amount: 475000,
		installment: null,
		items: [],
		...extra
	};
}

export function lastEmailFixture(
	extra: Partial<LastSummaryEmail> = {}
): LastSummaryEmail {
	return {
		sentAt: "2026-12-28T15:00:00.000Z",
		to: "prici@example.com",
		cc: [],
		hasChanged: false,
		version: null,
		...extra
	};
}

export function summaryFixture(
	extra: Partial<ContactSummary> = {}
): ContactSummary {
	return {
		closedAt: null,
		lastEmail: null,
		contact: {
			id: PRICI_ID,
			name: "Prici",
			email: "prici@example.com",
			deletedAt: null
		},
		shared: { lines: [lineFixture()], subtotal: 475000 },
		owed: {
			lines: [
				lineFixture({
					transactionId: "t-ripley",
					sectionName: "Otros",
					sectionType: "income",
					description: "Ripley Prici",
					amount: 210000,
					installment: { number: 3, total: 8 }
				}),
				lineFixture({
					transactionId: "t-debt",
					sectionName: "Otros",
					sectionType: "income",
					description: "Deuda Prici",
					amount: 35000,
					items: [
						{
							id: "i-pharmacy",
							description: "Farmacia",
							date: "2026-12-03",
							amount: 35000
						}
					]
				})
			],
			subtotal: 245000
		},
		adjustments: {
			lines: [
				{
					id: "a-credit",
					description: "Remanente Crédito",
					amount: 90000,
					sortOrder: 0
				}
			],
			subtotal: 90000
		},
		total: 810000,
		payment: { status: "unpaid", paid: 0, pending: 810000 },
		revision: "rev-current",
		...extra
	};
}

export function historyFixture(
	extra: Partial<SummaryHistory> = {}
): SummaryHistory {
	return { versions: [], emails: [], payments: [], ...extra };
}

export function paidHistoryFixture(): SummaryHistory {
	return {
		versions: [
			{
				number: 2,
				total: 805000,
				revision: "rev-2",
				createdAt: "2026-12-29T16:00:00.000Z"
			},
			{
				number: 1,
				total: 800000,
				revision: "rev-1",
				createdAt: "2026-12-27T15:00:00.000Z"
			}
		],
		emails: [
			{
				id: "e-1",
				sentAt: "2026-12-27T15:00:00.000Z",
				to: "prici@example.com",
				cc: ["ana@example.com"],
				versionNumber: 1
			},
			{
				id: "e-0",
				sentAt: "2026-12-20T15:00:00.000Z",
				to: "old@example.com",
				cc: [],
				versionNumber: null
			}
		],
		payments: [
			{
				id: "p-1",
				paidAt: "2026-12-28T15:00:00.000Z",
				amount: 800000,
				versionNumber: 1,
				isLatest: true
			}
		]
	};
}

export function versionFixture(
	extra: Partial<SummaryVersion> = {}
): SummaryVersion {
	return {
		number: 1,
		total: 500000,
		createdAt: "2026-12-27T15:00:00.000Z",
		contactName: "Priscila",
		shared: {
			lines: [
				{
					transactionId: "t-rent",
					sectionType: "expense",
					description: "Arriendo guardado",
					date: null,
					installment: null,
					amount: 475000,
					items: []
				}
			],
			subtotal: 475000
		},
		owed: {
			lines: [
				{
					transactionId: "t-ripley",
					sectionType: "income",
					description: "Ripley guardado",
					date: "2026-12-05",
					installment: { number: 3, total: 8 },
					amount: 35000,
					items: []
				}
			],
			subtotal: 35000
		},
		adjustments: {
			lines: [
				{ id: "a-1", description: "Abono guardado", amount: -10000 }
			],
			subtotal: -10000
		},
		...extra
	};
}
