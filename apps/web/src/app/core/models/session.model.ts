export interface UserSession {
	id: string;
	userAgent: string | null;
	createdAt: string;
	lastUsedAt: string;
	isCurrent: boolean;
}

export type SessionScope = "others" | "all";
