import type { SummarySection } from "./summary-section.interface";

export interface SectionSummary extends Omit<SummarySection, "autoPaid"> {
	total: number;
	myShare: number;
	rowCount: number;
	paidCount: number;
	percentOfIncome: number | null;
}
