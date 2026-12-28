export interface OauthAccess {
	userId: string;
	clientId: string;
	scopes: string[];
	resource: string;
	expiresAt: number;
}
