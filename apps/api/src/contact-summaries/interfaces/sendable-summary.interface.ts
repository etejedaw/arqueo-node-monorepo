import type { ContactSummary } from "./contact-summary.interface";

export interface SendableSummary {
	to: string;
	summary: ContactSummary;
}
