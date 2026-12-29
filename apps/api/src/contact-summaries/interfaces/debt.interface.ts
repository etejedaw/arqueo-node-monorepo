import type { Creditor } from "./creditor.interface";
import type { PeriodSummary } from "./period-summary.interface";

export interface Debt extends PeriodSummary {
	creditor: Creditor;
}
