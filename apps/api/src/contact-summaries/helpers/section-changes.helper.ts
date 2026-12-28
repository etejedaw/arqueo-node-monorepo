import type { ContactSummary } from "../interfaces/contact-summary.interface";
import type { SectionChange } from "../interfaces/section-change.interface";
import type { SectionRowView } from "../interfaces/section-row-view.interface";
import type { SummaryContact } from "../interfaces/summary-contact.interface";
import type { SummaryRow } from "../interfaces/summary-row.interface";
import type { SummarySection } from "../interfaces/summary-section.interface";
import { summarizeContact } from "./summarize-contact.helper";

export function summarizeSection(
	contact: SummaryContact,
	section: SummarySection,
	rows: SummaryRow[]
): ContactSummary {
	return summarizeContact(contact, {
		closedAt: null,
		sections: [section],
		rows,
		adjustments: []
	});
}

export function findSectionChanges(
	contact: SummaryContact,
	section: SummarySection,
	rowsBefore: SummaryRow[],
	rowsAfter: SummaryRow[]
): SectionChange[] {
	const before = viewsById(contact, section, rowsBefore);
	const after = viewsById(contact, section, rowsAfter);
	const kept = [...after].map(([id, view]) => ({
		before: before.get(id) ?? null,
		after: view
	}));
	const removed = [...before]
		.filter(([id]) => !after.has(id))
		.map(([, view]) => ({ before: view, after: null }));

	return [...kept, ...removed].filter(
		({ before: previous, after: current }) =>
			previous?.amount !== current?.amount ||
			previous?.total !== current?.total
	);
}

function viewsById(
	contact: SummaryContact,
	section: SummarySection,
	rows: SummaryRow[]
): Map<string, SectionRowView> {
	const { shared, owed } = summarizeSection(contact, section, rows);
	const totals = new Map(rows.map(({ id, amount }) => [id, amount]));
	const views = new Map<string, SectionRowView>();
	for (const line of [...shared.lines, ...owed.lines]) {
		const { transactionId, description } = line;
		const previous = views.get(transactionId);
		views.set(transactionId, {
			transactionId,
			description,
			total: totals.get(transactionId) ?? line.amount,
			amount: (previous?.amount ?? 0) + line.amount
		});
	}

	return views;
}
