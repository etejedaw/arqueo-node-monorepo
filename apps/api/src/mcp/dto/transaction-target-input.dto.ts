import { IsNotEmpty, IsUUID } from "class-validator";

import { CreateMonthDto } from "../../months/dto/create-month.dto";

export class TransactionTargetInputDto extends CreateMonthDto {
	@IsUUID() @IsNotEmpty() readonly transactionId: string;
}
