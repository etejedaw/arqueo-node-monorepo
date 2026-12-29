import type { SummaryContact } from "./summary-contact.interface";

export interface LinkOfDebtor extends SummaryContact {
	ownerUserId: string;
	ownerUser: { name: string };
}
