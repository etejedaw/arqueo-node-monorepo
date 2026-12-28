import { HttpStatus } from "@nestjs/common";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";

export class OauthInteractionNotFoundError extends DomainError {
	readonly code = "OAUTH_INTERACTION_NOT_FOUND";

	constructor() {
		super("The connection request has expired or is not valid");
	}
}

export class OauthConnectionNotFoundError extends DomainError {
	readonly code = "OAUTH_CONNECTION_NOT_FOUND";

	constructor(readonly connectionId: string) {
		super("The connection does not exist");
	}
}

export const OauthErrorsFilter = createErrorsFilter([
	[OauthInteractionNotFoundError, HttpStatus.NOT_FOUND],
	[OauthConnectionNotFoundError, HttpStatus.NOT_FOUND]
]);
