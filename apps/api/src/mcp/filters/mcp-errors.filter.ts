import type { CallToolResult } from "@modelcontextprotocol/server";
import { Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";

import { DomainError } from "../../common/errors/domain.error";
import type { ErrorBody } from "../../common/errors/error-response.interface";
import { toLoggableError } from "../../common/filters/to-loggable-error";

const INTERNAL_ERROR: ErrorBody = {
	code: "INTERNAL_ERROR",
	message: "An unexpected error occurred. Please try again later"
};

@Catch()
export class McpErrorsFilter implements ExceptionFilter {
	private readonly logger = new Logger(McpErrorsFilter.name);

	catch(exception: unknown): CallToolResult {
		return {
			isError: true,
			content: [
				{ type: "text", text: JSON.stringify(this.toBody(exception)) }
			]
		};
	}

	private toBody(exception: unknown): ErrorBody {
		if (exception instanceof DomainError) {
			const { code, message, details } = exception;
			return { code, message, ...(details && { details }) };
		}
		if (exception instanceof HttpException && exception.getStatus() < 500) {
			const response = exception.getResponse();
			return isErrorBody(response)
				? response
				: { code: "BAD_REQUEST", message: exception.message };
		}

		const { name, message, stack } = toLoggableError(exception);
		this.logger.error(`${name}: ${message}`, stack);
		return INTERNAL_ERROR;
	}
}

function isErrorBody(response: string | object): response is ErrorBody {
	return (
		typeof response === "object" &&
		"code" in response &&
		typeof response.code === "string"
	);
}
