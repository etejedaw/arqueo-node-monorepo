import { type UserAccount } from "../../../../core/models";

export interface DeleteUserData {
	user: UserAccount;
}

export interface DeleteUserResult {
	changed: boolean;
}
