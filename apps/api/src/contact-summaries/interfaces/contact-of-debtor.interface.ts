import type { SummaryContact } from "./summary-contact.interface";

export interface ContactOfDebtor extends SummaryContact {
	ownerUserId: string;
	ownerUser: { name: string };
}
