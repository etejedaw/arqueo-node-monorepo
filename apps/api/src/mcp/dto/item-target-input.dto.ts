import { IsNotEmpty, IsUUID } from "class-validator";

import { TransactionTargetInputDto } from "./transaction-target-input.dto";

export class ItemTargetInputDto extends TransactionTargetInputDto {
	@IsUUID() @IsNotEmpty() readonly itemId: string;
}
