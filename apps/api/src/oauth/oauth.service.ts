import { Inject, Injectable } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import type { Request, Response } from "express";
import type { InteractionResults } from "oidc-provider";
import { errors, Provider } from "oidc-provider";
import { DataSource } from "typeorm";

import type { ClientOrigin } from "../common/client-origin/client-origin.interface";
import publicUrlConfig from "../common/config/public-url.config";
import type { ConnectedApp } from "../security-log/interfaces/connected-app.interface";
import { SecurityLogService } from "../security-log/security-log.service";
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
		private readonly accountsService: OauthAccountsService,
		private readonly securityLogService: SecurityLogService,
		private readonly dataSource: DataSource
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
		const { name, host } = await this.describeClient(interaction);

		return {
			clientName: name,
			clientHost: host,
			redirectHost: new URL(String(interaction.params.redirect_uri)).host,
			scopes: requestedScopes(interaction)
		};
	}

	async approve(
		request: Request,
		response: Response,
		userId: string,
		allowWrite: boolean,
		origin: ClientOrigin
	): Promise<string> {
		const interaction = await this.findInteraction(request, response);
		const app = await this.describeClient(interaction);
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

		const grantId = await grant.save();
		await this.dataSource.transaction(async manager => {
			await this.securityLogService.record(manager, {
				type: "app_connected",
				userId,
				actorId: userId,
				origin,
				app
			});
		});

		return await this.finish(request, response, {
			login: { accountId: userId, remember: false },
			consent: { grantId }
		});
	}

	async deny(request: Request, response: Response): Promise<string> {
		await this.findInteraction(request, response);

		return await this.finish(request, response, {
			error: "access_denied",
			error_description: "The user denied the connection"
		});
	}

	private async describeClient({
		params
	}: OauthInteraction): Promise<ConnectedApp> {
		const clientId = String(params.client_id);
		const client = await this.provider.Client.find(clientId);
		if (!client) throw new OauthInteractionNotFoundError();

		return {
			name: client.clientName ?? clientId,
			host: clientHostOf(clientId)
		};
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
