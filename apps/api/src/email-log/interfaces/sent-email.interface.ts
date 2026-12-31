export interface SentEmail {
	contactId: string;
	periodId: string;
	versionId: string;
	recipient: string;
	copies: string[];
	fingerprint: string;
}
