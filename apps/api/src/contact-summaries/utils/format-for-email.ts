import type { SummaryMonth } from "../interfaces/summary-month.interface";

const LOCALE = "es-CL";
const MINUS_SIGN = "−";
const PLUS_SIGN = "+";

const PESOS = new Intl.NumberFormat(LOCALE, {
	style: "currency",
	currency: "CLP",
	useGrouping: "always"
});
const SHORT_DATE = new Intl.DateTimeFormat(LOCALE, {
	day: "numeric",
	month: "short",
	timeZone: "UTC"
});
const MONTH_NAME = new Intl.DateTimeFormat(LOCALE, {
	month: "long",
	timeZone: "UTC"
});

export function formatMoney(value: number): string {
	const amount = PESOS.format(Math.abs(value));

	return value < 0 ? `${MINUS_SIGN}${amount}` : amount;
}

export function formatAdjustment(value: number): string {
	return value > 0 ? `${PLUS_SIGN}${formatMoney(value)}` : formatMoney(value);
}

export function formatDate(isoDay: string): string {
	return SHORT_DATE.format(new Date(isoDay));
}

export function formatMonth({ year, month }: SummaryMonth): string {
	return `${MONTH_NAME.format(Date.UTC(year, month - 1))} ${year}`;
}
