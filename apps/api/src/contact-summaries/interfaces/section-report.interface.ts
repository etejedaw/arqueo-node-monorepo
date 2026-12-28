import type { SectionChange } from "./section-change.interface";
import type { SummaryGroup } from "./summary-group.interface";
import type { SummaryLine } from "./summary-line.interface";
import type { SummaryMonth } from "./summary-month.interface";

export interface SectionReport {
	sectionName: string;
	month: SummaryMonth;
	ownerName: string;
	shared: SummaryGroup<SummaryLine>;
	owed: SummaryGroup<SummaryLine>;
	total: number;
	rowTotals: Map<string, number>;
	changes: SectionChange[];
	reachesFollowing: boolean;
}
