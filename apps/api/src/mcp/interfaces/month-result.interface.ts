import type { MonthSummary } from "../../months/interfaces/month-summary.interface";
import type { Section } from "../../sections/entities/section.entity";
import type { TransactionWithSeries } from "../../transactions/interfaces/transaction-with-series.interface";

export interface MonthResult {
	year: number;
	month: number;
	closedAt: Date | null;
	summary: MonthSummary;
	sections: Section[];
	transactions: TransactionWithSeries[];
}
