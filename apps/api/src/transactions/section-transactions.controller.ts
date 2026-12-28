import {
	Body,
	Controller,
	HttpCode,
	HttpStatus,
	Param,
	ParseIntPipe,
	ParseUUIDPipe,
	Patch
} from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import { PeriodsService } from "../periods/periods.service";
import { PaySectionTransactionsDto } from "./dto/pay-section-transactions.dto";
import { TransactionsService } from "./transactions.service";

@Controller("periods/:year/:month/sections/:id/transactions")
export class SectionTransactionsController {
	constructor(
		private readonly transactionsService: TransactionsService,
		private readonly periodsService: PeriodsService
	) {}

	@Auth("transactions:update")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Patch()
	async payAll(
		@CurrentUser() user: AuthUser,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number,
		@Param("id", ParseUUIDPipe) id: string,
		@Body() _paySectionTransactionsDto: PaySectionTransactionsDto
	): Promise<void> {
		const period = await this.periodsService.findOne(user.id, year, month);
		await this.transactionsService.payAllInSection(period.id, id);
	}
}
