import { ContactSummaryOutOfRangeError } from "../contact-summaries.errors";
import type { ContactMonth } from "../interfaces/contact-month.interface";
import type { ContactSummary } from "../interfaces/contact-summary.interface";
import type { SummaryContact } from "../interfaces/summary-contact.interface";
import type { SummaryGroup } from "../interfaces/summary-group.interface";
import type { SummaryLine } from "../interfaces/summary-line.interface";
import type { SummaryRow } from "../interfaces/summary-row.interface";
import type { SummarySection } from "../interfaces/summary-section.interface";
import type { SummaryLineSource } from "../types/summary-line-source.type";

const MAX_TOTAL = BigInt(Number.MAX_SAFE_INTEGER);

export function summarizeContact(
	contact: SummaryContact,
	{ sections, rows, adjustments }: ContactMonth
): ContactSummary {
	const shared = groupOf(
		sections.flatMap(section =>
			rowsOf(section, rows)
				.filter(row => isSharedWith(contact.id, row, section))
				.map(row => sharedLine(row, section))
		)
	);
	const owed = groupOf(
		sections.flatMap(section =>
			rowsOf(section, rows)
				.filter(row => debtorOf(row, section) === contact.id)
				.map(row => owedLine(row, section))
				.filter(line => line.amount !== 0)
		)
	);
	const ownAdjustments = groupOf(
		adjustments.filter(({ contactId }) => contactId === contact.id)
	);

	return {
		contact,
		shared,
		owed,
		adjustments: ownAdjustments,
		total: exactSum([
			shared.subtotal,
			owed.subtotal,
			ownAdjustments.subtotal
		])
	};
}

export function hasLines({
	shared,
	owed,
	adjustments
}: ContactSummary): boolean {
	return [shared, owed, adjustments].some(({ lines }) => lines.length > 0);
}

function rowsOf(section: SummarySection, rows: SummaryRow[]): SummaryRow[] {
	return rows.filter(row => row.sectionId === section.id);
}

function isSharedWith(
	contactId: string,
	row: SummaryRow,
	section: SummarySection
): boolean {
	if (row.amount === row.myShare) return false;
	if (section.type === "income")
		return (
			row.splitContactId === contactId &&
			debtorOf(row, section) !== contactId
		);

	return (row.splitContactId ?? section.defaultContactId) === contactId;
}

function debtorOf(row: SummaryRow, section: SummarySection): string | null {
	return section.type === "income"
		? (row.contactId ?? section.defaultContactId)
		: row.contactId;
}

function sharedLine(row: SummaryRow, section: SummarySection): SummaryLine {
	const rest = BigInt(row.amount) - BigInt(row.myShare);

	return {
		...lineOf(row, section),
		amount: toSafeNumber(section.type === "income" ? -rest : rest),
		items: []
	};
}

function owedLine(row: SummaryRow, section: SummarySection): SummaryLine {
	const owesWholeAmount = passesRestToAnother(row, section);

	return {
		...lineOf(row, section),
		amount: owesWholeAmount ? row.amount : row.myShare,
		items: row.items.map(({ id, description, date, amount, myShare }) => ({
			id,
			description,
			date,
			amount: owesWholeAmount ? amount : myShare
		}))
	};
}

function passesRestToAnother(
	row: SummaryRow,
	section: SummarySection
): boolean {
	return (
		section.type === "income" &&
		row.splitContactId !== null &&
		row.splitContactId !== debtorOf(row, section)
	);
}

function lineOf(
	{ id, description, date, installment }: SummaryRow,
	section: SummarySection
): SummaryLineSource {
	return {
		transactionId: id,
		sectionId: section.id,
		sectionName: section.name,
		sectionType: section.type,
		description,
		date,
		installment
	};
}

function groupOf<Line extends { amount: number }>(
	lines: Line[]
): SummaryGroup<Line> {
	return { lines, subtotal: exactSum(lines.map(({ amount }) => amount)) };
}

function exactSum(values: number[]): number {
	return toSafeNumber(
		values.reduce((total, value) => total + BigInt(value), 0n)
	);
}

function toSafeNumber(value: bigint): number {
	if (value > MAX_TOTAL || value < -MAX_TOTAL)
		throw new ContactSummaryOutOfRangeError();

	return Number(value);
}
