import { HttpStatus } from "@nestjs/common";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";

export class ContactNotFoundError extends DomainError {
	readonly code = "CONTACT_NOT_FOUND";

	constructor(readonly contactId: string) {
		super("The contact does not exist");
	}
}

export class ContactEmailAlreadyInUseError extends DomainError {
	readonly code = "CONTACT_EMAIL_ALREADY_IN_USE";

	constructor(readonly email: string) {
		super("Another contact already has that email");
	}
}

export class ContactStillActiveError extends DomainError {
	readonly code = "CONTACT_STILL_ACTIVE";

	constructor(readonly contactId: string) {
		super("The contact must be deactivated before deleting it");
	}
}

export class ContactInUseError extends DomainError {
	readonly code = "CONTACT_IN_USE";

	constructor(readonly contactId: string) {
		super("The contact is still used in some month");
	}
}

export class SharedContactWithoutEmailError extends DomainError {
	readonly code = "CONTACT_WITHOUT_EMAIL";

	constructor(readonly contactId: string) {
		super("The contact has no email");
	}
}

export const ContactsErrorsFilter = createErrorsFilter([
	[ContactNotFoundError, HttpStatus.NOT_FOUND],
	[ContactEmailAlreadyInUseError, HttpStatus.CONFLICT],
	[ContactStillActiveError, HttpStatus.CONFLICT],
	[ContactInUseError, HttpStatus.CONFLICT],
	[SharedContactWithoutEmailError, HttpStatus.CONFLICT]
]);
