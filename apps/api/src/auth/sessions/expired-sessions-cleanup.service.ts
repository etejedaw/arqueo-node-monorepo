import { Inject, Injectable, Logger } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectRepository } from "@nestjs/typeorm";
import { LessThan, Repository } from "typeorm";

import { sessionsConfig } from "../../common/config/auth.config";
import { RefreshToken } from "./entities/refresh-token.entity";
import { Session } from "./entities/session.entity";
import { EXPIRATION_SAFETY_MARGIN_MS } from "./sessions.constants";

@Injectable()
export class ExpiredSessionsCleanupService {
	private readonly logger = new Logger(ExpiredSessionsCleanupService.name);

	constructor(
		@InjectRepository(RefreshToken)
		private readonly refreshTokensRepository: Repository<RefreshToken>,
		@InjectRepository(Session)
		private readonly sessionsRepository: Repository<Session>,
		@Inject(sessionsConfig.KEY)
		private readonly config: ConfigType<typeof sessionsConfig>
	) {}

	@Cron(CronExpression.EVERY_DAY_AT_3AM)
	async deleteExpiredRefreshTokens(): Promise<void> {
		const { affected } = await this.refreshTokensRepository.delete({
			expiresAt: LessThan(
				new Date(Date.now() - EXPIRATION_SAFETY_MARGIN_MS)
			)
		});

		this.logger.log(`Deleted ${affected ?? 0} expired refresh tokens`);
	}

	@Cron(CronExpression.EVERY_DAY_AT_3AM)
	async deleteEndedSessions(): Promise<void> {
		const endedBefore = Date.now() - EXPIRATION_SAFETY_MARGIN_MS;
		const { affected } = await this.sessionsRepository.delete([
			{ expiresAt: LessThan(new Date(endedBefore)) },
			{
				lastUsedAt: LessThan(
					new Date(endedBefore - this.config.refreshTokenLifetimeMs)
				)
			}
		]);

		this.logger.log(`Deleted ${affected ?? 0} ended sessions`);
	}
}
