import { type MonthRef } from "../../../../core/models";

export interface DeleteMonthData {
	month: MonthRef;
}

export interface DeleteMonthResult {
	deleted: boolean;
}
