import type { MonthContactSummary } from "./month-contact-summary.interface";

export interface SendableSummary {
	to: string;
	summary: MonthContactSummary;
}
