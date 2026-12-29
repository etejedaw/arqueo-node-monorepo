import { HttpStatus } from "@nestjs/common";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";

export class ContactSummaryOutOfRangeError extends DomainError {
	readonly code = "SUMMARY_OUT_OF_RANGE";

	constructor() {
		super("A total in the contact summary is out of the allowed range");
	}
}

export class ContactWithoutEmailError extends DomainError {
	readonly code = "CONTACT_WITHOUT_EMAIL";

	constructor() {
		super("The contact has no email");
	}
}

export class DebtNotFoundError extends DomainError {
	readonly code = "DEBT_NOT_FOUND";

	constructor() {
		super("There is nothing to show for that person or month");
	}
}

export const ContactSummariesErrorsFilter = createErrorsFilter([
	[ContactSummaryOutOfRangeError, HttpStatus.UNPROCESSABLE_ENTITY],
	[ContactWithoutEmailError, HttpStatus.CONFLICT],
	[DebtNotFoundError, HttpStatus.NOT_FOUND]
]);
