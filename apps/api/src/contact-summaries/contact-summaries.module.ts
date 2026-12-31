import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";

import { AdjustmentsModule } from "../adjustments/adjustments.module";
import { ContactsModule } from "../contacts/contacts.module";
import { EmailLogModule } from "../email-log/email-log.module";
import { MailModule } from "../mail/mail.module";
import { PeriodsModule } from "../periods/periods.module";
import { SectionNoticesModule } from "../section-notices/section-notices.module";
import { SectionsModule } from "../sections/sections.module";
import { SummaryVersionsModule } from "../summary-versions/summary-versions.module";
import { TransactionsModule } from "../transactions/transactions.module";
import { UsersModule } from "../users/users.module";
import { ContactSummariesController } from "./contact-summaries.controller";
import { ContactSummariesErrorsFilter } from "./contact-summaries.errors";
import { ContactSummariesService } from "./contact-summaries.service";
import { DebtsController } from "./debts.controller";
import { DebtsService } from "./debts.service";
import { SectionNoticesMailerService } from "./section-notices-mailer.service";
import { SummaryHistoryController } from "./summary-history.controller";
import { SummaryHistoryService } from "./summary-history.service";

@Module({
	imports: [
		PeriodsModule,
		ContactsModule,
		SectionsModule,
		TransactionsModule,
		AdjustmentsModule,
		UsersModule,
		MailModule,
		EmailLogModule,
		SectionNoticesModule,
		SummaryVersionsModule
	],
	controllers: [
		ContactSummariesController,
		DebtsController,
		SummaryHistoryController
	],
	providers: [
		ContactSummariesService,
		DebtsService,
		SectionNoticesMailerService,
		SummaryHistoryService,
		{ provide: APP_FILTER, useClass: ContactSummariesErrorsFilter }
	],
	exports: [ContactSummariesService]
})
export class ContactSummariesModule {}
