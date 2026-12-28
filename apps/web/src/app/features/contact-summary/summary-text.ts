import {
	type ContactSummary,
	type ContactSummaryAdjustment,
	type ContactSummaryLine,
	type MonthRef
} from "../../core/models";
import { formatMoney, formatSignedMoney } from "../../shared/utils/money";
import { monthLabel } from "../../shared/utils/month-calendar";

export function summaryText(summary: ContactSummary, month: MonthRef): string {
	const { shared, owed, adjustments, total } = summary;
	return [
		`Resumen de ${monthLabel(month).toLowerCase()}`,
		groupText(
			"Compartido (tu parte)",
			shared.lines.map(sharedLineText),
			formatMoney(shared.subtotal)
		),
		groupText(
			"Me debes",
			owed.lines.map(owedLineText),
			formatMoney(owed.subtotal)
		),
		groupText(
			"Ajustes",
			adjustments.lines.map(adjustmentText),
			formatSignedMoney(adjustments.subtotal, "income")
		),
		totalText(total)
	]
		.filter(block => block !== null)
		.join("\n\n");
}

function groupText(
	heading: string,
	lines: string[],
	subtotal: string
): string | null {
	return lines.length > 0
		? [heading, ...lines, `Subtotal: ${subtotal}`].join("\n")
		: null;
}

function sharedLineText(line: ContactSummaryLine): string {
	return `${lineText(line)}${incomeShareNote(line)}`;
}

function incomeShareNote({ sectionType, amount }: ContactSummaryLine): string {
	if (sectionType !== "income") {
		return "";
	}
	return amount < 0
		? " (tu parte de una entrada que recibí, se descuenta)"
		: " (tu parte de una entrada que recibí)";
}

function owedLineText(line: ContactSummaryLine): string {
	const items = line.items.map(
		({ description, amount }) =>
			`   ◦ ${description}: ${formatMoney(amount)}`
	);
	return [lineText(line), ...items].join("\n");
}

function lineText({
	description,
	installment,
	amount
}: ContactSummaryLine): string {
	const number = installment
		? `, cuota ${installment.number} de ${installment.total}`
		: "";
	return `• ${description}${number}: ${formatMoney(amount)}`;
}

function adjustmentText({
	description,
	amount
}: ContactSummaryAdjustment): string {
	return `• ${description}: ${formatSignedMoney(amount, "income")}`;
}

function totalText(total: number): string {
	if (total > 0) {
		return `Total que te toca pagar: ${formatMoney(total)}`;
	}
	return total < 0
		? `Total: ${formatMoney(total)} (a tu favor)`
		: `Total: ${formatMoney(total)}`;
}
