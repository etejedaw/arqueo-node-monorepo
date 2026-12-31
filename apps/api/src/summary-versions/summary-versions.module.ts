import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";

import { SummaryPayment } from "./entities/summary-payment.entity";
import { SummaryVersion } from "./entities/summary-version.entity";
import { SummaryPaymentsService } from "./summary-payments.service";
import { SummaryVersionsErrorsFilter } from "./summary-versions.errors";
import { SummaryVersionsService } from "./summary-versions.service";

@Module({
	imports: [TypeOrmModule.forFeature([SummaryVersion, SummaryPayment])],
	providers: [
		SummaryVersionsService,
		SummaryPaymentsService,
		{ provide: APP_FILTER, useClass: SummaryVersionsErrorsFilter }
	],
	exports: [SummaryVersionsService, SummaryPaymentsService]
})
export class SummaryVersionsModule {}
