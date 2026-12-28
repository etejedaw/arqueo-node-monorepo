import { randomUUID } from "node:crypto";

import { api, useTestApp } from "../helpers/app.helper";
import {
	bearer,
	createUserWithSession,
	signAccessToken
} from "../helpers/auth.helper";
import { usersRepository } from "../helpers/factories.helper";
import { expectError, keysOf } from "../helpers/http.helper";
import {
	connectAssistant,
	decide,
	exchangeCode,
	recordsRepository,
	refreshConnection,
	registerClient,
	startConnection
} from "../helpers/oauth.helper";

const CONNECTIONS_PATH = "/api/v1/oauth/connections";
const CONNECTION_DAYS = 30;
const MS_PER_SECOND = 1_000;
const MS_PER_DAY = 24 * 60 * 60 * MS_PER_SECOND;
const RACE_ROUNDS = 10;

interface ConnectionBody {
	id: string;
	clientName: string;
	clientHost: string | null;
	scopes: string[];
	createdAt: string;
	expiresAt: string;
}

useTestApp();

beforeEach(async () => {
	await registerClient();
});

afterEach(() => {
	jest.restoreAllMocks();
});

describe("GET /api/v1/oauth/connections", () => {
	it("tells which app is connected, what it can do and until when", async () => {
		const { authorization } = await createUserWithSession();
		await connectAssistant(authorization);

		const response = await getConnections(authorization);

		expect(response.status).toBe(200);
		const [connection, ...others] = response.body as ConnectionBody[];
		expect(others).toEqual([]);
		expect(keysOf(connection)).toEqual([
			"clientHost",
			"clientName",
			"createdAt",
			"expiresAt",
			"id",
			"scopes"
		]);
		expect(connection).toMatchObject({
			clientName: "Assistant",
			clientHost: "assistant.test",
			scopes: ["finances:read", "finances:write"]
		});
		const days =
			(Date.parse(connection.expiresAt) -
				Date.parse(connection.createdAt)) /
			MS_PER_DAY;
		expect(days).toBeCloseTo(CONNECTION_DAYS, 2);
	});

	it("shows only the read scope when changes were not allowed", async () => {
		const { authorization } = await createUserWithSession();
		await connectAssistant(authorization, { allowWrite: false });

		const [{ scopes }] = await listConnections(authorization);

		expect(scopes).toEqual(["finances:read"]);
	});

	it("lists each connection of the same app, the newest first", async () => {
		const { authorization } = await createUserWithSession();
		await connectAssistant(authorization);
		const [oldest] = await listConnections(authorization);
		await connectAssistant(authorization);

		const connections = await listConnections(authorization);

		expect(connections).toHaveLength(2);
		expect(connections[1].id).toBe(oldest.id);
	});

	it("keeps the same connection after a renewal", async () => {
		const { authorization } = await createUserWithSession();
		const tokens = await connectAssistant(authorization);
		const [before] = await listConnections(authorization);

		expect((await refreshConnection(tokens.refresh_token)).status).toBe(
			200
		);

		const after = await listConnections(authorization);
		expect(after).toHaveLength(1);
		expect(after[0]).toMatchObject({
			id: before.id,
			createdAt: before.createdAt
		});
	});

	it("is empty without connections and does not show those of others", async () => {
		const owner = await createUserWithSession();
		const other = await createUserWithSession();
		await connectAssistant(owner.authorization);

		expect(await listConnections(other.authorization)).toEqual([]);
	});

	it("does not list a permission that was never exchanged", async () => {
		const { authorization } = await createUserWithSession();
		await decide(await startConnection(), authorization, "approve");

		expect(await listConnections(authorization)).toEqual([]);
	});

	it("does not list an expired connection", async () => {
		const { authorization } = await createUserWithSession();
		await connectAssistant(authorization);
		await recordsRepository().update(
			{ model: "RefreshToken" },
			{ expiresAt: new Date("2020-01-01") }
		);

		expect(await listConnections(authorization)).toEqual([]);
	});

	it("does not list a connection older than the last password change", async () => {
		const { user, authorization } = await createUserWithSession();
		await connectAssistant(authorization);
		const [{ payload }] = await recordsRepository().findBy({
			model: "RefreshToken"
		});
		const connectedAt = (payload.iat ?? 0) * MS_PER_SECOND;
		await usersRepository().update(user.id, {
			passwordChangedAt: new Date(connectedAt)
		});
		const newSession = await signAccessToken(user.id, {
			issuedAt: new Date(connectedAt + MS_PER_SECOND)
		});

		expect(await listConnections(bearer(newSession))).toEqual([]);
	});

	it("uses the domain as the name when the app cannot be read", async () => {
		const { authorization } = await createUserWithSession();
		await connectAssistant(authorization);
		await recordsRepository().delete({ model: "Client" });

		const [connection] = await listConnections(authorization);

		expect(connection).toMatchObject({
			clientName: "assistant.test",
			clientHost: "assistant.test"
		});
	});

	it("answers 401 without a session or with the token of an app", async () => {
		const { authorization } = await createUserWithSession();
		const tokens = await connectAssistant(authorization);

		expectError(await api().get(CONNECTIONS_PATH), 401, "UNAUTHORIZED");
		expectError(
			await getConnections(bearer(tokens.access_token)),
			401,
			"UNAUTHORIZED"
		);
	});
});

