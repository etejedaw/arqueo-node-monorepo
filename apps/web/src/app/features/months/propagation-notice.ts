import { type MonthRef, type Propagation } from "../../core/models";
import { monthName } from "../../shared/utils/month-calendar";

const MONTH_LIST = new Intl.ListFormat("es", {
	style: "long",
	type: "conjunction"
});

function unchangedMonths(
	months: readonly MonthRef[],
	reasonForOne: string,
	reasonForMany: string
): string[] {
	if (months.length === 0) {
		return [];
	}
	const names = MONTH_LIST.format(
		months.map(month => `${monthName(month)} ${month.year}`)
	);
	const reason = months.length === 1 ? reasonForOne : reasonForMany;
	return [`No se aplicó en ${names}: ${reason}.`];
}

export function propagationNotice(
	propagation: Propagation | null
): string | null {
	if (!propagation) {
		return null;
	}
	const notices = [
		...unchangedMonths(
			propagation.skipped,
			"ese mes no tiene la sección",
			"esos meses no tienen la sección"
		),
		...unchangedMonths(
			propagation.closed,
			"ese mes está cerrado",
			"esos meses están cerrados"
		)
	];
	return notices.length === 0 ? null : notices.join(" ");
}
