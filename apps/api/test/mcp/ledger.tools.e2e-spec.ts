import { useTestApp } from "../helpers/app.helper";
import { createUserWithSession } from "../helpers/auth.helper";
import {
	adjustmentsOf,
	contactById,
	createAdjustment,
	createContact,
	createInactiveContact,
	createPeriod,
	createSection,
	createSeries,
	createTransaction,
	periodsOf,
	sectionsOf
} from "../helpers/factories.helper";
import {
	callTool,
	connectUser,
	expectToolError,
	toolBody,
	useMcpClient
} from "../helpers/mcp.helper";
import { seriesMonths } from "../helpers/series.helper";

const YEAR = 2026;
const MONTH = 12;
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

useTestApp();
useMcpClient();

describe("the ledger tools an assistant sees", () => {
	it.each([
		["create_month", false],
		["create_contact", false],
		["update_contact", true],
		["create_adjustment", false],
		["update_adjustment", true],
		["delete_adjustment", true]
	])("%s writes, destructive: %p", async (name, destructiveHint) => {
		const { assistant } = await connectUser();

		const { tools } = await assistant.listTools();

		expect(tools.find(tool => tool.name === name)?.annotations).toEqual(
			expect.objectContaining({
				readOnlyHint: false,
				destructiveHint,
				openWorldHint: false
			})
		);
	});

	it("does not offer what is only done on the web", async () => {
		const { assistant } = await connectUser();

		const { tools } = await assistant.listTools();
		const names = tools.map(({ name }) => name);

		for (const name of [
			"delete_month",
			"delete_contact",
			"deactivate_contact",
			"reactivate_contact"
		])
			expect(names).not.toContain(name);
	});
});

describe("create_month", () => {
	it("creates the month with the sections and series of the closest one", async () => {
		const { user } = await connectUser();
		const source = await createPeriod(user.id, YEAR, MONTH - 1);
		const home = await createSection(source.id, {
			code: "hogar",
			name: "Hogar"
		});
		const series = await createSeries(user.id);
		await createTransaction(home.id, { seriesId: series.id });

		const result = await callTool("create_month", {
			year: YEAR,
			month: MONTH
		});

		expect(result.isError).toBeFalsy();
		const [, created] = await periodsOf(user.id);
		expect(toolBody(result)).toEqual({
			id: created.id,
			year: YEAR,
			month: MONTH,
			closedAt: null
		});
		expect(await sectionsOf(created.id)).toEqual([
			expect.objectContaining({ code: "hogar", name: "Hogar" })
		]);
		expect(await seriesMonths(series.id)).toEqual(["2026-11", "2026-12"]);
	});

	it("does not copy the month of another user", async () => {
		const { user } = await connectUser();
		const other = await foreignMonth();
		await createSection(other.period.id);

		await callTool("create_month", { year: YEAR, month: MONTH });

		const [created] = await periodsOf(user.id);
		expect(await sectionsOf(created.id)).toEqual([]);
	});

	it("answers that the month already exists and leaves it as it was", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		await createSection(period.id);

		const result = await callTool("create_month", {
			year: YEAR,
			month: MONTH
		});

		expectToolError(result, "PERIOD_ALREADY_EXISTS");
		expect(await periodsOf(user.id)).toHaveLength(1);
		expect(await sectionsOf(period.id)).toHaveLength(1);
	});

	it("creates it once when it is asked for twice at the same time", async () => {
		const { user } = await connectUser();
		const input = { year: YEAR, month: MONTH };

		const results = await Promise.all([
			callTool("create_month", input),
			callTool("create_month", input)
		]);

		const failed = results.filter(({ isError }) => isError);
		expect(failed).toHaveLength(1);
		expectToolError(failed[0], "PERIOD_ALREADY_EXISTS");
		expect(await periodsOf(user.id)).toHaveLength(1);
	});

	it.each([1999, 2101])("rejects the year %p", async year => {
		const { user } = await connectUser();

		const result = await callTool("create_month", { year, month: MONTH });

		expectInvalidField(result, "year");
		expect(await periodsOf(user.id)).toEqual([]);
	});

	it.each([
		["a month out of range", { month: 13 }],
		["a field it does not know", { copySections: false }]
	])("rejects %s", async (_case, extra) => {
		const { user } = await connectUser();

		const result = await callTool("create_month", {
			year: YEAR,
			month: MONTH,
			...extra
		});

		expect(result.isError).toBe(true);
		expect(await periodsOf(user.id)).toEqual([]);
	});
});

