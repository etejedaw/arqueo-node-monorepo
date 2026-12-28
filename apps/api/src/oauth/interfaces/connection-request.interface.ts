export interface ConnectionRequest {
	clientName: string;
	clientHost: string | null;
	redirectHost: string;
	scopes: string[];
}
