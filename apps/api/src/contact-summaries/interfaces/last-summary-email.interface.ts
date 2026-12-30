export interface LastSummaryEmail {
	sentAt: Date;
	to: string;
	cc: string[];
	hasChanged: boolean;
}
