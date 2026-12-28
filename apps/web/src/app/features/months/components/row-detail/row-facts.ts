import { type Section, type Transaction } from "../../../../core/models";
import { formatItemDate } from "../../../../shared/utils/item-date-pipe";
import { type PrivateMoney } from "../../../../shared/utils/private-money.model";
import { incomeRestLabel } from "../../contact-label";
import { type RowDetailData, type RowFact } from "./row-detail.model";

const UNNAMED_CONTACT = "Un contacto";

function repetitionOf({ installment, series }: Transaction): string {
	if (installment) {
		return `Cuota ${installment.number} de ${installment.total}`;
	}
	return series?.kind === "recurring" && !series.endedAt
		? "Cada mes"
		: "Una vez";
}

function paymentStatusOf({ autoPaid }: Section, paid: boolean): string {
	if (autoPaid) {
		return "Pago automático";
	}
	return paid ? "Pagado" : "Por pagar";
}

export function rowFacts(
	{ row, section, paid, contactNames }: RowDetailData,
	money: PrivateMoney
): RowFact[] {
	const isExpense = section.type === "expense";
	const facts: RowFact[] = [];
	if (row.date) {
		facts.push({ label: "Fecha", value: formatItemDate(row.date) });
	}
	if (isExpense) {
		facts.push({
			label: "Estado",
			value: paymentStatusOf(section, paid)
		});
	}
	facts.push({ label: "Repetición", value: repetitionOf(row) });
	const rest = row.amount - row.myShare;
	if (rest !== 0) {
		const restContactId =
			row.splitContactId ?? (isExpense ? section.defaultContactId : null);
		facts.push(
			{ label: "Mi parte", value: money.format(row.myShare) },
			{
				label: "El resto",
				value: restContactId
					? incomeRestLabel(
							contactNames,
							restContactId,
							money.format(rest)
						)
					: money.format(rest)
			}
		);
	}
	const debtorId =
		row.contactId ?? (isExpense ? null : section.defaultContactId);
	if (debtorId) {
		facts.push({
			label: isExpense ? "Quién me debe mi parte" : "Quién me lo debe",
			value: contactNames.get(debtorId) ?? UNNAMED_CONTACT
		});
	}
	if (row.debtor) {
		const name = contactNames.get(row.debtor.contactId) ?? UNNAMED_CONTACT;
		facts.push({
			label: "Me devuelven",
			value: `${name}, ${money.format(row.debtor.amount)} de esta cuota`
		});
	}
	return facts;
}
