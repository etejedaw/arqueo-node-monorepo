import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";

import { sessionsConfig } from "../../common/config/auth.config";
import { SecurityLogModule } from "../../security-log/security-log.module";
import { UsersModule } from "../../users/users.module";
import { RefreshToken } from "./entities/refresh-token.entity";
import { Session } from "./entities/session.entity";
import { ExpiredSessionsCleanupService } from "./expired-sessions-cleanup.service";
import { SessionsController } from "./sessions.controller";
import { SessionsErrorsFilter } from "./sessions.errors";
import { SessionsService } from "./sessions.service";

@Global()
@Module({
	imports: [
		TypeOrmModule.forFeature([RefreshToken, Session]),
		ConfigModule.forFeature(sessionsConfig),
		UsersModule,
		SecurityLogModule
	],
	controllers: [SessionsController],
	providers: [
		SessionsService,
		{ provide: APP_FILTER, useClass: SessionsErrorsFilter },
		ExpiredSessionsCleanupService
	],
	exports: [SessionsService]
})
export class SessionsModule {}