describe("DELETE /api/v1/oauth/connections/:id", () => {
	it("cuts the access at once and leaves nothing of the connection", async () => {
		const { authorization } = await createUserWithSession();
		const tokens = await connectAssistant(authorization);
		expect(await mcpStatus(tokens.access_token)).toBe(200);
		const [{ id }] = await listConnections(authorization);

		const response = await disconnect(authorization, id);

		expect(response.status).toBe(204);
		expect(response.body).toEqual({});
		expect(await mcpStatus(tokens.access_token)).toBe(401);
		expect((await refreshConnection(tokens.refresh_token)).status).toBe(
			400
		);
		expect(await listConnections(authorization)).toEqual([]);
		expect(await countConnectionRecords()).toBe(0);
	});

	it("keeps the other connections of the user", async () => {
		const { authorization } = await createUserWithSession();
		await connectAssistant(authorization);
		const [{ id }] = await listConnections(authorization);
		const kept = await connectAssistant(authorization);

		expect((await disconnect(authorization, id)).status).toBe(204);

		expect(await mcpStatus(kept.access_token)).toBe(200);
		expect(await listConnections(authorization)).toHaveLength(1);
	});

	it("answers 404 to a connection of someone else and keeps it", async () => {
		const owner = await createUserWithSession();
		const other = await createUserWithSession();
		const tokens = await connectAssistant(owner.authorization);
		const [{ id }] = await listConnections(owner.authorization);

		expectError(
			await disconnect(other.authorization, id),
			404,
			"OAUTH_CONNECTION_NOT_FOUND"
		);

		expect(await mcpStatus(tokens.access_token)).toBe(200);
	});

	it("answers 404 to an id that does not exist or is not a connection", async () => {
		const { authorization } = await createUserWithSession();
		await connectAssistant(authorization);
		const [token] = await recordsRepository().findBy({
			model: "RefreshToken"
		});

		for (const id of [randomUUID(), token.id])
			expectError(
				await disconnect(authorization, id),
				404,
				"OAUTH_CONNECTION_NOT_FOUND"
			);
	});

	it("answers 400 to an id that is not a UUID", async () => {
		const { authorization } = await createUserWithSession();

		expectError(await disconnect(authorization, "abc"), 400, "BAD_REQUEST");
	});

	it("answers 401 without a session", async () => {
		expectError(
			await api().delete(`${CONNECTIONS_PATH}/${randomUUID()}`),
			401,
			"UNAUTHORIZED"
		);
	});

	it("disconnects only once when two requests race", async () => {
		const { authorization } = await createUserWithSession();
		await connectAssistant(authorization);
		const [{ id }] = await listConnections(authorization);

		const responses = await Promise.all([
			disconnect(authorization, id),
			disconnect(authorization, id)
		]);

		expect(responses.map(({ status }) => status).sort()).toEqual([
			204, 404
		]);
	});

	it("gives no tokens to a renewal that had already used its refresh token", async () => {
		const { authorization } = await createUserWithSession();
		const tokens = await connectAssistant(authorization);
		const [{ id }] = await listConnections(authorization);
		const disconnection = disconnectAfterConsuming(authorization, id);

		const renewed = await refreshConnection(tokens.refresh_token);

		expect(disconnection.statuses).toEqual([204]);
		expect(renewed.status).toBe(400);
		expect(renewed.body).toMatchObject({ error: "invalid_grant" });
		expect(await countConnectionRecords()).toBe(0);
	});

	it("gives no tokens to a code that was being exchanged", async () => {
		const { authorization } = await createUserWithSession();
		const connection = await startConnection();
		const callback = await decide(connection, authorization, "approve");
		const { id } = await recordsRepository().findOneByOrFail({
			model: "Grant"
		});
		const disconnection = disconnectAfterConsuming(authorization, id);

		const response = await exchangeCode(
			callback.searchParams.get("code") ?? "",
			connection.verifier
		);

		expect(disconnection.statuses).toEqual([204]);
		expect(response.status).toBe(400);
		expect(await countConnectionRecords()).toBe(0);
	});

	it("leaves no live token whoever wins against a renewal", async () => {
		const { authorization } = await createUserWithSession();

		for (let round = 0; round < RACE_ROUNDS; round++) {
			const tokens = await connectAssistant(authorization);
			const [{ id }] = await listConnections(authorization);

			const [renewed, disconnected] = await Promise.all([
				refreshConnection(tokens.refresh_token),
				disconnect(authorization, id)
			]);

			expect(disconnected.status).toBe(204);
			expect([200, 400]).toContain(renewed.status);
			expect(await countConnectionRecords()).toBe(0);
			if (renewed.status === 200) {
				const { access_token } = renewed.body as {
					access_token: string;
				};
				expect(await mcpStatus(access_token)).toBe(401);
			}
		}
	});
});

