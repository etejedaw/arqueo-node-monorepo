import { type Contact, type UserAccount } from "../../../../core/models";

export interface UserEditorData {
	user: UserAccount | null;
	isOwnAccount: boolean;
	contacts: readonly Contact[];
}

export interface UserEditorResult {
	changed: boolean;
}

export interface UserFormModel {
	name: string;
	email: string;
}

export type ShareProgress = "sharing" | "shared" | "failed";
