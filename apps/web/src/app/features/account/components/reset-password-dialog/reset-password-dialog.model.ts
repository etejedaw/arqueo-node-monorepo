import { type UserAccount } from "../../../../core/models";

export interface ResetPasswordData {
	user: UserAccount;
}

export interface ResetPasswordResult {
	changed: boolean;
}
