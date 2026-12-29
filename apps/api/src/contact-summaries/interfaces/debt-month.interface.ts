import type { SummaryMonth } from "./summary-month.interface";

export interface DebtMonth extends SummaryMonth {
	total: number;
}
