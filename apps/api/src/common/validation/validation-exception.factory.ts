import { UnprocessableEntityException } from "@nestjs/common";
import type { ValidationError } from "class-validator";

import type { FieldError } from "./field-error.interface";
import {
	DEFAULT_VALIDATION_MESSAGE,
	VALIDATION_MESSAGES
} from "./validation-messages";

export const VALIDATION_FAILED_MESSAGE = "Check the data you entered";

export function validationExceptionFactory(
	errors: ValidationError[]
): UnprocessableEntityException {
	return new UnprocessableEntityException({
		code: "VALIDATION_FAILED",
		message: VALIDATION_FAILED_MESSAGE,
		details: errors.flatMap(error => toFieldErrors(error))
	});
}

function toFieldErrors(error: ValidationError, parent = ""): FieldError[] {
	const field = `${parent}${error.property}`;
	if (error.children?.length)
		return error.children.flatMap(child =>
			toFieldErrors(child, `${field}.`)
		);

	const constraints = Object.keys(error.constraints ?? {});

	return [
		{
			field,
			messages: constraints.map(
				constraint =>
					VALIDATION_MESSAGES[constraint] ??
					DEFAULT_VALIDATION_MESSAGE
			)
		}
	];
}
