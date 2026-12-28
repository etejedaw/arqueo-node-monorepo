import { type MonthRef, type Period } from "../../../../core/models";

export interface CreateMonthData {
	shown: MonthRef;
	periods: readonly Period[];
}

export interface CreateMonthResult {
	created: MonthRef | null;
}
