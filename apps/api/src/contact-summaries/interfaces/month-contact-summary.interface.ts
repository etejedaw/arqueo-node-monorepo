import type { ContactSummary } from "./contact-summary.interface";

export interface MonthContactSummary extends ContactSummary {
	periodId: string;
	closedAt: Date | null;
}
