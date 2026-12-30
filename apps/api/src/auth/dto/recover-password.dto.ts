import { IsNotEmpty, IsString } from "class-validator";

import { PasswordPolicy } from "../../common/decorators/password-policy.decorator";

export class RecoverPasswordDto {
	@IsString() @IsNotEmpty() readonly token: string;

	@PasswordPolicy()
	@IsString()
	@IsNotEmpty()
	readonly password: string;
}
