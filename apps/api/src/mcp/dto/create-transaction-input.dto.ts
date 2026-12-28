import { IntersectionType } from "@nestjs/mapped-types";
import { Type } from "class-transformer";
import { IsNotEmpty, ValidateNested } from "class-validator";

import { CreateMonthDto } from "../../months/dto/create-month.dto";
import { CreateTransactionDto } from "../../transactions/dto/create-transaction.dto";
import { SeriesScopeDto } from "../../transactions/dto/series-scope.dto";

export class CreateTransactionInputDto extends IntersectionType(
	CreateMonthDto,
	SeriesScopeDto
) {
	@Type(() => CreateTransactionDto)
	@ValidateNested()
	@IsNotEmpty()
	readonly transaction: CreateTransactionDto;
}
