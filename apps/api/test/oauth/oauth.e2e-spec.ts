import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

import { Provider } from "oidc-provider";

import { OAUTH_PROVIDER } from "../../src/oauth/oauth.constants";
import { api, testApp, useTestApp } from "../helpers/app.helper";
import {
	bearer,
	createUserWithSession,
	signAccessToken
} from "../helpers/auth.helper";
import { usersRepository } from "../helpers/factories.helper";
import { expectError, expectValidationError } from "../helpers/http.helper";
import {
	authorizationQuery,
	CLIENT_ID,
	connectAssistant,
	CookieJar,
	decide,
	exchangeCode,
	MCP_RESOURCE,
	PUBLIC_ORIGIN,
	recordsRepository,
	refreshConnection,
	registerClient,
	startConnection
} from "../helpers/oauth.helper";

const PROFILE_PATH = "/api/v1/users/me";

useTestApp();

beforeEach(async () => {
	await registerClient();
});

async function mcpStatus(accessToken: string): Promise<number> {
	const response = await api()
		.post("/api/mcp")
		.set("Authorization", bearer(accessToken))
		.set("Accept", "application/json, text/event-stream")
		.send({ jsonrpc: "2.0", id: 1, method: "tools/list" });

	return response.status;
}

describe("GET /.well-known/oauth-authorization-server", () => {
	it("publishes the endpoints on the public origin, whatever host the client sends", async () => {
		const response = await api()
			.get("/.well-known/oauth-authorization-server")
			.set("X-Forwarded-Host", "attacker.test");

		expect(response.status).toBe(200);
		expect(response.body).toMatchObject({
			issuer: PUBLIC_ORIGIN,
			authorization_endpoint: `${PUBLIC_ORIGIN}/api/oauth/authorize`,
			token_endpoint: `${PUBLIC_ORIGIN}/api/oauth/token`,
			revocation_endpoint: `${PUBLIC_ORIGIN}/api/oauth/revoke`,
			response_types_supported: ["code"],
			code_challenge_methods_supported: ["S256"],
			token_endpoint_auth_methods_supported: ["none"],
			client_id_metadata_document_supported: true
		});
	});
});

describe("GET /api/oauth/authorize", () => {
	it("sends the browser to the consent page", async () => {
		const { interactionPath, cookies } = await startConnection();

		const response = await api()
			.get(interactionPath)
			.set("Cookie", cookies.header());

		expect(response.status).toBe(303);
		expect(response.headers.location).toMatch(/^\/connect\/[\w-]+$/);
	});

	it("does not reach an internal address when it reads the data of a client", async () => {
		const answer = jest.fn((_request, response: ServerResponse) => {
			response.end("{}");
		});
		const internalServer = createServer(answer);
		await new Promise<void>(resolve => {
			internalServer.listen(0, "127.0.0.1", resolve);
		});
		const { port } = internalServer.address() as AddressInfo;
		const originalFetch = globalThis.fetch;
		const fetchSpy = jest
			.spyOn(globalThis, "fetch")
			.mockImplementation((_url, options) =>
				originalFetch(`http://127.0.0.1:${port}`, options)
			);

		try {
			await api()
				.get("/api/oauth/authorize")
				.query(
					authorizationQuery("verifier", {
						client_id: "https://internal.test/client.json"
					})
				);

			expect(fetchSpy).toHaveBeenCalled();
			expect(answer).not.toHaveBeenCalled();
		} finally {
			fetchSpy.mockRestore();
			await new Promise(resolve => internalServer.close(resolve));
		}
	});

	it("rejects a request without PKCE", async () => {
		const query = authorizationQuery("unused");
		delete query.code_challenge;
		delete query.code_challenge_method;

		const response = await api().get("/api/oauth/authorize").query(query);

		expect(response.status).toBe(303);
		expect(
			new URL(response.headers.location).searchParams.get("error")
		).toBe("invalid_request");
	});

	it("rejects a token request for another resource", async () => {
		const response = await api()
			.get("/api/oauth/authorize")
			.query(
				authorizationQuery("unused", {
					resource: "https://other.test/api/mcp"
				})
			);

		expect(
			new URL(response.headers.location).searchParams.get("error")
		).toBe("invalid_target");
	});

	it("never redirects to an address the client did not register", async () => {
		const response = await api()
			.get("/api/oauth/authorize")
			.set("Accept", "text/html")
			.query(
				authorizationQuery("unused", {
					redirect_uri: "https://attacker.test/callback"
				})
			);

		expect(response.headers.location).not.toContain("attacker");
	});
});

