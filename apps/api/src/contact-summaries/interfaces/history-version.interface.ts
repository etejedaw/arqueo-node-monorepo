import type { SummaryVersionRef } from "./summary-version-ref.interface";

export interface HistoryVersion extends SummaryVersionRef {
	createdAt: Date;
}
