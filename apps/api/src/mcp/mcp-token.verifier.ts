import type { AuthInfo } from "@modelcontextprotocol/server";
import { Injectable } from "@nestjs/common";
import type { McpTokenVerifier } from "@nestjs/mcp";

import { OauthService } from "../oauth/oauth.service";

@Injectable()
export class OauthTokenVerifier implements McpTokenVerifier {
	constructor(private readonly oauthService: OauthService) {}

	async verifyAccessToken(token: string): Promise<AuthInfo | null> {
		const access = await this.oauthService.verifyAccessToken(token);
		if (!access) return null;

		return {
			token,
			clientId: access.clientId,
			scopes: access.scopes,
			expiresAt: access.expiresAt,
			resource: new URL(access.resource),
			extra: { userId: access.userId }
		};
	}
}
