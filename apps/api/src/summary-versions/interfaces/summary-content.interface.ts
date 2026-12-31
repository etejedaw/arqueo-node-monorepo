import type { SummaryContentAdjustment } from "./summary-content-adjustment.interface";
import type { SummaryContentGroup } from "./summary-content-group.interface";
import type { SummaryContentLine } from "./summary-content-line.interface";

export interface SummaryContent {
	contactName: string;
	shared: SummaryContentGroup<SummaryContentLine>;
	owed: SummaryContentGroup<SummaryContentLine>;
	adjustments: SummaryContentGroup<SummaryContentAdjustment>;
}
