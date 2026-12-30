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
import type { ContactSummary } from "./interfaces/contact-summary.interface";
import type { MonthContactSummary } from "./interfaces/month-contact-summary.interface";
import { ContactSummaryResponse } from "./responses/contact-summary.response";
import { ContactTotalResponse } from "./responses/contact-total.response";
import { renderSummaryEmail } from "./utils/render-summary-email";

@Controller("periods/:year/:month")
export class ContactSummariesController {
	constructor(
		private readonly contactSummariesService: ContactSummariesService,
		private readonly mailService: MailService
	) {}

	@Auth("periods:read")
	@Serialize(ContactTotalResponse)
	@Get("contact-summaries")
	async findAll(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number
	): Promise<ContactSummary[]> {
		return await this.contactSummariesService.findAll(user.id, year, month);
	}

	@Auth("periods:read")
	@Serialize(ContactSummaryResponse)
	@Get("contacts/:contactId/summary")
	async findOne(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number,
		@Param("contactId", ParseUUIDPipe) contactId: string
	): Promise<MonthContactSummary> {
		return await this.contactSummariesService.findOne(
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
		const { to, summary } =
			await this.contactSummariesService.findOneToSend(
				user.id,
				year,
				month,
				contactId
			);
		const email = composeSummaryEmail(summary, { year, month }, user.name);

		await this.mailService.send(to, {
			...renderSummaryEmail(email),
			cc: cc ?? [],
			replyTo: { name: user.name, address: user.email }
		});
	}
}
