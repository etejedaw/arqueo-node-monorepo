import { Type } from "class-transformer";
import { IsNotEmpty, ValidateNested } from "class-validator";

import { UpdateTransactionItemDto } from "../../transactions/dto/update-transaction-item.dto";
import { ItemTargetInputDto } from "./item-target-input.dto";

export class UpdateItemInputDto extends ItemTargetInputDto {
	@Type(() => UpdateTransactionItemDto)
	@ValidateNested()
	@IsNotEmpty()
	readonly changes: UpdateTransactionItemDto;
}
