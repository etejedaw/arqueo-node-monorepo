import type { SummaryMonth } from "./summary-month.interface";

export interface SummaryPeriod extends SummaryMonth {
	id: string;
	closedAt: Date | null;
}
