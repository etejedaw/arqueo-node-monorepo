import { type Contact, type UserAccount } from "../../../../../core/models";

export interface LinkAccountData {
	contact: Contact;
	accounts: readonly UserAccount[];
}

export interface LinkAccountResult {
	changed: boolean;
}
