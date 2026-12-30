import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectRepository } from "@nestjs/typeorm";
import { LessThan, Repository } from "typeorm";

import { PasswordLink } from "./entities/password-link.entity";

@Injectable()
export class ExpiredPasswordLinksCleanupService {
	private readonly logger = new Logger(
		ExpiredPasswordLinksCleanupService.name
	);

	constructor(
		@InjectRepository(PasswordLink)
		private readonly passwordLinksRepository: Repository<PasswordLink>
	) {}

	@Cron(CronExpression.EVERY_DAY_AT_3AM)
	async deleteExpired(): Promise<void> {
		const { affected } = await this.passwordLinksRepository.delete({
			expiresAt: LessThan(new Date())
		});

		this.logger.log(`Deleted ${affected ?? 0} expired password links`);
	}
}
