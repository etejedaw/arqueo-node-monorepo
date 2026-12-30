import { IsEmail } from "class-validator";

import { ToLowerCase } from "../../common/decorators/to-lower-case.decorator";
import { Trim } from "../../common/decorators/trim.decorator";

export class ForgotPasswordDto {
	@Trim() @ToLowerCase() @IsEmail() readonly email: string;
}
