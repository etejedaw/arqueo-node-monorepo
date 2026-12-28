import { Injectable } from "@nestjs/common";

import { UserNotFoundError } from "../users/users.errors";
import { UsersService } from "../users/users.service";
import { isIssuedBeforePasswordChange } from "./helpers/oauth-record.helper";

@Injectable()
export class OauthAccountsService {
	constructor(private readonly usersService: UsersService) {}

	async canUse(userId: string, issuedAtSeconds?: number): Promise<boolean> {
		try {
			const user = await this.usersService.findById(userId, "active");

			return (
				issuedAtSeconds === undefined ||
				!isIssuedBeforePasswordChange(
					issuedAtSeconds,
					user.passwordChangedAt
				)
			);
		} catch (error) {
			if (error instanceof UserNotFoundError) return false;
			throw error;
		}
	}
}