describe("create_contact", () => {
	it("saves the contact with its data normalized and answers it", async () => {
		const { user } = await connectUser();

		const result = await callTool("create_contact", {
			contact: {
				name: " Priscila ",
				alias: " Prici ",
				email: " Prici@Arqueo.TEST "
			}
		});

		expect(result.isError).toBeFalsy();
		const expected = {
			name: "Priscila",
			alias: "Prici",
			email: "prici@arqueo.test"
		};
		const { id } = toolBody(result) as { id: string };
		expect(toolBody(result)).toMatchObject(expected);
		expect(await contactById(id)).toMatchObject({
			...expected,
			ownerUserId: user.id
		});
	});

	it.each([
		["left out", {}],
		["null", { alias: null, email: null }]
	])("accepts the alias and the email %s", async (_case, optional) => {
		await connectUser();

		const result = await callTool("create_contact", {
			contact: { name: "Prici", ...optional }
		});

		expect(result.isError).toBeFalsy();
		expect(toolBody(result)).toMatchObject({ alias: null, email: null });
	});

	it.each([
		["name", "   "],
		["name", "a".repeat(81)],
		["alias", ""],
		["email", "prici"]
	])("rejects %s: %p", async (field, value) => {
		await connectUser();

		const result = await callTool("create_contact", {
			contact: { name: "Prici", [field]: value }
		});

		expectInvalidField(result, `contact.${field}`);
		expect(await contactsSeen()).toEqual([]);
	});

	it("rejects a field it does not know", async () => {
		await connectUser();

		const result = await callTool("create_contact", {
			contact: { name: "Prici", ownerUserId: UNKNOWN_ID }
		});

		expect(result.isError).toBe(true);
		expect(await contactsSeen()).toEqual([]);
	});

	it("answers that the email is taken, also by a deactivated contact", async () => {
		const { user } = await connectUser();
		const email = "prici@arqueo.test";
		const { id } = await createInactiveContact(user.id, { email });

		const result = await callTool("create_contact", {
			contact: { name: "Prici", email }
		});

		expectToolError(result, "CONTACT_EMAIL_ALREADY_IN_USE");
		expect(await contactsSeen()).toEqual([expect.objectContaining({ id })]);
	});
});

describe("update_contact", () => {
	const original = {
		name: "Priscila",
		alias: "Prici",
		email: "prici@arqueo.test"
	};

	it.each([
		["changes only what it receives", { name: " Pris " }, { name: "Pris" }],
		[
			"clears the alias and the email with null",
			{ alias: null, email: null },
			{ alias: null, email: null }
		],
		["changes nothing without fields", {}, {}]
	])("%s", async (_case, contact, changed) => {
		const { user } = await connectUser();
		const { id } = await createContact(user.id, original);

		const result = await callTool("update_contact", {
			contactId: id,
			contact
		});

		expect(result.isError).toBeFalsy();
		const expected = { id, ...original, ...changed };
		expect(toolBody(result)).toMatchObject(expected);
		expect(await contactById(id)).toMatchObject(expected);
	});

	it("tells which field breaks the rules of the endpoint", async () => {
		const { user } = await connectUser();
		const { id } = await createContact(user.id, original);

		const result = await callTool("update_contact", {
			contactId: id,
			contact: { email: "prici" }
		});

		expectInvalidField(result, "contact.email");
		expect(await contactById(id)).toMatchObject(original);
	});

	it.each([
		["a null name", { name: null }],
		["a field it does not know", { deletedAt: null }]
	])("rejects %s", async (_case, contact) => {
		const { user } = await connectUser();
		const { id } = await createContact(user.id, original);

		const result = await callTool("update_contact", {
			contactId: id,
			contact
		});

		expect(result.isError).toBe(true);
		expect(await contactById(id)).toMatchObject(original);
	});

	it("does not find an unknown, foreign or deactivated contact", async () => {
		const { user } = await connectUser();
		const { contact: foreign } = await foreignMonth();
		const inactive = await createInactiveContact(user.id);

		for (const contactId of [UNKNOWN_ID, foreign.id, inactive.id])
			expectToolError(
				await callTool("update_contact", {
					contactId,
					contact: { name: "Otro" }
				}),
				"CONTACT_NOT_FOUND"
			);
		for (const { id, name } of [foreign, inactive])
			expect(await contactById(id)).toMatchObject({ name });
	});

	it("answers that the email belongs to another contact", async () => {
		const { user } = await connectUser();
		await createContact(user.id, original);
		const { id } = await createContact(user.id, { name: "Juan" });

		const result = await callTool("update_contact", {
			contactId: id,
			contact: { email: original.email }
		});

		expectToolError(result, "CONTACT_EMAIL_ALREADY_IN_USE");
		expect(await contactById(id)).toMatchObject({ email: null });
	});
});

