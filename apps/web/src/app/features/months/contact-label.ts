import { formatMoney } from "../../shared/utils/money";
import { type ContactNames } from "./month-view.model";

const UNKNOWN_OWNER = "otra persona";

export function restLabel(names: ContactNames, contactId: string): string {
	const name = names.get(contactId);
	return name ? `Resto a ${name}` : "Resto asignado";
}

export function debtorLabel(names: ContactNames, contactId: string): string {
	const name = names.get(contactId);
	return name ? `Te debe ${name}` : "Con contacto";
}

export function incomeRestLabel(
	names: ContactNames,
	contactId: string,
	rest: number
): string {
	return `${formatMoney(rest)} para ${names.get(contactId) ?? UNKNOWN_OWNER}`;
}

export function incomeSplitText(
	amount: number,
	myShare: number,
	ownerName: string | null
): string {
	const rest = amount - myShare;
	return rest === 0
		? `Te quedas con todo: ${formatMoney(amount)}`
		: `Te quedas con ${formatMoney(myShare)} · ${formatMoney(rest)} son de ${ownerName ?? UNKNOWN_OWNER}`;
}
