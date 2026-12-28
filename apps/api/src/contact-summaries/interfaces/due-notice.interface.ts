import type { SummaryRow } from "./summary-row.interface";

export interface DueNotice {
	id: string;
	attempts: number;
	sectionId: string;
	contactId: string;
	rowsBefore: SummaryRow[];
	reachesFollowing: boolean;
	periodId: string;
	userId: string;
	year: number;
	month: number;
}