describe("POST /api/oauth/*", () => {
	it.each([
		[
			"a form",
			"/api/oauth/token",
			"application/x-www-form-urlencoded",
			"a=b"
		],
		["JSON", "/api/oauth/token", "application/json", "{}"],
		["JSON in capitals", "/API/OAUTH/token", "application/json", "{}"]
	])(
		"leaves %s unread for oidc-provider",
		async (_case, path, contentType, body) => {
			const provider = testApp().get<Provider>(OAUTH_PROVIDER, {
				strict: false
			});
			const handle = provider.callback();
			const unreadBodies: boolean[] = [];
			const spy = jest
				.spyOn(provider, "callback")
				.mockReturnValue((request, response) => {
					unreadBodies.push(request.readable);
					return handle(request, response);
				});

			await api().post(path).set("Content-Type", contentType).send(body);
			spy.mockRestore();

			expect(unreadBodies).toEqual([true]);
		}
	);
});

describe("GET /api/v1/oauth/interactions/:uid/details", () => {
	it("tells who asks for access and to what", async () => {
		const { authorization } = await createUserWithSession();
		const { interactionPath, cookies } = await startConnection();

		const response = await api()
			.get(`${interactionPath}/details`)
			.set("Authorization", authorization)
			.set("Cookie", cookies.header());

		expect(response.status).toBe(200);
		expect(response.body).toEqual({
			clientName: "Assistant",
			clientHost: "assistant.test",
			redirectHost: "assistant.test",
			scopes: ["finances:read", "finances:write"]
		});
	});

	it("answers 401 without a session", async () => {
		const { interactionPath, cookies } = await startConnection();

		const response = await api()
			.get(`${interactionPath}/details`)
			.set("Cookie", cookies.header());

		expectError(response, 401, "UNAUTHORIZED");
	});

	it.each(["details", "approve"])(
		"answers 404 to %s from a browser that did not start the request",
		async action => {
			const { authorization } = await createUserWithSession();
			const { interactionPath } = await startConnection();
			const path = `${interactionPath}/${action}`;

			const response = await (
				action === "details"
					? api().get(path)
					: api().post(path).send({ allowWrite: true })
			).set("Authorization", authorization);

			expectError(response, 404, "OAUTH_INTERACTION_NOT_FOUND");
		}
	);
});

describe("connecting an assistant", () => {
	it("hands over tokens that only work for the MCP", async () => {
		const { authorization } = await createUserWithSession();

		const tokens = await connectAssistant(authorization);

		expect(tokens).toMatchObject({
			token_type: "Bearer",
			expires_in: 900,
			scope: "finances:read finances:write",
			refresh_token: expect.any(String) as string
		});
		expect(await mcpStatus(tokens.access_token)).toBe(200);
		expectError(
			await api()
				.get(PROFILE_PATH)
				.set("Authorization", bearer(tokens.access_token)),
			401,
			"UNAUTHORIZED"
		);
	});

	it("does not accept a session token of the app in the MCP", async () => {
		const { user } = await createUserWithSession();

		expect(await mcpStatus(await signAccessToken(user.id))).toBe(401);
	});

	it("does not store any token in plain text", async () => {
		const { authorization } = await createUserWithSession();

		const tokens = await connectAssistant(authorization);

		const stored = JSON.stringify(await recordsRepository().find());
		expect(stored).not.toContain(tokens.access_token);
		expect(stored).not.toContain(tokens.refresh_token);
	});

	it("connects each account on its own from the same browser", async () => {
		const first = await createUserWithSession({ email: "a@arqueo.test" });
		const second = await createUserWithSession({ email: "b@arqueo.test" });
		const browser = new CookieJar();

		await connectAssistant(first.authorization, { cookies: browser });
		await connectAssistant(second.authorization, { cookies: browser });

		const tokens = await recordsRepository().findBy({
			model: "RefreshToken"
		});
		expect(tokens.map(({ userId }) => userId).sort()).toEqual(
			[first.user.id, second.user.id].sort()
		);
	});

	it("gives only read access when the user does not allow changes", async () => {
		const { authorization } = await createUserWithSession();

		const tokens = await connectAssistant(authorization, {
			allowWrite: false
		});

		expect(tokens.scope).toBe("finances:read");
	});

	it("does not approve without saying whether changes are allowed", async () => {
		const { authorization } = await createUserWithSession();
		const { interactionPath, cookies } = await startConnection();

		const response = await api()
			.post(`${interactionPath}/approve`)
			.set("Authorization", authorization)
			.set("Cookie", cookies.header())
			.send({});

		expectValidationError(response, ["allowWrite"]);
	});

	it("gives no code when the user denies it", async () => {
		const { authorization } = await createUserWithSession();

		const callback = await decide(
			await startConnection(),
			authorization,
			"deny"
		);

		expect(callback.searchParams.get("error")).toBe("access_denied");
		expect(callback.searchParams.has("code")).toBe(false);
	});

	it("rejects a code with another verifier", async () => {
		const { authorization } = await createUserWithSession();
		const connection = await startConnection();
		const callback = await decide(connection, authorization, "approve");

		const response = await exchangeCode(
			callback.searchParams.get("code") ?? "",
			"x".repeat(43)
		);

		expect(response.status).toBe(400);
		expect(response.body).toMatchObject({ error: "invalid_grant" });
	});

	it("exchanges a code only once when two requests race", async () => {
		const { authorization } = await createUserWithSession();
		const connection = await startConnection();
		const callback = await decide(connection, authorization, "approve");
		const code = callback.searchParams.get("code") ?? "";

		const responses = await Promise.all([
			exchangeCode(code, connection.verifier),
			exchangeCode(code, connection.verifier)
		]);

		const statuses = responses.map(({ status }) => status);
		expect(statuses.filter(status => status === 200).length).toBeLessThan(
			2
		);
		expect(statuses).toContain(400);
	});
});

