export interface Connection {
	id: string;
	clientName: string;
	clientHost: string | null;
	scopes: string[];
	createdAt: Date;
	expiresAt: Date;
}
