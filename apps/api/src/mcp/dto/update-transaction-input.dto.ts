import { IntersectionType } from "@nestjs/mapped-types";
import { Type } from "class-transformer";
import { IsNotEmpty, ValidateNested } from "class-validator";

import { SeriesScopeDto } from "../../transactions/dto/series-scope.dto";
import { UpdateTransactionDto } from "../../transactions/dto/update-transaction.dto";
import { TransactionTargetInputDto } from "./transaction-target-input.dto";

export class UpdateTransactionInputDto extends IntersectionType(
	TransactionTargetInputDto,
	SeriesScopeDto
) {
	@Type(() => UpdateTransactionDto)
	@ValidateNested()
	@IsNotEmpty()
	readonly changes: UpdateTransactionDto;
}
