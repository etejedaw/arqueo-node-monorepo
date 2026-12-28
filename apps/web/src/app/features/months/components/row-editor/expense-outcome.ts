import { formatMoney } from "../../../../shared/utils/money";
import { type ExpenseParts } from "./row-editor.model";

const UNKNOWN_CONTACT = "el contacto";

function debtText(name: string | null, owed: number): string {
	return owed < 0
		? `le debes ${formatMoney(-owed)} a ${name ?? UNKNOWN_CONTACT}`
		: `${name ?? UNKNOWN_CONTACT} te debe ${formatMoney(owed)}`;
}

function sentence(text: string): string {
	return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

export function expenseOutcome({
	amount,
	myShare,
	ownerId,
	ownerName,
	restContactId,
	restContactName
}: ExpenseParts): string {
	const rest = amount - myShare;
	if (ownerId && ownerId === restContactId) {
		return sentence(debtText(ownerName, amount));
	}
	const mine = ownerId
		? debtText(ownerName, myShare)
		: `tú ${amount < 0 ? "recibes" : "pagas"} ${formatMoney(Math.abs(myShare))}`;
	if (rest === 0) {
		return sentence(mine);
	}
	return restContactId
		? sentence(`${mine} y ${debtText(restContactName, rest)}`)
		: `${sentence(mine)} Los otros ${formatMoney(Math.abs(rest))} no quedan en la cuenta de nadie.`;
}
