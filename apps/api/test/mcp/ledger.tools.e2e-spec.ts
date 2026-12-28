import { useTestApp } from "../helpers/app.helper";
import {
	adjustmentsOf,
	createContact,
	createPeriod
} from "../helpers/factories.helper";
import {
	callTool,
	connectUser,
	expectToolError,
	toolBody,
	useMcpClient
} from "../helpers/mcp.helper";

const YEAR = 2026;
const MONTH = 12;

useTestApp();
useMcpClient();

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
});
