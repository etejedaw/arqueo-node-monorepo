import type { ContactSummaryWithPayment } from "./contact-summary-with-payment.interface";
import type { LastSummaryEmail } from "./last-summary-email.interface";
import type { MonthContactSummary } from "./month-contact-summary.interface";

export interface EmailedContactSummary
	extends MonthContactSummary, ContactSummaryWithPayment {
	revision: string;
	lastEmail: LastSummaryEmail | null;
}
