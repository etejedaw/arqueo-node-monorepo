import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import type { ClientOrigin } from "../common/client-origin/client-origin.interface";
import { PasswordLinksService } from "../password-links/password-links.service";
import { SecurityLogService } from "../security-log/security-log.service";
import { UsersService } from "../users/users.service";
import { RecoverPasswordDto } from "./dto/recover-password.dto";
import type { RecoveryEmail } from "./interfaces/recovery-email.interface";
import { LockoutsService } from "./lockouts/lockouts.service";

@Injectable()
export class PasswordRecoveryService {
	constructor(
		private readonly usersService: UsersService,
		private readonly passwordLinksService: PasswordLinksService,
		private readonly lockoutsService: LockoutsService,
		private readonly securityLogService: SecurityLogService,
		private readonly dataSource: DataSource
	) {}

	async createLink(
		email: string,
		origin: ClientOrigin
	): Promise<RecoveryEmail | null> {
		return await this.dataSource.transaction(async manager => {
			const user = await this.usersService.lockByEmail(manager, email);
			if (
				!user ||
				(await this.passwordLinksService.wasRecentlyRequested(
					manager,
					user.id
				))
			)
				return null;

			const link = this.passwordLinksService.draft("recovery");
			await this.passwordLinksService.save(manager, user.id, link);
			await this.securityLogService.record(manager, {
				type: "password_link_requested",
				userId: user.id,
				actorId: null,
				origin
			});

			return {
				to: user.email,
				content: this.passwordLinksService.composeEmail(link, user.name)
			};
		});
	}

	async recover(
		{ token, password }: RecoverPasswordDto,
		origin: ClientOrigin
	): Promise<void> {
		const { email } = await this.dataSource.transaction(async manager => {
			const user = await this.usersService.recoverPassword(
				manager,
				token,
				password
			);
			await this.securityLogService.record(manager, {
				type: "password_recovered",
				userId: user.id,
				actorId: user.id,
				origin
			});

			return user;
		});

		await this.lockoutsService.reset(email, origin.ip);
	}
}
