import type { EmailChanges } from "./email-changes.interface";
import type { EmailGroup } from "./email-group.interface";

export interface SummaryEmail {
	subject: string;
	month: string;
	name: string;
	columns: EmailGroup[][];
	totalLabel: string;
	total: string;
	senderName: string;
	changes?: EmailChanges;
	footnote?: string;
}