describe("create_adjustment", () => {
	it("saves the adjustment and answers it", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);

		const result = await callTool("create_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustment: {
				contactId: contact.id,
				description: " Saldo a favor ",
				amount: -90_000
			}
		});

		expect(result.isError).toBeFalsy();
		const [saved] = await adjustmentsOf(period.id);
		expect(saved).toMatchObject({
			contactId: contact.id,
			description: "Saldo a favor",
			amount: -90_000
		});
		expect(toolBody(result)).toMatchObject({ id: saved.id });
	});

	it("tells which nested field breaks the rules of the endpoint", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);

		const result = await callTool("create_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustment: {
				contactId: contact.id,
				description: "Saldo",
				amount: 0
			}
		});

		expectToolError(result, "VALIDATION_FAILED");
		expect(toolBody(result)).toMatchObject({
			details: [{ field: "adjustment.amount" }]
		});
		expect(await adjustmentsOf(period.id)).toEqual([]);
	});

	it("rejects a field it does not know", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);

		const result = await callTool("create_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustment: {
				contactId: contact.id,
				description: "Saldo",
				amount: 1_000,
				paid: true
			}
		});

		expect(result.isError).toBe(true);
		expect(await adjustmentsOf(period.id)).toEqual([]);
	});

	it("goes last unless it brings an order", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);
		await createAdjustment(period.id, contact.id, { sortOrder: 4 });
		const adjustment = {
			contactId: contact.id,
			description: "Saldo",
			amount: 1_000
		};

		const last = await callTool("create_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustment
		});
		const given = await callTool("create_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustment: { ...adjustment, sortOrder: 2 }
		});

		expect(toolBody(last)).toMatchObject({ sortOrder: 5 });
		expect(toolBody(given)).toMatchObject({ sortOrder: 2 });
	});

	it("does not find an unknown, foreign or deactivated contact", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const { contact: foreign } = await foreignMonth();
		const inactive = await createInactiveContact(user.id);

		for (const contactId of [UNKNOWN_ID, foreign.id, inactive.id])
			expectToolError(
				await callTool("create_adjustment", {
					year: YEAR,
					month: MONTH,
					adjustment: {
						contactId,
						description: "Saldo",
						amount: 1_000
					}
				}),
				"CONTACT_NOT_FOUND"
			);
		expect(await adjustmentsOf(period.id)).toEqual([]);
	});

	it("does not find a month that only another user has", async () => {
		const { user } = await connectUser();
		const { period } = await foreignMonth();
		const contact = await createContact(user.id);

		const result = await callTool("create_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustment: {
				contactId: contact.id,
				description: "Saldo",
				amount: 1_000
			}
		});

		expectToolError(result, "PERIOD_NOT_FOUND");
		expect(await adjustmentsOf(period.id)).toHaveLength(1);
	});
});

describe("update_adjustment", () => {
	it("changes only what it receives, also for a deactivated contact", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const inactive = await createInactiveContact(user.id);
		const { id } = await createAdjustment(period.id, inactive.id, {
			description: "Saldo",
			sortOrder: 3
		});

		const result = await callTool("update_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustmentId: id,
			adjustment: { amount: -5_000 }
		});

		expect(result.isError).toBeFalsy();
		const expected = {
			id,
			contactId: inactive.id,
			description: "Saldo",
			amount: -5_000,
			sortOrder: 3
		};
		expect(toolBody(result)).toMatchObject(expected);
		expect(await adjustmentsOf(period.id)).toEqual([
			expect.objectContaining(expected)
		]);
	});

	it("edits the adjustment with the id that get_contact_summary shows", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);
		await createAdjustment(period.id, contact.id);
		const summary = toolBody(
			await callTool("get_contact_summary", {
				year: YEAR,
				month: MONTH,
				contactId: contact.id
			})
		) as { adjustments: { lines: { id: string }[] } };

		const result = await callTool("update_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustmentId: summary.adjustments.lines[0].id,
			adjustment: { description: " Saldo de noviembre ", sortOrder: 2 }
		});

		expect(result.isError).toBeFalsy();
		expect(await adjustmentsOf(period.id)).toEqual([
			expect.objectContaining({
				description: "Saldo de noviembre",
				amount: 90_000,
				sortOrder: 2
			})
		]);
	});

	it.each([
		["amount", 0],
		["description", "   "],
		["sortOrder", -1]
	])("rejects %s: %p", async (field, value) => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);
		const { id } = await createAdjustment(period.id, contact.id);

		const result = await callTool("update_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustmentId: id,
			adjustment: { [field]: value }
		});

		expectInvalidField(result, `adjustment.${field}`);
		expect(await adjustmentsOf(period.id)).toEqual([
			expect.objectContaining({
				description: "Remanente Crédito",
				amount: 90_000,
				sortOrder: 0
			})
		]);
	});

	it("does not move it to another contact", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);
		const other = await createContact(user.id, { name: "Juan" });
		const { id } = await createAdjustment(period.id, contact.id);

		const result = await callTool("update_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustmentId: id,
			adjustment: { contactId: other.id }
		});

		expect(result.isError).toBe(true);
		expect(await adjustmentsOf(period.id)).toEqual([
			expect.objectContaining({ contactId: contact.id })
		]);
	});
});

