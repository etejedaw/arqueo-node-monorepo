import { applyDecorators } from "@nestjs/common";
import { MaxLength, MinLength, ValidateBy } from "class-validator";

import {
	hasRequiredCharacters,
	PASSWORD_POLICY
} from "../passwords/password-policy";

export function PasswordPolicy(): PropertyDecorator {
	return applyDecorators(
		ValidateBy({
			name: "hasRequiredCharacters",
			validator: { validate: hasRequiredCharacters }
		}),
		MaxLength(PASSWORD_POLICY.maxLength),
		MinLength(PASSWORD_POLICY.minLength)
	);
}
