import type { SectionChange } from "../interfaces/section-change.interface";
import type { SectionReport } from "../interfaces/section-report.interface";
import type { SummaryEmail } from "../interfaces/summary-email.interface";
import type { SummaryLine } from "../interfaces/summary-line.interface";
import { formatMoney, formatMonth } from "../utils/format-for-email";
import {
	capitalize,
	owedGroup,
	sharedGroup
} from "./compose-summary-email.helper";

const FOLLOWING_NOTE =
	"Parte de estos cambios también se aplicó a los meses siguientes.";
const FOOTNOTE =
	"Recibes un aviso cuando cambian los asientos de esta sección. Si no quieres recibirlos, responde este correo.";

export function composeSectionEmail({
	sectionName,
	month,
	ownerName,
	shared,
	owed,
	total,
	rowTotals,
	changes,
	reachesFollowing
}: SectionReport): SummaryEmail {
	const monthLabel = formatMonth(month);
	const totalNote = ({ transactionId, amount }: SummaryLine): string => {
		const rowTotal = rowTotals.get(transactionId) ?? amount;

		return Math.abs(rowTotal) === Math.abs(amount)
			? ""
			: `${formatMoney(rowTotal)} en total`;
	};
	const groups = [
		sharedGroup(shared, totalNote),
		owedGroup(owed, totalNote)
	].filter(({ lines }) => lines.length > 0);

	return {
		subject: `${ownerName} actualizó ${sectionName} de ${monthLabel}`,
		month: capitalize(monthLabel),
		name: sectionName,
		columns: groups.length > 0 ? [groups] : [],
		totalLabel: totalLabel(total),
		total: formatMoney(total),
		senderName: ownerName,
		changes: {
			lines: changes.map(describeChange),
			note: reachesFollowing ? FOLLOWING_NOTE : ""
		},
		footnote: FOOTNOTE
	};
}

function describeChange({ before, after }: SectionChange): string {
	if (!after)
		return before
			? `Se borró ${before.description}: ${formatMoney(before.amount)}`
			: "";
	if (!before)
		return `Se añadió ${after.description}: ${formatMoney(after.amount)}`;

	if (before.amount === after.amount && before.total === after.total)
		return `Se editó el detalle de ${after.description}`;

	return before.amount === after.amount
		? `Se editó ${after.description}: el total pasó de ${formatMoney(before.total)} a ${formatMoney(after.total)}`
		: `Se editó ${after.description}: pasó de ${formatMoney(before.amount)} a ${formatMoney(after.amount)}`;
}

function totalLabel(total: number): string {
	return total < 0
		? "Total a tu favor en esta sección"
		: "Te toca pagar en esta sección";
}
