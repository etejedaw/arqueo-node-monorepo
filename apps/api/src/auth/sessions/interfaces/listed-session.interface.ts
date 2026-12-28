export interface ListedSession {
	id: string;
	userAgent: string | null;
	createdAt: Date;
	lastUsedAt: Date;
	isCurrent: boolean;
}
