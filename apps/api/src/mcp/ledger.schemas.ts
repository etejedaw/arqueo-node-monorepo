import { z } from "zod";

import { monthInput } from "./mcp.schemas";

const contactId = z.uuid().describe("The contact's id, from list_contacts");

const adjustmentId = z
	.uuid()
	.describe(
		"The adjustment's id, from the adjustments lines of get_contact_summary"
	);

const contactFields = z.strictObject({
	name: z.string().describe("The person's name, up to 80 characters"),
	alias: z
		.string()
		.nullable()
		.optional()
		.describe(
			"Another name for the person, up to 80 characters, or null for none"
		),
	email: z
		.string()
		.nullable()
		.optional()
		.describe(
			"The person's email, or null for none. Two contacts cannot have the same one"
		)
});

const adjustmentFields = z.strictObject({
	contactId,
	description: z.string().describe("What the adjustment is for"),
	amount: z
		.int()
		.describe(
			"Whole pesos, not 0. Positive adds to what the contact owes the user, negative takes away from it"
		),
	sortOrder: z
		.int()
		.optional()
		.describe(
			"Position among the contact's adjustments of the month, from 0. Only send it when the user asks for an order"
		)
});

export const createMonthInput = monthInput.strict();

export const createContactInput = z.strictObject({ contact: contactFields });

export const updateContactInput = z.strictObject({
	contactId,
	contact: contactFields
		.partial()
		.describe(
			"Only the fields to change. A field left out stays as it is, and null clears the alias or the email"
		)
});

export const createAdjustmentInput = monthInput
	.extend({ adjustment: adjustmentFields })
	.strict();

export const updateAdjustmentInput = monthInput
	.extend({
		adjustmentId,
		adjustment: adjustmentFields
			.omit({ contactId: true })
			.partial()
			.describe(
				"Only the fields to change. A field left out stays as it is"
			)
	})
	.strict();

export const deleteAdjustmentInput = monthInput
	.extend({ adjustmentId })
	.strict();
