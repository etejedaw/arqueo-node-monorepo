import { IsNotEmpty, IsString } from "class-validator";

import { PasswordPolicy } from "../../common/decorators/password-policy.decorator";

export class ChangePasswordDto {
	@IsString() @IsNotEmpty() readonly currentPassword: string;

	@PasswordPolicy()
	@IsString()
	@IsNotEmpty()
	readonly password: string;
}
