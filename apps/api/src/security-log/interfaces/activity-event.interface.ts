import type { ChangedField } from "../types/changed-field.type";
import type { SecurityEventType } from "../types/security-event-type.type";

export interface ActivityEvent {
	id: string;
	type: SecurityEventType;
	createdAt: Date;
	ip: string | null;
	userAgent: string | null;
	appName: string | null;
	appHost: string | null;
	changedFields: ChangedField[] | null;
	byAdmin: boolean;
}
