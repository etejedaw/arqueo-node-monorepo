export interface HistoryEmail {
	id: string;
	sentAt: Date;
	to: string;
	cc: string[];
	versionNumber: number | null;
}
