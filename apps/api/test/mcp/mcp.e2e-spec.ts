import type { CallToolResult } from "@modelcontextprotocol/server";
import { connectMcpClient } from "@nestjs/mcp/testing";

import { api, testApp, useTestApp } from "../helpers/app.helper";
import { createUserWithSession } from "../helpers/auth.helper";
import {
	createContact,
	createInactiveContact,
	createPeriod,
	createSection,
	createTransaction
} from "../helpers/factories.helper";
import {
	connectAssistant,
	PUBLIC_ORIGIN,
	registerClient
} from "../helpers/oauth.helper";

const YEAR = 2026;
const MONTH = 12;
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

let client: Awaited<ReturnType<typeof connectMcpClient>> | undefined;

useTestApp();

beforeEach(async () => {
	await registerClient();
});

afterEach(async () => {
	await client?.close();
	client = undefined;
});

async function connect() {
	const { user, authorization } = await createUserWithSession();
	const { access_token: token } = await connectAssistant(authorization);
	const connected = await connectMcpClient(testApp(), { token });
	client = connected;

	return { user, authorization, assistant: connected };
}

async function call(
	name: string,
	input: Record<string, unknown> = {}
): Promise<CallToolResult> {
	if (!client) throw new Error("Call connect() first");

	return await client.callTool({
		name,
		arguments: input
	});
}

function bodyOf(result: CallToolResult): unknown {
	const [content] = result.content;
	if (content.type !== "text") throw new Error("Expected a text result");

	return JSON.parse(content.text) as unknown;
}

describe("POST /api/mcp", () => {
	it("tells an assistant without a token where to sign in", async () => {
		const response = await api()
			.post("/api/mcp")
			.send({ jsonrpc: "2.0", id: 1, method: "tools/list" });

		expect(response.status).toBe(401);
		expect(response.headers["www-authenticate"]).toContain(
			`resource_metadata="${PUBLIC_ORIGIN}/.well-known/oauth-protected-resource/api/mcp"`
		);
	});

	it("offers only read tools", async () => {
		const { assistant } = await connect();

		const { tools } = await assistant.listTools();

		expect(tools.map(({ name }) => name).sort()).toEqual([
			"get_contact_summary",
			"get_month",
			"list_contacts",
			"list_months"
		]);
		for (const { annotations } of tools)
			expect(annotations).toMatchObject({ readOnlyHint: true });
	});
});

describe("list_months", () => {
	it("lists only the months of the user", async () => {
		const { user } = await connect();
		const other = await createUserWithSession({ email: "o@arqueo.test" });
		const { id } = await createPeriod(user.id, YEAR, MONTH);
		await createPeriod(other.user.id, YEAR, MONTH - 1);

		const result = await call("list_months");

		expect(bodyOf(result)).toEqual({
			months: [{ id, year: YEAR, month: MONTH }]
		});
	});
});

describe("get_month", () => {
	it("answers the same data as the endpoints", async () => {
		const { user, authorization } = await connect();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const income = await createSection(period.id, {
			name: "Trabajo",
			type: "income"
		});
		const home = await createSection(period.id, {
			name: "Hogar",
			shareValue: 50
		});
		await createTransaction(income.id, { amount: 2_000_000 });
		await createTransaction(home.id, { amount: 950_000 });
		const path = `/api/v1/periods/${YEAR}/${MONTH}`;
		const [summary, sections, transactions] = await Promise.all(
			["summary", "sections", "transactions"].map(async resource => {
				const response = await api()
					.get(`${path}/${resource}`)
					.set("Authorization", authorization);
				expect(response.status).toBe(200);
				return response.body as unknown;
			})
		);

		const result = await call("get_month", { year: YEAR, month: MONTH });

		expect(result.isError).toBeFalsy();
		expect(bodyOf(result)).toEqual({
			year: YEAR,
			month: MONTH,
			summary,
			sections,
			transactions
		});
		expect(summary).toMatchObject({
			income: 2_000_000,
			expenses: 475_000
		});
	});

	it("explains that a month does not exist, also when it belongs to someone else", async () => {
		await connect();
		const other = await createUserWithSession({ email: "o@arqueo.test" });
		await createPeriod(other.user.id, YEAR, MONTH);

		const result = await call("get_month", { year: YEAR, month: MONTH });

		expect(result.isError).toBe(true);
		expect(bodyOf(result)).toMatchObject({ code: "PERIOD_NOT_FOUND" });
	});

	it("rejects a month out of range", async () => {
		await connect();

		const result = await call("get_month", { year: YEAR, month: 13 });

		expect(result.isError).toBe(true);
	});
});

describe("list_contacts", () => {
	it("leaves deactivated contacts out unless they are asked for", async () => {
		const { user } = await connect();
		const active = await createContact(user.id);
		const inactive = await createInactiveContact(user.id);

		const onlyActive = bodyOf(await call("list_contacts"));
		const all = bodyOf(await call("list_contacts", { scope: "all" }));

		expect(idsOf(onlyActive)).toEqual([active.id]);
		expect(idsOf(all).sort()).toEqual([active.id, inactive.id].sort());
	});
});

describe("get_contact_summary", () => {
	it("answers the same data as the endpoint", async () => {
		const { user, authorization } = await connect();
		const contact = await createContact(user.id);
		const period = await createPeriod(user.id, YEAR, MONTH);
		const home = await createSection(period.id, {
			shareValue: 50,
			defaultContactId: contact.id
		});
		await createTransaction(home.id, { amount: 950_000 });
		const response = await api()
			.get(
				`/api/v1/periods/${YEAR}/${MONTH}/contacts/${contact.id}/summary`
			)
			.set("Authorization", authorization);

		const result = await call("get_contact_summary", {
			year: YEAR,
			month: MONTH,
			contactId: contact.id
		});

		expect(bodyOf(result)).toEqual(response.body);
		expect(response.body).toMatchObject({ total: 475_000 });
	});

	it("explains that a contact does not exist", async () => {
		const { user } = await connect();
		await createPeriod(user.id, YEAR, MONTH);

		const result = await call("get_contact_summary", {
			year: YEAR,
			month: MONTH,
			contactId: UNKNOWN_ID
		});

		expect(result.isError).toBe(true);
		expect(bodyOf(result)).toMatchObject({ code: "CONTACT_NOT_FOUND" });
	});
});

function idsOf(body: unknown): string[] {
	return (body as { contacts: { id: string }[] }).contacts.map(
		({ id }) => id
	);
}