function getConnections(authorization: string) {
	return api().get(CONNECTIONS_PATH).set("Authorization", authorization);
}

async function listConnections(
	authorization: string
): Promise<ConnectionBody[]> {
	const response = await getConnections(authorization);
	expect(response.status).toBe(200);

	return response.body as ConnectionBody[];
}

function disconnect(authorization: string, id: string) {
	return api()
		.delete(`${CONNECTIONS_PATH}/${id}`)
		.set("Authorization", authorization);
}

function disconnectAfterConsuming(
	authorization: string,
	id: string
): { statuses: number[] } {
	const statuses: number[] = [];
	const repository = recordsRepository();
	const update = repository.update.bind(repository);
	jest.spyOn(repository, "update").mockImplementationOnce(
		async (criteria, changes) => {
			const result = await update(criteria, changes);
			statuses.push((await disconnect(authorization, id)).status);

			return result;
		}
	);

	return { statuses };
}

async function countConnectionRecords(): Promise<number> {
	const records = await recordsRepository().find();

	return records.filter(
		({ model, grantId }) => model === "Grant" || grantId !== null
	).length;
}

async function mcpStatus(accessToken: string): Promise<number> {
	const response = await api()
		.post("/api/mcp")
		.set("Authorization", bearer(accessToken))
		.set("Accept", "application/json, text/event-stream")
		.send({ jsonrpc: "2.0", id: 1, method: "tools/list" });

	return response.status;
}
