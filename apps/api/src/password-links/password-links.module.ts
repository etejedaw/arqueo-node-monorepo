import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";

import publicUrlConfig from "../common/config/public-url.config";
import { PasswordLink } from "./entities/password-link.entity";
import { ExpiredPasswordLinksCleanupService } from "./expired-password-links-cleanup.service";
import { PasswordLinksErrorsFilter } from "./password-links.errors";
import { PasswordLinksService } from "./password-links.service";

@Module({
	imports: [
		TypeOrmModule.forFeature([PasswordLink]),
		ConfigModule.forFeature(publicUrlConfig)
	],
	providers: [
		PasswordLinksService,
		ExpiredPasswordLinksCleanupService,
		{ provide: APP_FILTER, useClass: PasswordLinksErrorsFilter }
	],
	exports: [PasswordLinksService]
})
export class PasswordLinksModule {}
