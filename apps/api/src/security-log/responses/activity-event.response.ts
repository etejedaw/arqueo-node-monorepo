import { Expose } from "class-transformer";

import type { ChangedField } from "../types/changed-field.type";
import type { SecurityEventType } from "../types/security-event-type.type";

export class ActivityEventResponse {
	@Expose() readonly id: string;
	@Expose() readonly type: SecurityEventType;
	@Expose() readonly createdAt: Date;
	@Expose() readonly ip: string | null;
	@Expose() readonly userAgent: string | null;
	@Expose() readonly appName: string | null;
	@Expose() readonly appHost: string | null;
	@Expose() readonly changedFields: ChangedField[] | null;
	@Expose() readonly byAdmin: boolean;
}