describe("delete_adjustment", () => {
	it("deletes only that adjustment, and only once", async () => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);
		const { id } = await createAdjustment(period.id, contact.id);
		const kept = await createAdjustment(period.id, contact.id);
		const input = { year: YEAR, month: MONTH, adjustmentId: id };

		const result = await callTool("delete_adjustment", input);
		const repeated = await callTool("delete_adjustment", input);

		expect(result.isError).toBeFalsy();
		expect(toolBody(result)).toEqual({ done: true });
		expectToolError(repeated, "ADJUSTMENT_NOT_FOUND");
		expect(await adjustmentsOf(period.id)).toEqual([
			expect.objectContaining({ id: kept.id })
		]);
	});

	it.each([
		["an id that is not one", { adjustmentId: "abc" }],
		["a field it does not know", { all: true }]
	])("rejects %s", async (_case, extra) => {
		const { user } = await connectUser();
		const period = await createPeriod(user.id, YEAR, MONTH);
		const contact = await createContact(user.id);
		const { id } = await createAdjustment(period.id, contact.id);

		const result = await callTool("delete_adjustment", {
			year: YEAR,
			month: MONTH,
			adjustmentId: id,
			...extra
		});

		expect(result.isError).toBe(true);
		expect(await adjustmentsOf(period.id)).toHaveLength(1);
	});

	it("rejects a year out of range", async () => {
		await connectUser();

		const result = await callTool("delete_adjustment", {
			year: 1999,
			month: MONTH,
			adjustmentId: UNKNOWN_ID
		});

		expectInvalidField(result, "year");
	});
});

describe("adjustments that cannot be reached by id", () => {
	it.each([
		["update_adjustment", { adjustment: { amount: 1 } }],
		["delete_adjustment", {}]
	])("%s", async (tool, changes) => {
		const { user } = await connectUser();
		const foreign = await foreignMonth();
		const attempt = async (month: number, adjustmentId: string) =>
			await callTool(tool, {
				year: YEAR,
				month,
				adjustmentId,
				...changes
			});

		expectToolError(
			await attempt(MONTH, foreign.adjustment.id),
			"PERIOD_NOT_FOUND"
		);
		await createPeriod(user.id, YEAR, MONTH);
		const previous = await createPeriod(user.id, YEAR, MONTH - 1);
		const contact = await createContact(user.id);
		const ofAnotherMonth = await createAdjustment(previous.id, contact.id);
		for (const id of [UNKNOWN_ID, foreign.adjustment.id, ofAnotherMonth.id])
			expectToolError(await attempt(MONTH, id), "ADJUSTMENT_NOT_FOUND");

		for (const periodId of [foreign.period.id, previous.id])
			expect(await adjustmentsOf(periodId)).toEqual([
				expect.objectContaining({ amount: 90_000 })
			]);
	});
});

async function foreignMonth() {
	const { user } = await createUserWithSession({ email: "o@arqueo.test" });
	const period = await createPeriod(user.id, YEAR, MONTH);
	const contact = await createContact(user.id, { name: "Ajeno" });
	const adjustment = await createAdjustment(period.id, contact.id);

	return { period, contact, adjustment };
}

async function contactsSeen(): Promise<unknown[]> {
	const result = await callTool("list_contacts", { scope: "all" });

	return (toolBody(result) as { contacts: unknown[] }).contacts;
}

function expectInvalidField(
	result: Awaited<ReturnType<typeof callTool>>,
	field: string
): void {
	expectToolError(result, "VALIDATION_FAILED");
	expect(toolBody(result)).toMatchObject({ details: [{ field }] });
}
