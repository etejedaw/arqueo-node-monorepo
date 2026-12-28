import { createHash, randomBytes } from "node:crypto";

import { getRepositoryToken } from "@nestjs/typeorm";
import type { Response } from "supertest";
import { Repository } from "typeorm";

import { OauthRecord } from "../../src/oauth/entities/oauth-record.entity";
import { api, testApp } from "./app.helper";

export const PUBLIC_ORIGIN = "https://arqueo.test";
export const MCP_RESOURCE = `${PUBLIC_ORIGIN}/api/mcp`;
export const CLIENT_ID = "https://assistant.test/client.json";
export const REDIRECT_URI = "https://assistant.test/callback";

export interface TokenSet {
	access_token: string;
	refresh_token: string;
	expires_in: number;
	token_type: string;
	scope: string;
}

export interface StartedConnection {
	cookies: CookieJar;
	verifier: string;
	interactionPath: string;
}

export class CookieJar {
	private readonly values = new Map<string, string>();

	keep(response: Response): void {
		const header = response.headers["set-cookie"] as unknown;
		for (const cookie of Array.isArray(header)
			? (header as string[])
			: []) {
			const [name, ...value] = cookie.split(";")[0].split("=");
			this.values.set(name, value.join("="));
		}
	}

	header(): string {
		return [...this.values]
			.map(([name, value]) => `${name}=${value}`)
			.join("; ");
	}
}

export function recordsRepository(): Repository<OauthRecord> {
	return testApp().get<Repository<OauthRecord>>(
		getRepositoryToken(OauthRecord)
	);
}

export async function registerClient(): Promise<void> {
	await recordsRepository().save({
		model: "Client",
		keyHash: createHash("sha256").update(CLIENT_ID).digest("hex"),
		payload: {
			client_id: CLIENT_ID,
			client_name: "Assistant",
			redirect_uris: [REDIRECT_URI],
			grant_types: ["authorization_code", "refresh_token"],
			response_types: ["code"],
			token_endpoint_auth_method: "none"
		}
	});
}

export function pathOf(url: string): string {
	const { pathname, search } = new URL(url, PUBLIC_ORIGIN);
	return `${pathname}${search}`;
}

export function authorizationQuery(
	verifier: string,
	overrides: Record<string, string> = {}
): Record<string, string> {
	return {
		response_type: "code",
		client_id: CLIENT_ID,
		redirect_uri: REDIRECT_URI,
		scope: "finances:read finances:write",
		state: "some-state",
		resource: MCP_RESOURCE,
		code_challenge: createHash("sha256")
			.update(verifier)
			.digest("base64url"),
		code_challenge_method: "S256",
		...overrides
	};
}

export async function startConnection(
	cookies = new CookieJar()
): Promise<StartedConnection> {
	const verifier = randomBytes(32).toString("base64url");
	const response = await api()
		.get("/api/oauth/authorize")
		.set("Cookie", cookies.header())
		.query(authorizationQuery(verifier));
	expect(response.status).toBe(303);
	cookies.keep(response);

	return {
		cookies,
		verifier,
		interactionPath: pathOf(response.headers.location)
	};
}

export async function decide(
	{ cookies, interactionPath }: StartedConnection,
	authorization: string,
	decision: "approve" | "deny",
	allowWrite = true
): Promise<URL> {
	const response = await api()
		.post(`${interactionPath}/${decision}`)
		.set("Authorization", authorization)
		.set("Cookie", cookies.header())
		.send(decision === "approve" ? { allowWrite } : undefined);
	expect(response.status).toBe(200);

	const resumed = await api()
		.get(pathOf((response.body as { redirectTo: string }).redirectTo))
		.set("Cookie", cookies.header());
	expect(resumed.status).toBe(303);
	cookies.keep(resumed);

	return new URL(resumed.headers.location);
}

export function exchangeCode(code: string, verifier: string) {
	return api().post("/api/oauth/token").type("form").send({
		grant_type: "authorization_code",
		client_id: CLIENT_ID,
		redirect_uri: REDIRECT_URI,
		code,
		code_verifier: verifier,
		resource: MCP_RESOURCE
	});
}

export function refreshConnection(refreshToken: string) {
	return api().post("/api/oauth/token").type("form").send({
		grant_type: "refresh_token",
		client_id: CLIENT_ID,
		refresh_token: refreshToken
	});
}

interface ConnectOptions {
	cookies?: CookieJar;
	allowWrite?: boolean;
}

export async function connectAssistant(
	authorization: string,
	{ cookies, allowWrite }: ConnectOptions = {}
): Promise<TokenSet> {
	const connection = await startConnection(cookies);
	const callback = await decide(
		connection,
		authorization,
		"approve",
		allowWrite
	);
	const response = await exchangeCode(
		callback.searchParams.get("code") ?? "",
		connection.verifier
	);
	expect(response.status).toBe(200);

	return response.body as TokenSet;
}
