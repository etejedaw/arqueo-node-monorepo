import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectRepository } from "@nestjs/typeorm";
import { LessThan, Repository } from "typeorm";

import { OauthRecord } from "./entities/oauth-record.entity";
import { EXPIRATION_SAFETY_MARGIN_MS } from "./oauth.constants";

@Injectable()
export class OauthRecordsCleanupService {
	private readonly logger = new Logger(OauthRecordsCleanupService.name);

	constructor(
		@InjectRepository(OauthRecord)
		private readonly recordsRepository: Repository<OauthRecord>
	) {}

	@Cron(CronExpression.EVERY_DAY_AT_3AM)
	async deleteExpiredRecords(): Promise<void> {
		const { affected } = await this.recordsRepository.delete({
			expiresAt: LessThan(
				new Date(Date.now() - EXPIRATION_SAFETY_MARGIN_MS)
			)
		});

		this.logger.log(`Deleted ${affected ?? 0} expired OAuth records`);
	}
}
