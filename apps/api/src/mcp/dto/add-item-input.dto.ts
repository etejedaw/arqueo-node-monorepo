import { Type } from "class-transformer";
import { IsNotEmpty, ValidateNested } from "class-validator";

import { CreateTransactionItemDto } from "../../transactions/dto/create-transaction-item.dto";
import { TransactionTargetInputDto } from "./transaction-target-input.dto";

export class AddItemInputDto extends TransactionTargetInputDto {
	@Type(() => CreateTransactionItemDto)
	@ValidateNested()
	@IsNotEmpty()
	readonly item: CreateTransactionItemDto;
}
