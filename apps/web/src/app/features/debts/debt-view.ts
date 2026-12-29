import { type Debt, type DebtLine } from "../../core/models";
import {
	type DebtViewGroup,
	type DebtViewLine,
	type DebtViewOptions,
	type DebtViewTotal
} from "./debt-view.model";

export function debtView(
	{ creditor, shared, owed, adjustments }: Debt,
	options: DebtViewOptions
): DebtViewGroup[][] {
	const sharedGroup: DebtViewGroup = {
		heading: "Gastos que compartimos",
		hint: "Mi parte de cada uno.",
		lines: shared.lines.map(line =>
			viewLine(line, incomeShareNote(line, creditor.name, options))
		),
		subtotal: shared.subtotal,
		isSigned: false
	};
	const owedGroup: DebtViewGroup = {
		heading: `Lo que le pago a ${creditor.name}`,
		hint: "Deudas y cuotas a mi nombre.",
		lines: owed.lines.map(line => viewLine(line)),
		subtotal: owed.subtotal,
		isSigned: false
	};
	const adjustmentsGroup: DebtViewGroup = {
		heading: "Ajustes",
		hint: "Montos que suman o restan al total.",
		lines: adjustments.lines.map(({ description, amount }) => ({
			description,
			date: null,
			details: [],
			amount,
			items: []
		})),
		subtotal: adjustments.subtotal,
		isSigned: true
	};
	return [[sharedGroup], [owedGroup, adjustmentsGroup]]
		.map(groups => groups.filter(({ lines }) => lines.length > 0))
		.filter(groups => groups.length > 0);
}

export function debtTotal(
	total: number,
	creditorName: string,
	{ amountsHidden }: DebtViewOptions
): DebtViewTotal {
	if (amountsHidden) {
		return {
			label: "Total del mes",
			amount: total,
			explanation: "Muestra los montos para ver cómo queda la cuenta."
		};
	}
	if (total > 0) {
		return {
			label: "Total que me toca pagar",
			amount: total,
			explanation: `Es lo que le debo a ${creditorName} este mes.`
		};
	}
	return total < 0
		? {
				label: "Total a mi favor",
				amount: Math.abs(total),
				explanation: `Es lo que ${creditorName} me debe este mes.`
			}
		: {
				label: "Total del mes",
				amount: 0,
				explanation: "Estamos a mano este mes."
			};
}

function viewLine(line: DebtLine, note = ""): DebtViewLine {
	const { description, date, installment, amount, items } = line;
	return {
		description,
		date,
		details: [
			...(installment
				? [`cuota ${installment.number} de ${installment.total}`]
				: []),
			...(note ? [note] : [])
		],
		amount,
		items
	};
}

function incomeShareNote(
	{ sectionType, amount }: DebtLine,
	creditorName: string,
	{ amountsHidden }: DebtViewOptions
): string {
	if (sectionType !== "income") {
		return "";
	}
	const note = `mi parte de un ingreso que recibió ${creditorName}`;
	return amount < 0 && !amountsHidden ? `${note}, se descuenta` : note;
}
