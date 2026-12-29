import { Module } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { getRepositoryToken, TypeOrmModule } from "@nestjs/typeorm";
import type { Repository } from "typeorm";

import publicUrlConfig from "../common/config/public-url.config";
import { SecurityLogModule } from "../security-log/security-log.module";
import { UsersModule } from "../users/users.module";
import { OauthRecord } from "./entities/oauth-record.entity";
import { OAUTH_PROVIDER } from "./oauth.constants";
import { OauthController } from "./oauth.controller";
import { OauthErrorsFilter } from "./oauth.errors";
import { OauthService } from "./oauth.service";
import { OauthAccountsService } from "./oauth-accounts.service";
import { OauthConnectionsController } from "./oauth-connections.controller";
import { OauthConnectionsService } from "./oauth-connections.service";
import { OauthInteractionsController } from "./oauth-interactions.controller";
import { createOauthProvider } from "./oauth-provider.factory";
import { OauthRecordsCleanupService } from "./oauth-records-cleanup.service";

@Module({
	imports: [
		TypeOrmModule.forFeature([OauthRecord]),
		ConfigModule.forFeature(publicUrlConfig),
		UsersModule,
		SecurityLogModule
	],
	controllers: [
		OauthController,
		OauthInteractionsController,
		OauthConnectionsController
	],
	providers: [
		OauthAccountsService,
		OauthService,
		OauthRecordsCleanupService,
		{
			provide: OAUTH_PROVIDER,
			inject: [
				publicUrlConfig.KEY,
				getRepositoryToken(OauthRecord),
				OauthAccountsService
			],
			useFactory: (
				{ origin, mcpUrl }: ConfigType<typeof publicUrlConfig>,
				recordsRepository: Repository<OauthRecord>,
				accountsService: OauthAccountsService
			) =>
				createOauthProvider(
					origin,
					mcpUrl,
					recordsRepository,
					accountsService
				)
		},
		{ provide: APP_FILTER, useClass: OauthErrorsFilter },
		OauthConnectionsService
	],
	exports: [OauthService]
})
export class OauthModule {}
