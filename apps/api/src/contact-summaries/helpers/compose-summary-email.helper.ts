import type { ContactSummary } from "../interfaces/contact-summary.interface";
import type { EmailGroup } from "../interfaces/email-group.interface";
import type { EmailLine } from "../interfaces/email-line.interface";
import type { SummaryAdjustment } from "../interfaces/summary-adjustment.interface";
import type { SummaryEmail } from "../interfaces/summary-email.interface";
import type { SummaryGroup } from "../interfaces/summary-group.interface";
import type { SummaryLine } from "../interfaces/summary-line.interface";
import type { SummaryMonth } from "../interfaces/summary-month.interface";
import {
	formatAdjustment,
	formatDate,
	formatMoney,
	formatMonth
} from "../utils/format-for-email";

export function composeSummaryEmail(
	{ contact, shared, owed, adjustments, total }: ContactSummary,
	month: SummaryMonth,
	ownerName: string
): SummaryEmail {
	const adjustmentsGroup: EmailGroup = {
		heading: "Ajustes",
		hint: "Montos que suman o restan al total.",
		lines: adjustments.lines.map(adjustmentLine),
		subtotal: formatAdjustment(adjustments.subtotal)
	};
	const monthLabel = formatMonth(month);

	return {
		subject: `Resumen de ${monthLabel} con ${ownerName}`,
		month: capitalize(monthLabel),
		name: contact.name,
		columns: [[sharedGroup(shared)], [owedGroup(owed), adjustmentsGroup]]
			.map(groups => groups.filter(({ lines }) => lines.length > 0))
			.filter(groups => groups.length > 0),
		totalLabel: totalLabel(total),
		total: formatMoney(total),
		senderName: ownerName
	};
}

export function sharedGroup(
	{ lines, subtotal }: SummaryGroup<SummaryLine>,
	noteOf: (line: SummaryLine) => string = () => ""
): EmailGroup {
	return {
		heading: "Gastos que compartimos",
		hint: "Tu parte de cada uno.",
		lines: lines.map(line =>
			emailLine(line, incomeShareNote(line), noteOf(line))
		),
		subtotal: formatMoney(subtotal)
	};
}

export function owedGroup(
	{ lines, subtotal }: SummaryGroup<SummaryLine>,
	noteOf: (line: SummaryLine) => string = () => ""
): EmailGroup {
	return {
		heading: "Lo que me pagas a mí",
		hint: "Deudas y cuotas a tu nombre.",
		lines: lines.map(line => emailLine(line, noteOf(line))),
		subtotal: formatMoney(subtotal)
	};
}

function emailLine(
	{ description, date, installment, amount, items }: SummaryLine,
	...notes: string[]
): EmailLine {
	return {
		description,
		detail: [
			date && formatDate(date),
			installment &&
				`cuota ${installment.number} de ${installment.total}`,
			...notes
		]
			.filter(Boolean)
			.join(" · "),
		amount: formatMoney(amount),
		items: items.map(item => ({
			date: formatDate(item.date),
			description: item.description,
			amount: formatMoney(item.amount)
		}))
	};
}

function incomeShareNote({ sectionType, amount }: SummaryLine): string {
	if (sectionType !== "income") return "";

	return amount < 0
		? "tu parte de un ingreso que recibí, se descuenta"
		: "tu parte de un ingreso que recibí";
}

function adjustmentLine({ description, amount }: SummaryAdjustment): EmailLine {
	return {
		description,
		detail: "",
		amount: formatAdjustment(amount),
		items: []
	};
}

function totalLabel(total: number): string {
	if (total > 0) return "Total que te toca pagar";

	return total < 0 ? "Total a tu favor" : "Total";
}

export function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}
