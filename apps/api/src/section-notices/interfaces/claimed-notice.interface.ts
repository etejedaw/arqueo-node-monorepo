import type { NoticeRow } from "./notice-row.interface";

export interface ClaimedNotice {
	id: string;
	attempts: number;
	sectionId: string;
	contactId: string;
	rowsBefore: NoticeRow[];
	reachesFollowing: boolean;
	periodId: string;
	userId: string;
	year: number;
	month: number;
}
