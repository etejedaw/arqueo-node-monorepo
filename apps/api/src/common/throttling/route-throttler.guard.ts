import { ExecutionContext, Injectable } from "@nestjs/common";
import {
	ThrottlerGuard,
	ThrottlerLimitDetail,
	ThrottlerRequest
} from "@nestjs/throttler";

import { GLOBAL_THROTTLER } from "./throttling.constants";

const RETRY_AFTER_HEADER = "Retry-After";

@Injectable()
export class RouteThrottlerGuard extends ThrottlerGuard {
	protected override async handleRequest(
		requestProps: ThrottlerRequest
	): Promise<boolean> {
		if (requestProps.throttler.name === GLOBAL_THROTTLER) return true;

		return await super.handleRequest(requestProps);
	}

	protected override async throwThrottlingException(
		context: ExecutionContext,
		throttlerLimitDetail: ThrottlerLimitDetail
	): Promise<void> {
		const { res } = this.getRequestResponse(context);
		this.setResponseHeader(
			res,
			RETRY_AFTER_HEADER,
			throttlerLimitDetail.timeToBlockExpire
		);
		await super.throwThrottlingException(context, throttlerLimitDetail);
	}
}
