import { Type } from "class-transformer";
import { IsNotEmpty, ValidateNested } from "class-validator";

import { CreateContactDto } from "../../contacts/dto/create-contact.dto";

export class CreateContactInputDto {
	@Type(() => CreateContactDto)
	@ValidateNested()
	@IsNotEmpty()
	readonly contact: CreateContactDto;
}
