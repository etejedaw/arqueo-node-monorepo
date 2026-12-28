import type { ContactSummary } from "./contact-summary.interface";

export interface MonthContactSummary extends ContactSummary {
	closedAt: Date | null;
}
