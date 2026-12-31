import type { SummaryVersionRef } from "./summary-version-ref.interface";

export interface LastSummaryEmail {
	sentAt: Date;
	to: string;
	cc: string[];
	hasChanged: boolean;
	version: SummaryVersionRef | null;
}
