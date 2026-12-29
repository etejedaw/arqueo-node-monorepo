import {
	Controller,
	Get,
	Param,
	ParseIntPipe,
	ParseUUIDPipe
} from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import { Serialize } from "../common/decorators/serialize.decorator";
import { DebtsService } from "./debts.service";
import type { Creditor } from "./interfaces/creditor.interface";
import type { CreditorMonths } from "./interfaces/creditor-months.interface";
import type { Debt } from "./interfaces/debt.interface";
import { CreditorResponse } from "./responses/creditor.response";
import { CreditorMonthsResponse } from "./responses/creditor-months.response";
import { DebtResponse } from "./responses/debt.response";

@Controller("debts")
export class DebtsController {
	constructor(private readonly debtsService: DebtsService) {}

	@Auth("debts:read")
	@Serialize(CreditorResponse)
	@Get()
	async findCreditors(@CurrentUser() user: AuthUser): Promise<Creditor[]> {
		return await this.debtsService.findCreditors(user.id);
	}

	@Auth("debts:read")
	@Serialize(CreditorMonthsResponse)
	@Get(":creditorId")
	async findMonths(
		@CurrentUser() user: AuthUser,
		@Param("creditorId", ParseUUIDPipe) creditorId: string
	): Promise<CreditorMonths> {
		return await this.debtsService.findMonths(user.id, creditorId);
	}

	@Auth("debts:read")
	@Serialize(DebtResponse)
	@Get(":creditorId/:year/:month")
	async findOne(
		@CurrentUser() user: AuthUser,
		@Param("creditorId", ParseUUIDPipe) creditorId: string,
		@Param("year", ParseIntPipe) year: number,
		@Param("month", ParseIntPipe) month: number
	): Promise<Debt> {
		return await this.debtsService.findOne(
			user.id,
			creditorId,
			year,
			month
		);
	}
}
