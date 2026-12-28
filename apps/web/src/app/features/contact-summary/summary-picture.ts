import {
	type ContactSummary,
	type ContactSummaryAdjustment,
	type ContactSummaryLine,
	type MonthRef
} from "../../core/models";
import { formatItemDate } from "../../shared/utils/item-date-pipe";
import { formatMoney, formatSignedMoney } from "../../shared/utils/money";
import { monthLabel } from "../../shared/utils/month-calendar";
import { type PictureLine, type SummaryPicture } from "./summary-picture.model";

export function summaryPicture(
	{ contact, shared, owed, adjustments, total }: ContactSummary,
	month: MonthRef
): SummaryPicture {
	const sharedGroup = {
		heading: "Gastos que compartimos",
		hint: "Tu parte de cada uno.",
		lines: shared.lines.map(line =>
			pictureLine(line, incomeShareNote(line))
		),
		subtotal: formatMoney(shared.subtotal)
	};
	const owedGroup = {
		heading: "Lo que me pagas a mí",
		hint: "Deudas y cuotas a tu nombre.",
		lines: owed.lines.map(line => pictureLine(line)),
		subtotal: formatMoney(owed.subtotal)
	};
	const adjustmentsGroup = {
		heading: "Ajustes",
		hint: "Montos que suman o restan al total.",
		lines: adjustments.lines.map(adjustmentLine),
		subtotal: formatSignedMoney(adjustments.subtotal, "income")
	};
	return {
		month: monthLabel(month),
		name: contact.name,
		columns: [[sharedGroup], [owedGroup, adjustmentsGroup]]
			.map(groups => groups.filter(({ lines }) => lines.length > 0))
			.filter(groups => groups.length > 0),
		totalLabel: totalLabel(total),
		total: formatMoney(total)
	};
}

function pictureLine(line: ContactSummaryLine, note = ""): PictureLine {
	const { description, date, installment, amount } = line;
	return {
		description,
		detail: [
			date && formatItemDate(date),
			installment &&
				`cuota ${installment.number} de ${installment.total}`,
			note
		]
			.filter(Boolean)
			.join(" · "),
		amount: formatMoney(amount),
		items: line.items.map(item => ({
			date: formatItemDate(item.date),
			description: item.description,
			amount: formatMoney(item.amount)
		}))
	};
}

function incomeShareNote({ sectionType, amount }: ContactSummaryLine): string {
	if (sectionType !== "income") {
		return "";
	}
	return amount < 0
		? "tu parte de un ingreso que recibí, se descuenta"
		: "tu parte de un ingreso que recibí";
}

function adjustmentLine({
	description,
	amount
}: ContactSummaryAdjustment): PictureLine {
	return {
		description,
		detail: "",
		amount: formatSignedMoney(amount, "income"),
		items: []
	};
}

function totalLabel(total: number): string {
	if (total > 0) {
		return "Total que te toca pagar";
	}
	return total < 0 ? "Total a tu favor" : "Total";
}
