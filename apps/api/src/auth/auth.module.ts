import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";

import authConfig from "../common/config/auth.config";
import { HashingModule } from "../common/hashing/hashing.module";
import { MailModule } from "../mail/mail.module";
import { PasswordLinksModule } from "../password-links/password-links.module";
import { SecurityLogModule } from "../security-log/security-log.module";
import { UsersModule } from "../users/users.module";
import { AuthController } from "./auth.controller";
import { AuthErrorsFilter, LoginLockedErrorFilter } from "./auth.errors";
import { AuthService } from "./auth.service";
import { LockoutsModule } from "./lockouts/lockouts.module";
import { PasswordController } from "./password.controller";
import { PasswordRecoveryController } from "./password-recovery.controller";
import { PasswordRecoveryService } from "./password-recovery.service";
import { SessionsModule } from "./sessions/sessions.module";

@Module({
	imports: [
		UsersModule,
		HashingModule,
		JwtModule.registerAsync({ ...authConfig.asProvider(), global: true }),
		SessionsModule,
		LockoutsModule,
		SecurityLogModule,
		PasswordLinksModule,
		MailModule
	],
	controllers: [
		AuthController,
		PasswordController,
		PasswordRecoveryController
	],
	providers: [
		AuthService,
		PasswordRecoveryService,
		{ provide: APP_FILTER, useClass: AuthErrorsFilter },
		{ provide: APP_FILTER, useClass: LoginLockedErrorFilter }
	],
	exports: [AuthService]
})
export class AuthModule {}
