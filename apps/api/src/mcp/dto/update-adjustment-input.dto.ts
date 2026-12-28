import { Type } from "class-transformer";
import { IsNotEmpty, IsUUID, ValidateNested } from "class-validator";

import { UpdateAdjustmentDto } from "../../adjustments/dto/update-adjustment.dto";
import { CreateMonthDto } from "../../months/dto/create-month.dto";

export class UpdateAdjustmentInputDto extends CreateMonthDto {
	@IsUUID() @IsNotEmpty() readonly adjustmentId: string;

	@Type(() => UpdateAdjustmentDto)
	@ValidateNested()
	@IsNotEmpty()
	readonly adjustment: UpdateAdjustmentDto;
}
