import { type Contact, type UserAccount } from "../../../../core/models";

export interface LinkContactData {
	user: UserAccount;
	contacts: readonly Contact[];
}

export interface LinkContactResult {
	changed: boolean;
}