describe("keeping an assistant connected", () => {
	it("rotates the refresh token and closes the connection if it is reused", async () => {
		const { authorization } = await createUserWithSession();
		const tokens = await connectAssistant(authorization);

		const renewed = await refreshConnection(tokens.refresh_token);
		expect(renewed.status).toBe(200);
		const { access_token: renewedToken } = renewed.body as {
			access_token: string;
		};
		expect(await mcpStatus(renewedToken)).toBe(200);

		const reused = await refreshConnection(tokens.refresh_token);
		expect(reused.status).toBe(400);
		expect(await mcpStatus(renewedToken)).toBe(401);
	});

	it("keeps the end of the connection when it renews the token", async () => {
		const { authorization } = await createUserWithSession();
		const tokens = await connectAssistant(authorization);
		await recordsRepository().update(
			{ model: "RefreshToken" },
			{
				payload: () =>
					`payload || jsonb_build_object('exp', (payload->>'exp')::int - 86400)`
			}
		);
		const [{ payload: original }] = await recordsRepository().findBy({
			model: "RefreshToken"
		});

		expect((await refreshConnection(tokens.refresh_token)).status).toBe(
			200
		);

		const refreshTokens = await recordsRepository().findBy({
			model: "RefreshToken"
		});
		const renewed = refreshTokens.find(
			({ consumedAt }) => consumedAt === null
		);
		expect(renewed?.payload.exp).toBeLessThanOrEqual(
			(original.exp ?? 0) + 1
		);
	});

	it.each([
		["changes the password", { passwordChangedAt: new Date("2100-01-01") }],
		["is deactivated", { deletedAt: new Date() }]
	])("cuts the access when the user %s", async (_case, change) => {
		const { user, authorization } = await createUserWithSession();
		const tokens = await connectAssistant(authorization);

		await usersRepository().update(user.id, change);

		expect(await mcpStatus(tokens.access_token)).toBe(401);
		expect((await refreshConnection(tokens.refresh_token)).status).toBe(
			400
		);
	});

	it("deletes the connection with the user", async () => {
		const { user, authorization } = await createUserWithSession();
		await connectAssistant(authorization);

		await usersRepository().delete(user.id);

		expect(
			await recordsRepository().countBy({ model: "RefreshToken" })
		).toBe(0);
	});

	it("lets the assistant revoke its own connection", async () => {
		const { authorization } = await createUserWithSession();
		const tokens = await connectAssistant(authorization);

		const response = await api()
			.post("/api/oauth/revoke")
			.type("form")
			.send({ client_id: CLIENT_ID, token: tokens.refresh_token });

		expect(response.status).toBe(200);
		expect((await refreshConnection(tokens.refresh_token)).status).toBe(
			400
		);
		expect(await mcpStatus(tokens.access_token)).toBe(401);
	});
});

describe("GET /.well-known/oauth-protected-resource/api/mcp", () => {
	it("tells the assistant where to ask for access", async () => {
		const response = await api().get(
			"/.well-known/oauth-protected-resource/api/mcp"
		);

		expect(response.status).toBe(200);
		expect(response.body).toMatchObject({
			resource: MCP_RESOURCE,
			authorization_servers: [PUBLIC_ORIGIN],
			scopes_supported: ["finances:read", "finances:write"]
		});
	});
});
