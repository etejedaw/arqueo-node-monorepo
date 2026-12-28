import { IsNotEmpty, IsUUID } from "class-validator";

import { CreateMonthDto } from "../../months/dto/create-month.dto";

export class PaySectionInputDto extends CreateMonthDto {
	@IsUUID() @IsNotEmpty() readonly sectionId: string;
}
