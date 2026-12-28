import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

const USER_AGENT_MAX_LENGTH = 500;

export const UserAgent = createParamDecorator(
	(_data: unknown, context: ExecutionContext): string | null =>
		context
			.switchToHttp()
			.getRequest<Request>()
			.headers["user-agent"]?.slice(0, USER_AGENT_MAX_LENGTH) || null
);
