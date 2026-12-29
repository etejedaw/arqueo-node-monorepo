import { HttpStatus } from "@nestjs/common";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";
import type { FieldError } from "../common/validation/field-error.interface";
import { VALIDATION_FAILED_MESSAGE } from "../common/validation/validation-exception.factory";

export class UserNotFoundError extends DomainError {
	readonly code = "USER_NOT_FOUND";

	constructor(readonly userId: string) {
		super("The user does not exist");
	}
}

export class EmailAlreadyInUseError extends DomainError {
	readonly code = "EMAIL_ALREADY_IN_USE";

	constructor(readonly email: string) {
		super("A user with that email already exists");
	}
}

export class LastAdminError extends DomainError {
	readonly code = "LAST_ADMIN";

	constructor(readonly userId: string) {
		super("The instance cannot be left without an active administrator");
	}
}

export class CurrentPasswordIncorrectError extends DomainError {
	readonly code = "CURRENT_PASSWORD_INCORRECT";

	constructor() {
		super("The current password is incorrect");
	}
}

export class PersonalPasswordError extends DomainError {
	readonly code = "VALIDATION_FAILED";
	readonly details: FieldError[] = [
		{
			field: "password",
			messages: ["Cannot contain your name or your email"]
		}
	];

	constructor() {
		super(VALIDATION_FAILED_MESSAGE);
	}
}

export const UsersErrorsFilter = createErrorsFilter([
	[UserNotFoundError, HttpStatus.NOT_FOUND],
	[CurrentPasswordIncorrectError, HttpStatus.BAD_REQUEST],
	[PersonalPasswordError, HttpStatus.UNPROCESSABLE_ENTITY],
	[EmailAlreadyInUseError, HttpStatus.CONFLICT],
	[LastAdminError, HttpStatus.CONFLICT]
]);
