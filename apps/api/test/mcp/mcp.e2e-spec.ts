import { api, useTestApp } from "../helpers/app.helper";
import { createUserWithSession } from "../helpers/auth.helper";
import {
	createContact,
	createInactiveContact,
	createPeriod,
	createSection,
	createTransaction
} from "../helpers/factories.helper";
import {
	callTool,
	connectUser,
	toolBody,
	useMcpClient
} from "../helpers/mcp.helper";
import { PUBLIC_ORIGIN } from "../helpers/oauth.helper";

const YEAR = 2026;
const MONTH = 12;
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

useTestApp();
useMcpClient();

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

	it("marks which tools only read", async () => {
		const { assistant } = await connectUser();

		const { tools } = await assistant.listTools();

		expect(
			tools
				.filter(({ annotations }) => annotations?.readOnlyHint)
				.map(({ name }) => name)
				.sort()
		).toEqual([
			"get_contact_summary",
			"get_month",
			"list_contacts",
			"list_months"
		]);
	});

	it("does not write with a connection that can only read", async () => {
		const { user } = await connectUser({ allowWrite: false });
		await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);

		await expect(
			callTool("create_adjustment", {
				year: YEAR,
				month: MONTH,
				adjustment: {
					contactId: contact.id,
					description: "Saldo",
					amount: 1_000
				}
			})
		).rejects.toThrow();
	});
});

describe("list_months", () => {
	it("lists only the months of the user", async () => {
		const { user } = await connectUser();
		const other = await createUserWithSession({ email: "o@arqueo.test" });
		const { id } = await createPeriod(user.id, YEAR, MONTH);
		await createPeriod(other.user.id, YEAR, MONTH - 1);

		const result = await callTool("list_months");

		expect(toolBody(result)).toEqual({
			months: [{ id, year: YEAR, month: MONTH, closedAt: null }]
		});
	});
});

describe("get_month", () => {
	it("answers the same data as the endpoints", async () => {
		const { user, authorization } = await connectUser();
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

		const result = await callTool("get_month", {
			year: YEAR,
			month: MONTH
		});

		expect(result.isError).toBeFalsy();
		expect(toolBody(result)).toEqual({
			year: YEAR,
			month: MONTH,
			closedAt: null,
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
		await connectUser();
		const other = await createUserWithSession({ email: "o@arqueo.test" });
		await createPeriod(other.user.id, YEAR, MONTH);

		const result = await callTool("get_month", {
			year: YEAR,
			month: MONTH
		});

		expect(result.isError).toBe(true);
		expect(toolBody(result)).toMatchObject({ code: "PERIOD_NOT_FOUND" });
	});

	it("rejects a month out of range", async () => {
		await connectUser();

		const result = await callTool("get_month", { year: YEAR, month: 13 });

		expect(result.isError).toBe(true);
	});
});

describe("list_contacts", () => {
	it("leaves deactivated contacts out unless they are asked for", async () => {
		const { user } = await connectUser();
		const active = await createContact(user.id);
		const inactive = await createInactiveContact(user.id);

		const onlyActive = toolBody(await callTool("list_contacts"));
		const all = toolBody(await callTool("list_contacts", { scope: "all" }));

		expect(idsOf(onlyActive)).toEqual([active.id]);
		expect(idsOf(all).sort()).toEqual([active.id, inactive.id].sort());
	});
});

describe("get_contact_summary", () => {
	it("answers the same data as the endpoint", async () => {
		const { user, authorization } = await connectUser();
		const contact = await createContact(user.id, {
			email: "prici@example.com"
		});
		const period = await createPeriod(user.id, YEAR, MONTH);
		const home = await createSection(period.id, {
			shareValue: 50,
			defaultContactId: contact.id
		});
		await createTransaction(home.id, { amount: 950_000 });
		const summaryPath = `/api/v1/periods/${YEAR}/${MONTH}/contacts/${contact.id}/summary`;
		await api()
			.post(`${summaryPath}/email`)
			.set("Authorization", authorization)
			.expect(204);
		const readSummary = () =>
			api().get(summaryPath).set("Authorization", authorization);
		const sent = (await readSummary()).body as { revision: string };
		await api()
			.post(`${summaryPath}/payments`)
			.set("Authorization", authorization)
			.send({ revision: sent.revision })
			.expect(201);
		const response = await readSummary();

		const result = await callTool("get_contact_summary", {
			year: YEAR,
			month: MONTH,
			contactId: contact.id
		});

		const { lastEmail, payment, revision, ...summary } = response.body as {
			lastEmail: unknown;
			payment: unknown;
			revision: string;
		};
		expect(revision).toBe(sent.revision);
		expect(payment).toEqual({ status: "paid", paid: 475_000, pending: 0 });
		expect(lastEmail).toMatchObject({ to: "prici@example.com" });
		expect(toolBody(result)).toEqual(summary);
		expect(summary).toMatchObject({ total: 475_000 });
	});

	it("explains that a contact does not exist", async () => {
		const { user } = await connectUser();
		await createPeriod(user.id, YEAR, MONTH);

		const result = await callTool("get_contact_summary", {
			year: YEAR,
			month: MONTH,
			contactId: UNKNOWN_ID
		});

		expect(result.isError).toBe(true);
		expect(toolBody(result)).toMatchObject({ code: "CONTACT_NOT_FOUND" });
	});
});

function idsOf(body: unknown): string[] {
	return (body as { contacts: { id: string }[] }).contacts.map(
		({ id }) => id
	);
}
