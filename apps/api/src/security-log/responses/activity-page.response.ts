import { Expose, Type } from "class-transformer";

import { ActivityEventResponse } from "./activity-event.response";

export class ActivityPageResponse {
	@Expose()
	@Type(() => ActivityEventResponse)
	readonly events: ActivityEventResponse[];

	@Expose() readonly nextCursor: string | null;
}
