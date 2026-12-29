import { IsNotEmpty, IsUUID } from "class-validator";

export class LinkContactDto {
	@IsUUID() @IsNotEmpty() readonly userId: string;
}
