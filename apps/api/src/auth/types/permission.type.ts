export type Resource =
	| "profile"
	| "users"
	| "periods"
	| "sections"
	| "transactions"
	| "contacts"
	| "contact-links"
	| "debts"
	| "adjustments"
	| "updates"
	| "activity"
	| "security-log";
export type Action = "create" | "read" | "update" | "delete" | "manage";
export type Permission = `${Resource}:${Action}`;
