import { Type } from "class-transformer";
import { IsNotEmpty, ValidateNested } from "class-validator";

import { CreateAdjustmentDto } from "../../adjustments/dto/create-adjustment.dto";
import { CreateMonthDto } from "../../months/dto/create-month.dto";

export class CreateAdjustmentInputDto extends CreateMonthDto {
	@Type(() => CreateAdjustmentDto)
	@ValidateNested()
	@IsNotEmpty()
	readonly adjustment: CreateAdjustmentDto;
}
