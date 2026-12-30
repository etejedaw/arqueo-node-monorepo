import type { SecurityEventType } from "./types/security-event-type.type";

export const PERSON_ENTITY = "User";

export const BUSINESS_TIME_ZONE = "America/Santiago";

export const DEFAULT_PAGE_SIZE = 30;
export const MAX_PAGE_SIZE = 100;

export const ANONYMOUS_EVENT_TYPES: readonly SecurityEventType[] = [
	"login_failed",
	"login_locked",
	"refresh_token_reused",
	"password_link_requested"
];

// Accepts a day like 2026-12-29, and not the year 0000, which Postgres rejects.
export const CALENDAR_DAY_PATTERN = /^(?!0000)\d{4}-\d{2}-\d{2}$/;
