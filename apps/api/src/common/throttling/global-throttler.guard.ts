import { ExecutionContext, Injectable } from "@nestjs/common";
import { ThrottlerGuard, ThrottlerRequest } from "@nestjs/throttler";

import { GLOBAL_THROTTLER } from "./throttling.constants";

@Injectable()
export class GlobalThrottlerGuard extends ThrottlerGuard {
	protected override shouldSkip(context: ExecutionContext): Promise<boolean> {
		return Promise.resolve(context.getType() !== "http");
	}

	protected override async handleRequest(
		requestProps: ThrottlerRequest
	): Promise<boolean> {
		if (requestProps.throttler.name !== GLOBAL_THROTTLER) return true;

		return await super.handleRequest(requestProps);
	}
}
