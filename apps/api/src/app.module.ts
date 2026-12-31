import {
	ClassSerializerInterceptor,
	MiddlewareConsumer,
	Module,
	NestModule
} from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import {
	APP_FILTER,
	APP_GUARD,
	APP_INTERCEPTOR,
	APP_PIPE,
	Reflector
} from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { ServeStaticModule } from "@nestjs/serve-static";
import { ThrottlerModule } from "@nestjs/throttler";
import { TypeOrmModule } from "@nestjs/typeorm";

import { AdjustmentsModule } from "./adjustments/adjustments.module";
import { AdminModule } from "./admin/admin.module";
import { AuthModule } from "./auth/auth.module";
import { SessionsModule } from "./auth/sessions/sessions.module";
import { SessionsService } from "./auth/sessions/sessions.service";
import { readRefreshTokenCookie } from "./auth/utils/refresh-token-cookie";
import appConfig from "./common/config/app.config";
import authConfig from "./common/config/auth.config";
import corsConfig from "./common/config/cors.config";
import databaseConfig from "./common/config/database.config";
import webConfig from "./common/config/web.config";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";
import { ClientErrorLogMiddleware } from "./common/middleware/client-error-log.middleware";
import { JsonContentTypeMiddleware } from "./common/middleware/json-content-type.middleware";
import { RequestValidationPipe } from "./common/pipes/request-validation.pipe";
import { GlobalThrottlerGuard } from "./common/throttling/global-throttler.guard";
import { createThrottlerOptions } from "./common/throttling/throttler-options";
import { ContactSummariesModule } from "./contact-summaries/contact-summaries.module";
import { ContactsModule } from "./contacts/contacts.module";
import { EmailLogModule } from "./email-log/email-log.module";
import { MailModule } from "./mail/mail.module";
import { McpModule } from "./mcp/mcp.module";
import { MonthsModule } from "./months/months.module";
import { OauthModule } from "./oauth/oauth.module";
import { PeriodsModule } from "./periods/periods.module";
import { ReleasesModule } from "./releases/releases.module";
import { SectionNoticesModule } from "./section-notices/section-notices.module";
import { SectionsModule } from "./sections/sections.module";
import { SecurityLogModule } from "./security-log/security-log.module";
import { SummaryVersionsModule } from "./summary-versions/summary-versions.module";
import { TransactionsModule } from "./transactions/transactions.module";
import { UsersModule } from "./users/users.module";

@Module({
	imports: [
		ConfigModule.forRoot({
			load: [appConfig, authConfig, corsConfig, databaseConfig, webConfig]
		}),
		ScheduleModule.forRoot(),
		ThrottlerModule.forRootAsync({
			imports: [SessionsModule],
			inject: [SessionsService],
			useFactory: (sessionsService: SessionsService) =>
				createThrottlerOptions(async request => {
					const refreshToken = readRefreshTokenCookie(request);
					return refreshToken
						? await sessionsService.findOwnerId(refreshToken)
						: null;
				})
		}),
		TypeOrmModule.forRootAsync(databaseConfig.asProvider()),
		ServeStaticModule.forRootAsync(webConfig.asProvider()),
		UsersModule,
		AuthModule,
		AdminModule,
		PeriodsModule,
		SectionsModule,
		TransactionsModule,
		MonthsModule,
		ContactsModule,
		ContactSummariesModule,
		AdjustmentsModule,
		OauthModule,
		McpModule,
		MailModule,
		ReleasesModule,
		SectionNoticesModule,
		SecurityLogModule,
		EmailLogModule,
		SummaryVersionsModule
	],
	controllers: [],
	providers: [
		{ provide: APP_FILTER, useClass: AllExceptionsFilter },
		{ provide: APP_GUARD, useClass: GlobalThrottlerGuard },
		{ provide: APP_PIPE, useClass: RequestValidationPipe },
		{
			provide: APP_INTERCEPTOR,
			inject: [Reflector],
			useFactory: (reflector: Reflector) =>
				new ClassSerializerInterceptor(reflector, {
					excludeExtraneousValues: true
				})
		}
	]
})
export class AppModule implements NestModule {
	configure(consumer: MiddlewareConsumer): void {
		consumer
			.apply(ClientErrorLogMiddleware)
			.forRoutes("*path")
			.apply(JsonContentTypeMiddleware)
			.exclude("oauth/*path")
			.forRoutes("*path");
	}
}
