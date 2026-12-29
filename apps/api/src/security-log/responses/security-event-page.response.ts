import { Expose, Type } from "class-transformer";

import { SecurityEventResponse } from "./security-event.response";

export class SecurityEventPageResponse {
	@Expose()
	@Type(() => SecurityEventResponse)
	readonly events: SecurityEventResponse[];

	@Expose() readonly nextCursor: string | null;
}
