import {
	IsEmail,
	IsNotEmpty,
	IsOptional,
	IsString,
	Matches,
	MaxLength
} from "class-validator";

import { ToLowerCase } from "../../common/decorators/to-lower-case.decorator";
import { Trim } from "../../common/decorators/trim.decorator";
import { MAX_CONTACT_TEXT_LENGTH } from "../contacts.constants";

export class CreateContactDto {
	@Trim()
	@Matches(/[\p{L}\p{N}]/u)
	@MaxLength(MAX_CONTACT_TEXT_LENGTH)
	@IsString()
	@IsNotEmpty()
	readonly name: string;

	@Trim()
	@Matches(/[\p{L}\p{N}]/u)
	@MaxLength(MAX_CONTACT_TEXT_LENGTH)
	@IsString()
	@IsNotEmpty()
	@IsOptional()
	readonly alias?: string | null;

	@Trim()
	@ToLowerCase()
	@IsEmail()
	@IsOptional()
	readonly email?: string | null;
}
