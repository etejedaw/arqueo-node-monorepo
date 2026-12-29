export type SecurityEventType =
	| "login_succeeded"
	| "login_failed"
	| "login_locked"
	| "refresh_token_reused"
	| "password_changed"
	| "session_closed"
	| "other_sessions_closed"
	| "all_sessions_closed"
	| "app_connected"
	| "app_disconnected"
	| "user_created"
	| "user_updated"
	| "password_reset"
	| "user_deactivated"
	| "user_reactivated"
	| "user_deleted";

export type SecurityChangedField = "name" | "email" | "role";

export interface ActivityEvent {
	id: string;
	type: SecurityEventType;
	createdAt: string;
	ip: string | null;
	userAgent: string | null;
	appName: string | null;
	appHost: string | null;
	changedFields: SecurityChangedField[] | null;
	byAdmin: boolean;
}

export interface SecurityEventPerson {
	id: string;
	name: string;
	email: string;
}

export interface AuditedEvent extends ActivityEvent {
	email: string | null;
	account: SecurityEventPerson | null;
	accountDeleted: boolean;
	actor: SecurityEventPerson | null;
	actorDeleted: boolean;
}

export interface SecurityEventPage<T extends ActivityEvent = ActivityEvent> {
	events: T[];
	nextCursor: string | null;
}

export interface SecurityEventFilters {
	type: SecurityEventType | "";
	from: string;
	to: string;
}

export interface SecurityEventAccount extends SecurityEventPerson {
	deletedAt: string | null;
}
