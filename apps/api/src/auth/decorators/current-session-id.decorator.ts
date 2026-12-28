import { createParamDecorator, ExecutionContext } from "@nestjs/common";

import { AuthenticatedRequest } from "../interfaces/authenticated-request.interface";

export const CurrentSessionId = createParamDecorator(
	(_data: unknown, context: ExecutionContext): string =>
		context.switchToHttp().getRequest<AuthenticatedRequest>().sessionId
);
