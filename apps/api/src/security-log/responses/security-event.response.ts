import { Expose, Type } from "class-transformer";

import { ActivityEventResponse } from "./activity-event.response";
import { PersonResponse } from "./person.response";

export class SecurityEventResponse extends ActivityEventResponse {
	@Expose() readonly email: string | null;

	@Expose()
	@Type(() => PersonResponse)
	readonly account: PersonResponse | null;

	@Expose() readonly accountDeleted: boolean;

	@Expose()
	@Type(() => PersonResponse)
	readonly actor: PersonResponse | null;

	@Expose() readonly actorDeleted: boolean;
}
