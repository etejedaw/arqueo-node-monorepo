import { HttpStatus } from "@nestjs/common";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";

export class InvalidPasswordLinkError extends DomainError {
	readonly code = "INVALID_PASSWORD_LINK";

	constructor() {
		super("The link has expired or was already used. Request a new one");
	}
}

export const PasswordLinksErrorsFilter = createErrorsFilter([
	[InvalidPasswordLinkError, HttpStatus.BAD_REQUEST]
]);
