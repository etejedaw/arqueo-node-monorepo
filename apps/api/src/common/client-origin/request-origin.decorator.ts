import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

import { resolveClientIp } from "../throttling/resolve-client-ip";
import type { ClientOrigin } from "./client-origin.interface";

const USER_AGENT_MAX_LENGTH = 500;

export const RequestOrigin = createParamDecorator(
	(_data: unknown, context: ExecutionContext): ClientOrigin => {
		const request = context.switchToHttp().getRequest<Request>();

		return {
			ip: resolveClientIp(request),
			userAgent:
				request.headers["user-agent"]?.slice(
					0,
					USER_AGENT_MAX_LENGTH
				) || null
		};
	}
);
