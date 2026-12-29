import { type Contact, type UserAccount } from "../../../../core/models";

export interface UserEditorData {
	user: UserAccount | null;
	isOwnAccount: boolean;
	linkableContacts: readonly Contact[];
}

export interface UserEditorResult {
	changed: boolean;
}

export interface UserFormModel {
	name: string;
	email: string;
}

export type LinkProgress = "linking" | "linked" | "failed";
