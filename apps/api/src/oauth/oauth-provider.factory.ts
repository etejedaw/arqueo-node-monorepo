import { generateKeyPairSync, randomBytes } from "node:crypto";

import type { Configuration, JWK } from "oidc-provider";
import { errors, Provider } from "oidc-provider";
import type { Repository } from "typeorm";

import { OauthRecordAdapter } from "./adapters/oauth-record.adapter";
import type { OauthRecord } from "./entities/oauth-record.entity";
import {
	ACCESS_TOKEN_SECONDS,
	AUTHORIZATION_CODE_SECONDS,
	CLIENT_METADATA_DOCUMENT_VERSION,
	CONNECTION_SECONDS,
	CONSENT_PAGE_PATH,
	COOKIE_KEY_BYTES,
	INTERACTION_COOKIE,
	INTERACTION_SECONDS,
	INTERACTIONS_PATH,
	INVALID_INTERACTION_UID,
	OAUTH_ROUTES,
	OAUTH_SCOPES,
	OFFLINE_ACCESS_SCOPE,
	RESUME_COOKIE,
	SESSION_COOKIE,
	SIGNING_KEY_BITS
} from "./oauth.constants";
import type { OauthAccountsService } from "./oauth-accounts.service";

export function createOauthProvider(
	origin: string,
	mcpUrl: string,
	recordsRepository: Repository<OauthRecord>,
	accountsService: OauthAccountsService
): Provider {
	const provider = new Provider(origin, {
		adapter: model => new OauthRecordAdapter(model, recordsRepository),
		routes: OAUTH_ROUTES,
		scopes: [OFFLINE_ACCESS_SCOPE],
		responseTypes: ["code"],
		clientAuthMethods: ["none"],
		pkce: { required: () => true },
		jwks: { keys: [generateSigningKey()] },
		cookies: {
			keys: [randomBytes(COOKIE_KEY_BYTES).toString("base64url")],
			names: {
				session: SESSION_COOKIE,
				interaction: INTERACTION_COOKIE,
				resume: RESUME_COOKIE
			}
		},
		ttl: {
			AccessToken: ACCESS_TOKEN_SECONDS,
			AuthorizationCode: AUTHORIZATION_CODE_SECONDS,
			Grant: CONNECTION_SECONDS,
			Interaction: INTERACTION_SECONDS,
			RefreshToken: ({ oidc }) =>
				oidc.entities.RotatedRefreshToken?.remainingTTL ??
				CONNECTION_SECONDS,
			Session: INTERACTION_SECONDS
		},
		issueRefreshToken: (_ctx, client) =>
			client.grantTypeAllowed("refresh_token"),
		expiresWithSession: () => false,
		rotateRefreshToken: true,
		findAccount: async (_ctx, userId, token) => {
			if (!(await accountsService.canUse(userId, token?.iat)))
				return undefined;

			return { accountId: userId, claims: () => ({ sub: userId }) };
		},
		interactions: {
			url: (_ctx, { uid }) => `${INTERACTIONS_PATH}/${uid}`
		},
		renderError: ctx => {
			ctx.redirect(`${CONSENT_PAGE_PATH}/${INVALID_INTERACTION_UID}`);
		},
		features: {
			clientIdMetadataDocument: {
				enabled: true,
				ack: CLIENT_METADATA_DOCUMENT_VERSION
			},
			devInteractions: { enabled: false },
			resourceIndicators: {
				enabled: true,
				defaultResource: () => mcpUrl,
				getResourceServerInfo: (_ctx, resource) => {
					if (resource !== mcpUrl) throw new errors.InvalidTarget();

					return {
						scope: OAUTH_SCOPES.join(" "),
						accessTokenFormat: "opaque"
					};
				}
			},
			revocation: {
				enabled: true,
				allowedPolicy: (_ctx, client, token) =>
					token.clientId === client.clientId
			},
			rpInitiatedLogout: { enabled: false },
			userinfo: { enabled: false }
		}
	} satisfies Configuration);
	provider.proxy = true;

	return provider;
}

function generateSigningKey(): JWK {
	const { privateKey } = generateKeyPairSync("rsa", {
		modulusLength: SIGNING_KEY_BITS
	});

	return privateKey.export({ format: "jwk" });
}
