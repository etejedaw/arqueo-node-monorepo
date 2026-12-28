import { HttpStatus } from "@nestjs/common";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";

export class MailDisabledError extends DomainError {
	readonly code = "MAIL_DISABLED";

	constructor() {
		super("Email delivery is not set up on this instance");
	}
}

export class MailSendError extends DomainError {
	readonly code = "MAIL_SEND_ERROR";

	constructor() {
		super("The email could not be sent. Try again later");
	}
}

export const MailErrorsFilter = createErrorsFilter([
	[MailDisabledError, HttpStatus.SERVICE_UNAVAILABLE],
	[MailSendError, HttpStatus.BAD_GATEWAY]
]);
