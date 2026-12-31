import type { SummaryContent } from "../interfaces/summary-content.interface";
import type { SummaryContentAdjustment } from "../interfaces/summary-content-adjustment.interface";
import type { SummaryContentGroup } from "../interfaces/summary-content-group.interface";
import type { SummaryContentLine } from "../interfaces/summary-content-line.interface";

export function contentOfSummary({
	contactName,
	shared,
	owed,
	adjustments
}: SummaryContent): SummaryContent {
	return {
		contactName,
		shared: groupOf(shared, contentOfLine),
		owed: groupOf(owed, contentOfLine),
		adjustments: groupOf(adjustments, contentOfAdjustment)
	};
}

function groupOf<Line>(
	{ lines, subtotal }: SummaryContentGroup<Line>,
	contentOf: (line: Line) => Line
): SummaryContentGroup<Line> {
	return { lines: lines.map(contentOf), subtotal };
}

function contentOfLine({
	transactionId,
	sectionType,
	description,
	date,
	installment,
	amount,
	items
}: SummaryContentLine): SummaryContentLine {
	return {
		transactionId,
		sectionType,
		description,
		date,
		installment: installment && {
			number: installment.number,
			total: installment.total
		},
		amount,
		items: items.map(item => ({
			id: item.id,
			description: item.description,
			date: item.date,
			amount: item.amount
		}))
	};
}

function contentOfAdjustment({
	id,
	description,
	amount
}: SummaryContentAdjustment): SummaryContentAdjustment {
	return { id, description, amount };
}
