import type { SavedSummaryAdjustment } from "../types/saved-summary-adjustment.type";
import type { SavedSummaryLine } from "../types/saved-summary-line.type";
import type { SummaryGroup } from "./summary-group.interface";

export interface SavedSummary {
	number: number;
	total: number;
	createdAt: Date;
	contactName: string;
	shared: SummaryGroup<SavedSummaryLine>;
	owed: SummaryGroup<SavedSummaryLine>;
	adjustments: SummaryGroup<SavedSummaryAdjustment>;
}
