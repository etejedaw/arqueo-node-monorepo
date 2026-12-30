import { HttpStatus } from "@nestjs/common";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";

export class UserEmailChangedError extends DomainError {
	readonly code = "USER_EMAIL_CHANGED";

	constructor(readonly userId: string) {
		super("The email of the user changed in the meantime. Try again");
	}
}

export const AdminErrorsFilter = createErrorsFilter([
	[UserEmailChangedError, HttpStatus.CONFLICT]
]);
