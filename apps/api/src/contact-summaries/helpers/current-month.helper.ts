import { BUSINESS_TIME_ZONE } from "../contact-summaries.constants";
import type { SummaryMonth } from "../interfaces/summary-month.interface";

const BUSINESS_MONTH = new Intl.DateTimeFormat("en-US", {
	timeZone: BUSINESS_TIME_ZONE,
	year: "numeric",
	month: "numeric"
});

export function currentMonth(now: Date): SummaryMonth {
	const parts = BUSINESS_MONTH.formatToParts(now);
	const numberOf = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find(part => part.type === type)?.value);

	return { year: numberOf("year"), month: numberOf("month") };
}

export function isAfterMonth(
	{ year, month }: SummaryMonth,
	reference: SummaryMonth
): boolean {
	return (
		year > reference.year ||
		(year === reference.year && month > reference.month)
	);
}
