import { Inject, Injectable } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import type { Request, Response } from "express";
import type { InteractionResults } from "oidc-provider";
import { errors, Provider } from "oidc-provider";

import publicUrlConfig from "../common/config/public-url.config";
import { clientHostOf } from "./helpers/client-host.helper";
import type { ConnectionRequest } from "./interfaces/connection-request.interface";
import type { OauthAccess } from "./interfaces/oauth-access.interface";
import {
	FINANCES_WRITE_SCOPE,
	OAUTH_PROVIDER,
	OAUTH_SCOPES,
	OFFLINE_ACCESS_SCOPE
} from "./oauth.constants";
import { OauthInteractionNotFoundError } from "./oauth.errors";
import { OauthAccountsService } from "./oauth-accounts.service";
import type { OauthInteraction } from "./types/oauth-interaction.type";

@Injectable()
export class OauthService {
	constructor(
		@Inject(OAUTH_PROVIDER) private readonly provider: Provider,
		@Inject(publicUrlConfig.KEY)
		private readonly publicUrl: ConfigType<typeof publicUrlConfig>,
		private readonly accountsService: OauthAccountsService
	) {}

	async verifyAccessToken(token: string): Promise<OauthAccess | null> {
		const accessToken = await this.provider.AccessToken.find(token);
		if (!accessToken?.accountId || !accessToken.clientId) return null;
		if (typeof accessToken.aud !== "string" || !accessToken.exp)
			return null;
		if (
			!(await this.accountsService.canUse(
				accessToken.accountId,
				accessToken.iat
			))
		)
			return null;

		return {
			userId: accessToken.accountId,
			clientId: accessToken.clientId,
			scopes: [...accessToken.scopes],
			resource: accessToken.aud,
			expiresAt: accessToken.exp
		};
	}

	async describe(
		request: Request,
		response: Response
	): Promise<ConnectionRequest> {
		const interaction = await this.findInteraction(request, response);
		const clientId = String(interaction.params.client_id);
		const client = await this.provider.Client.find(clientId);
		if (!client) throw new OauthInteractionNotFoundError();

		return {
			clientName: client.clientName ?? clientId,
			clientHost: clientHostOf(clientId),
			redirectHost: new URL(String(interaction.params.redirect_uri)).host,
			scopes: requestedScopes(interaction)
		};
	}

	async approve(
		request: Request,
		response: Response,
		userId: string,
		allowWrite: boolean
	): Promise<string> {
		const interaction = await this.findInteraction(request, response);
		const grant = new this.provider.Grant({
			accountId: userId,
			clientId: String(interaction.params.client_id)
		});
		grant.addOIDCScope(OFFLINE_ACCESS_SCOPE);
		for (const scope of requestedScopes(interaction)) {
			if (scope === FINANCES_WRITE_SCOPE && !allowWrite)
				grant.rejectResourceScope(this.publicUrl.mcpUrl, scope);
			else grant.addResourceScope(this.publicUrl.mcpUrl, scope);
		}

		return await this.finish(request, response, {
			login: { accountId: userId, remember: false },
			consent: { grantId: await grant.save() }
		});
	}

	async deny(request: Request, response: Response): Promise<string> {
		await this.findInteraction(request, response);

		return await this.finish(request, response, {
			error: "access_denied",
			error_description: "The user denied the connection"
		});
	}

	private async finish(
		request: Request,
		response: Response,
		result: InteractionResults
	): Promise<string> {
		return await this.provider.interactionResult(
			request,
			response,
			result,
			{ mergeWithLastSubmission: false }
		);
	}

	private async findInteraction(
		request: Request,
		response: Response
	): Promise<OauthInteraction> {
		try {
			return await this.provider.interactionDetails(request, response);
		} catch (error) {
			if (error instanceof errors.SessionNotFound)
				throw new OauthInteractionNotFoundError();
			throw error;
		}
	}
}

function requestedScopes({ params }: OauthInteraction): string[] {
	const requested =
		typeof params.scope === "string" ? params.scope.split(" ") : [];

	return OAUTH_SCOPES.filter(scope => requested.includes(scope));
}
