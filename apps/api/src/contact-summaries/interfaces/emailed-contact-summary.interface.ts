import type { LastSummaryEmail } from "./last-summary-email.interface";
import type { MonthContactSummary } from "./month-contact-summary.interface";

export interface EmailedContactSummary extends MonthContactSummary {
	lastEmail: LastSummaryEmail | null;
}
