export const OAUTH_PROVIDER = Symbol("OAUTH_PROVIDER");

export const GRANT_MODEL = "Grant";
export const REFRESH_TOKEN_MODEL = "RefreshToken";
export const GRANTED_MODELS: readonly string[] = [
	"AccessToken",
	"AuthorizationCode",
	REFRESH_TOKEN_MODEL
];
export const RECORD_OWNER_ENTITY = "User";

export const FINANCES_READ_SCOPE = "finances:read";
export const FINANCES_WRITE_SCOPE = "finances:write";
export const OAUTH_SCOPES = [
	FINANCES_READ_SCOPE,
	FINANCES_WRITE_SCOPE
] as const;
export const OFFLINE_ACCESS_SCOPE = "offline_access";

export const OAUTH_PROVIDER_PATH = "/api/oauth/";

export const OAUTH_ROUTES = {
	authorization: `${OAUTH_PROVIDER_PATH}authorize`,
	token: `${OAUTH_PROVIDER_PATH}token`,
	revocation: `${OAUTH_PROVIDER_PATH}revoke`,
	jwks: `${OAUTH_PROVIDER_PATH}jwks`
} as const;

export const OAUTH_METADATA_PATH = ".well-known/oauth-authorization-server";
export const INTERACTIONS_PATH = "/api/v1/oauth/interactions";
export const CONSENT_PAGE_PATH = "/connect";
export const INVALID_INTERACTION_UID = "invalid";

export const SESSION_COOKIE = "arqueo_oauth_session";
export const INTERACTION_COOKIE = "arqueo_oauth_interaction";
export const RESUME_COOKIE = "arqueo_oauth_resume";

export const COOKIE_KEY_BYTES = 32;
export const SIGNING_KEY_BITS = 2048;

export const ACCESS_TOKEN_SECONDS = 15 * 60;
export const AUTHORIZATION_CODE_SECONDS = 60;
export const INTERACTION_SECONDS = 10 * 60;
export const CONNECTION_SECONDS = 30 * 24 * 60 * 60;

export const CLIENT_METADATA_DOCUMENT_VERSION = "draft-03";
export const EXPIRATION_SAFETY_MARGIN_MS = 60_000;
