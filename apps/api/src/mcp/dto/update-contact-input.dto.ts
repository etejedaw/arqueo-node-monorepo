import { Type } from "class-transformer";
import { IsNotEmpty, IsUUID, ValidateNested } from "class-validator";

import { UpdateContactDto } from "../../contacts/dto/update-contact.dto";

export class UpdateContactInputDto {
	@IsUUID() @IsNotEmpty() readonly contactId: string;

	@Type(() => UpdateContactDto)
	@ValidateNested()
	@IsNotEmpty()
	readonly contact: UpdateContactDto;
}
