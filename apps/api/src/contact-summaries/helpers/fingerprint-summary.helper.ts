import { createHash } from "node:crypto";

import type { ContactSummary } from "../interfaces/contact-summary.interface";
import type { SummaryLine } from "../interfaces/summary-line.interface";

export function fingerprintSummary({
	contact,
	shared,
	owed,
	adjustments
}: ContactSummary): string {
	const visibleContent = [
		contact.name,
		inStableOrder(
			shared.lines.map(line => [
				...visibleLine(line),
				line.sectionType === "income"
			])
		),
		inStableOrder(owed.lines.map(visibleLine)),
		inStableOrder(
			adjustments.lines.map(({ description, amount }) => [
				description,
				amount
			])
		)
	];

	return createHash("sha256")
		.update(JSON.stringify(visibleContent))
		.digest("hex");
}

function visibleLine({
	description,
	date,
	installment,
	amount,
	items
}: SummaryLine): unknown[] {
	return [
		description,
		date,
		installment && [installment.number, installment.total],
		amount,
		inStableOrder(
			items.map(item => [item.description, item.date, item.amount])
		)
	];
}

function inStableOrder(entries: unknown[][]): string[] {
	return entries.map(entry => JSON.stringify(entry)).sort();
}
