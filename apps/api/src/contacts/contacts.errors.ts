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

export class LinkedAccountNotFoundError extends DomainError {
	readonly code = "USER_NOT_FOUND";

	constructor(readonly userId: string) {
		super("The user does not exist");
	}
}

export class OwnAccountLinkError extends DomainError {
	readonly code = "CONTACT_LINK_TO_OWN_ACCOUNT";

	constructor() {
		super("A contact cannot be linked to the account of its owner");
	}
}

export class ContactAlreadyLinkedError extends DomainError {
	readonly code = "CONTACT_ALREADY_LINKED";

	constructor(readonly contactId: string) {
		super("The contact is already linked to another account");
	}
}

export class AccountAlreadyLinkedError extends DomainError {
	readonly code = "ACCOUNT_ALREADY_LINKED";

	constructor(readonly userId: string) {
		super("Another contact is already linked to that account");
	}
}

export const ContactsErrorsFilter = createErrorsFilter([
	[ContactNotFoundError, HttpStatus.NOT_FOUND],
	[ContactEmailAlreadyInUseError, HttpStatus.CONFLICT],
	[ContactStillActiveError, HttpStatus.CONFLICT],
	[ContactInUseError, HttpStatus.CONFLICT],
	[LinkedAccountNotFoundError, HttpStatus.NOT_FOUND],
	[OwnAccountLinkError, HttpStatus.CONFLICT],
	[ContactAlreadyLinkedError, HttpStatus.CONFLICT],
	[AccountAlreadyLinkedError, HttpStatus.CONFLICT]
]);
