import type { ContactSummary } from "./contact-summary.interface";
import type { SummaryPaymentState } from "./summary-payment-state.interface";

export interface ContactSummaryWithPayment extends ContactSummary {
	payment: SummaryPaymentState;
}
