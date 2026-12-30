import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";

import { HashingModule } from "../common/hashing/hashing.module";
import { MailModule } from "../mail/mail.module";
import { PasswordLinksModule } from "../password-links/password-links.module";
import { SecurityLogModule } from "../security-log/security-log.module";
import { UsersModule } from "../users/users.module";
import { AdminController } from "./admin.controller";
import { AdminErrorsFilter } from "./admin.errors";
import { AdminService } from "./admin.service";
import { GeneratePasswordService } from "./generate-password.service";
import { InitialAdminService } from "./initial-admin.service";

@Module({
	imports: [
		UsersModule,
		HashingModule,
		SecurityLogModule,
		PasswordLinksModule,
		MailModule
	],
	controllers: [AdminController],
	providers: [
		AdminService,
		GeneratePasswordService,
		InitialAdminService,
		{ provide: APP_FILTER, useClass: AdminErrorsFilter }
	]
})
export class AdminModule {}
