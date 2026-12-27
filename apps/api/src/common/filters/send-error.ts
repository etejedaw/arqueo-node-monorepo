import type { ArgumentsHost } from "@nestjs/common";
import type { Response } from "express";

import type { ErrorResponse } from "../errors/error-response.interface";
import { rememberErrorCode } from "./response-error-codes";

export function sendError(host: ArgumentsHost, body: ErrorResponse): void {
	const response = host.switchToHttp().getResponse<Response>();
	rememberErrorCode(response, body.code);
	response.status(body.statusCode).json(body);
}
