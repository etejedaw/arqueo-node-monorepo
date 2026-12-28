import { IsNotEmpty, IsUUID } from "class-validator";

import { CreateMonthDto } from "../../months/dto/create-month.dto";

export class DeleteAdjustmentInputDto extends CreateMonthDto {
	@IsUUID() @IsNotEmpty() readonly adjustmentId: string;
}
