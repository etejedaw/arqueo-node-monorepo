import {
	createParamDecorator,
	ExecutionContext,
	UnauthorizedException
} from "@nestjs/common";
import { McpExecutionContext } from "@nestjs/mcp";

import type { McpUser } from "../interfaces/mcp-user.interface";

export const CurrentMcpUser = createParamDecorator(
	(_data: unknown, context: ExecutionContext): McpUser => {
		const userId =
			McpExecutionContext.create(context).getAuthInfo()?.extra?.userId;
		if (typeof userId !== "string") throw new UnauthorizedException();

		return { id: userId };
	}
);
