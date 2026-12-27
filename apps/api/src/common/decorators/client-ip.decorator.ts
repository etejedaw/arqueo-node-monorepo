import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

import { resolveClientIp } from "../throttling/resolve-client-ip";

export const ClientIp = createParamDecorator(
	(_data: unknown, context: ExecutionContext): string =>
		resolveClientIp(context.switchToHttp().getRequest<Request>())
);
