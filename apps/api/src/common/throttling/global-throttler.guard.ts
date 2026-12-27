import { Injectable } from "@nestjs/common";
import { ThrottlerGuard, ThrottlerRequest } from "@nestjs/throttler";

import { GLOBAL_THROTTLER } from "./throttling.constants";

@Injectable()
export class GlobalThrottlerGuard extends ThrottlerGuard {
	protected override async handleRequest(
		requestProps: ThrottlerRequest
	): Promise<boolean> {
		if (requestProps.throttler.name !== GLOBAL_THROTTLER) return true;

		return await super.handleRequest(requestProps);
	}
}
