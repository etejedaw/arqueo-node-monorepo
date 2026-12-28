import { Module } from "@nestjs/common";
import { ConfigModule, ConfigType } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { MailModule as NestMailModule, SmtpTransport } from "@nestjs/mail";

import mailConfig from "../common/config/mail.config";
import { DisabledMailTransport } from "./disabled-mail.transport";
import { MailErrorsFilter } from "./mail.errors";
import { MailService } from "./mail.service";

@Module({
	imports: [
		NestMailModule.forRootAsync({
			isGlobal: false,
			imports: [ConfigModule.forFeature(mailConfig)],
			inject: [mailConfig.KEY],
			useFactory: ({ from, smtp }: ConfigType<typeof mailConfig>) => ({
				from,
				transport: smtp
					? new SmtpTransport(smtp)
					: new DisabledMailTransport()
			})
		})
	],
	providers: [
		MailService,
		{ provide: APP_FILTER, useClass: MailErrorsFilter }
	],
	exports: [MailService]
})
export class MailModule {}
