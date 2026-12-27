import {
	ArgumentsHost,
	Catch,
	ExceptionFilter,
	HttpStatus
} from "@nestjs/common";
import type { Response } from "express";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";
import { sendError } from "../common/filters/send-error";
import { MS_PER_SECOND } from "./auth.constants";

export class InvalidCredentialsError extends DomainError {
	readonly code = "INVALID_CREDENTIALS";

	constructor() {
		super("The email or password is incorrect");
	}
}

export class LoginLockedError extends DomainError {
	readonly code = "TOO_MANY_REQUESTS";

	constructor(readonly lockedUntil: Date | null) {
		super("Too many attempts. Wait a moment and try again");
	}
}

export const AuthErrorsFilter = createErrorsFilter([
	[InvalidCredentialsError, HttpStatus.UNAUTHORIZED]
]);

@Catch(LoginLockedError)
export class LoginLockedErrorFilter implements ExceptionFilter<LoginLockedError> {
	catch(error: LoginLockedError, host: ArgumentsHost): void {
		if (error.lockedUntil)
			host.switchToHttp()
				.getResponse<Response>()
				.setHeader(
					"Retry-After",
					String(secondsUntil(error.lockedUntil, new Date()))
				);

		sendError(host, {
			statusCode: HttpStatus.TOO_MANY_REQUESTS,
			code: error.code,
			message: error.message
		});
	}
}

function secondsUntil(date: Date, now: Date): number {
	return Math.max(
		1,
		Math.ceil((date.getTime() - now.getTime()) / MS_PER_SECOND)
	);
}
