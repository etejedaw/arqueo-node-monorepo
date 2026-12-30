export const SECURITY_EVENT_TYPES = [
	"login_succeeded",
	"login_failed",
	"login_locked",
	"refresh_token_reused",
	"password_changed",
	"password_link_requested",
	"password_recovered",
	"session_closed",
	"other_sessions_closed",
	"all_sessions_closed",
	"app_connected",
	"app_disconnected",
	"user_created",
	"user_updated",
	"password_reset",
	"user_deactivated",
	"user_reactivated",
	"user_deleted"
] as const;

export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];
