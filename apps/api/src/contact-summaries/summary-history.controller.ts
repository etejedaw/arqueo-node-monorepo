import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseIntPipe,
	ParseUUIDPipe,
	Post
} from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import { Serialize } from "../common/decorators/serialize.decorator";
import { SummaryRevisionDto } from "./dto/summary-revision.dto";
import type { RegisteredPayment } from "./interfaces/registered-payment.interface";
import type { SavedSummary } from "./interfaces/saved-summary.interface";
import type { SummaryHistory } from "./interfaces/summary-history.interface";
import type { SummaryVersionRef } from "./interfaces/summary-version-ref.interface";
import { RegisteredPaymentResponse } from "./responses/registered-payment.response";
import { SavedSummaryResponse } from "./responses/saved-summary.response";
import { SummaryHistoryResponse } from "./responses/summary-history.response";
import { SummaryVersionRefResponse } from "./responses/summary-version-ref.response";
import { SummaryHistoryService } from "./summary-history.service";

@Controller("periods/:year/:month/contacts/:contactId/summary")
export class SummaryHistoryController {
	constructor(
		private readonly summaryHistoryService: SummaryHistoryService
	) {}

	@Auth("periods:read")
	@Serialize(SummaryHistoryResponse)
	@Get("history")
	async findHistory(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number,
		@Param("contactId", ParseUUIDPipe) contactId: string
	): Promise<SummaryHistory> {
		return await this.summaryHistoryService.findHistory(user.id, {
			year,
			month,
			contactId
		});
	}

	@Auth("periods:read")
	@Serialize(SavedSummaryResponse)
	@Get("versions/:number")
	async findVersion(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number,
		@Param("contactId", ParseUUIDPipe) contactId: string,
		@Param("number", ParseIntPipe) number: number
	): Promise<SavedSummary> {
		return await this.summaryHistoryService.findVersion(
			user.id,
			{ year, month, contactId },
			number
		);
	}

	@Auth("periods:update")
	@Serialize(SummaryVersionRefResponse)
	@Post("versions")
	async saveVersion(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number,
		@Param("contactId", ParseUUIDPipe) contactId: string,
		@Body() { revision }: SummaryRevisionDto
	): Promise<SummaryVersionRef> {
		return await this.summaryHistoryService.saveVersion(
			user.id,
			{ year, month, contactId },
			revision
		);
	}

	@Auth("periods:update")
	@Serialize(RegisteredPaymentResponse)
	@Post("payments")
	async pay(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number,
		@Param("contactId", ParseUUIDPipe) contactId: string,
		@Body() { revision }: SummaryRevisionDto
	): Promise<RegisteredPayment> {
		return await this.summaryHistoryService.pay(
			user.id,
			{ year, month, contactId },
			revision
		);
	}

	@Auth("periods:update")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Delete("payments/:paymentId")
	async undoPayment(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number,
		@Param("contactId", ParseUUIDPipe) contactId: string,
		@Param("paymentId", ParseUUIDPipe) paymentId: string
	): Promise<void> {
		await this.summaryHistoryService.undoPayment(
			user.id,
			{ year, month, contactId },
			paymentId
		);
	}
}
