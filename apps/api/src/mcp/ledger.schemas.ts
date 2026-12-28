import { z } from "zod";

import { monthInput } from "./mcp.schemas";

export const createAdjustmentInput = monthInput
	.extend({
		adjustment: z.strictObject({
			contactId: z
				.uuid()
				.describe("The contact's id, from list_contacts"),
			description: z.string().describe("What the adjustment is for"),
			amount: z
				.int()
				.describe(
					"Whole pesos, not 0. Positive adds to what the contact owes the user, negative takes away from it"
				)
		})
	})
	.strict();
