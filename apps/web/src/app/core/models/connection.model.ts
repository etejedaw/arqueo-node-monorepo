export type ConnectionScope = "finances:read" | "finances:write";

export interface ConnectionRequest {
	clientName: string;
	clientHost: string | null;
	redirectHost: string;
	scopes: ConnectionScope[];
}

export interface ConnectionDecision {
	redirectTo: string;
}
