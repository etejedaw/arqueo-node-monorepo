import { type MonthRef, type Period } from "../../core/models";
import { isSameMonth } from "../../shared/utils/month-calendar";

export function isClosedMonth(
	periods: readonly Period[],
	month: MonthRef
): boolean {
	return periods.some(
		period => isSameMonth(period, month) && period.closedAt !== null
	);
}
