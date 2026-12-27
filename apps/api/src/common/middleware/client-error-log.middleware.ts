import { Injectable, Logger, NestMiddleware } from "@nestjs/common";
import type { NextFunction, Response } from "express";

import { errorCodeOf } from "../filters/response-error-codes";
import type { MaybeAuthenticatedRequest } from "../throttling/maybe-authenticated-request.interface";
import { resolveClientIp } from "../throttling/resolve-client-ip";

const FIRST_CLIENT_ERROR_STATUS = 400;
const FIRST_SERVER_ERROR_STATUS = 500;

@Injectable()
export class ClientErrorLogMiddleware implements NestMiddleware {
	private readonly logger = new Logger(ClientErrorLogMiddleware.name);

	use(
		request: MaybeAuthenticatedRequest,
		response: Response,
		next: NextFunction
	): void {
		response.on("finish", () => {
			if (isClientError(response.statusCode))
				this.logger.warn(describeClientError(request, response));
		});

		next();
	}
}

function isClientError(statusCode: number): boolean {
	return (
		statusCode >= FIRST_CLIENT_ERROR_STATUS &&
		statusCode < FIRST_SERVER_ERROR_STATUS
	);
}

function describeClientError(
	request: MaybeAuthenticatedRequest,
	response: Response
): string {
	return [
		request.method,
		request.originalUrl,
		response.statusCode,
		errorCodeOf(response),
		request.user && `user=${request.user.id}`,
		`ip=${resolveClientIp(request)}`
	]
		.filter(part => part !== undefined)
		.join(" ");
}
