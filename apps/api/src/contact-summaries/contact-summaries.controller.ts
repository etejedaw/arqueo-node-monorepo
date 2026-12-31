import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseIntPipe,
	ParseUUIDPipe,
	Post,
	UseGuards
} from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import { Serialize } from "../common/decorators/serialize.decorator";
import { RouteThrottlerGuard } from "../common/throttling/route-throttler.guard";
import {
	LOGIN_THROTTLER,
	PASSWORD_CHANGE_THROTTLER,
	PASSWORD_LINK_THROTTLER,
	REFRESH_THROTTLER
} from "../common/throttling/throttling.constants";
import { MailService } from "../mail/mail.service";
import { ContactSummariesService } from "./contact-summaries.service";
import { SendSummaryDto } from "./dto/send-summary.dto";
import { composeSummaryEmail } from "./helpers/compose-summary-email.helper";
import type { ContactSummaryWithPayment } from "./interfaces/contact-summary-with-payment.interface";
import type { EmailedContactSummary } from "./interfaces/emailed-contact-summary.interface";
import { ContactTotalResponse } from "./responses/contact-total.response";
import { EmailedContactSummaryResponse } from "./responses/emailed-contact-summary.response";
import { SummaryHistoryService } from "./summary-history.service";
import { renderSummaryEmail } from "./utils/render-summary-email";

@Controller("periods/:year/:month")
export class ContactSummariesController {
	constructor(
		private readonly contactSummariesService: ContactSummariesService,
		private readonly summaryHistoryService: SummaryHistoryService,
		private readonly mailService: MailService
	) {}

	@Auth("periods:read")
	@Serialize(ContactTotalResponse)
	@Get("contact-summaries")
	async findAll(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number
	): Promise<ContactSummaryWithPayment[]> {
		return await this.contactSummariesService.findAll(user.id, year, month);
	}

	@Auth("periods:read")
	@Serialize(EmailedContactSummaryResponse)
	@Get("contacts/:contactId/summary")
	async findOne(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number,
		@Param("contactId", ParseUUIDPipe) contactId: string
	): Promise<EmailedContactSummary> {
		return await this.contactSummariesService.findOneWithLastEmail(
			user.id,
			year,
			month,
			contactId
		);
	}

	@UseGuards(RouteThrottlerGuard)
	@SkipThrottle({
		[LOGIN_THROTTLER]: true,
		[REFRESH_THROTTLER]: true,
		[PASSWORD_CHANGE_THROTTLER]: true,
		[PASSWORD_LINK_THROTTLER]: true
	})
	@Auth("periods:read")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Post("contacts/:contactId/summary/email")
	async sendByEmail(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number,
		@Param("contactId", ParseUUIDPipe) contactId: string,
		@Body() { cc }: SendSummaryDto
	): Promise<void> {
		const sendable = await this.contactSummariesService.findOneToSend(
			user.id,
			year,
			month,
			contactId
		);
		const copies = cc ?? [];
		const email = composeSummaryEmail(
			sendable.summary,
			{ year, month },
			user.name
		);

		await this.mailService.send(sendable.to, {
			...renderSummaryEmail(email),
			cc: copies,
			replyTo: { name: user.name, address: user.email }
		});
		await this.summaryHistoryService.recordEmail(
			user.id,
			{ year, month },
			sendable,
			copies
		);
	}
}
