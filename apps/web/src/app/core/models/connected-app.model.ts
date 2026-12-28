import { type ConnectionScope } from "./connection.model";

export interface ConnectedApp {
	id: string;
	clientName: string;
	clientHost: string | null;
	scopes: ConnectionScope[];
	createdAt: string;
	expiresAt: string;
}
