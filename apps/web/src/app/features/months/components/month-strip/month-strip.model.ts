import { type MonthRef } from "../../../../core/models";

export interface StripMonth {
	path: string;
	short: string;
	year: number;
	isCurrent: boolean;
	isProjection: boolean;
	isClosed: boolean;
	accessibleName: string;
}

export interface NextMonth {
	month: MonthRef;
	label: string;
	short: string;
}
