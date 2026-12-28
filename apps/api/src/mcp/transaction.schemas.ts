import { z } from "zod";

import { SERIES_SCOPES } from "../transactions/types/series-scope.type";
import { SHARE_TYPES } from "../transactions/types/share-type.type";
import { MAX_ITEMS_PER_CALL } from "./mcp.constants";
import { monthInput } from "./mcp.schemas";

const seriesScope = z
	.enum(SERIES_SCOPES)
	.optional()
	.describe(
		"Only matters for a transaction that repeats or is an installment. this changes only the given month and is what happens when omitted; following also changes the later months that already exist, never the earlier ones"
	);

const transactionId = z
	.uuid()
	.describe("The transaction's id, from get_month for that same month");

const itemId = z
	.uuid()
	.describe("The item's id, from the items of the transaction in get_month");

const shareType = z
	.enum(SHARE_TYPES)
	.nullable()
	.optional()
	.describe(
		"How the user's own part is given: percent of the amount, or fixed for a number of pesos. Always send it together with shareValue, both with a value or both null"
	);

const shareValue = z
	.int()
	.nullable()
	.optional()
	.describe(
		"The user's own part, not the other person's: from 0 to 100 for percent, or whole pesos without a sign for fixed"
	);

const transactionFields = z.strictObject({
	sectionId: z
		.uuid()
		.describe(
			"The section it goes in, from the sections of that same month in get_month"
		),
	description: z
		.string()
		.describe(
			"Short name, up to 200 characters. For an installment write only the name of the purchase, without its number"
		),
	amount: z
		.int()
		.describe(
			"Full cost in whole pesos, before splitting it. It is normally positive, also for an expense: the section says if it is income or expense. Negative takes away from the section, like a debt that is being discounted. Use 0 for a transaction that will have items, and never send it for one that already has them, because it is the sum of its items"
		),
	shareType: shareType.describe(
		"How the user's own part is given: percent of the amount, or fixed for a number of pesos. Always send it together with shareValue. Null in both uses the default: the share of the section in an expense, the whole amount in an income. It does not apply to a transaction with items, where each item has its own share"
	),
	shareValue,
	paid: z
		.boolean()
		.optional()
		.describe("Whether it was already paid. Only for expenses"),
	date: z
		.string()
		.nullable()
		.optional()
		.describe(
			"Optional day, as YYYY-MM-DD. It can be outside of the month. Null for no date"
		),
	notes: z
		.string()
		.nullable()
		.optional()
		.describe("Free text, up to 2000 characters. Null for no notes"),
	sortOrder: z
		.int()
		.optional()
		.describe(
			"Position in the section, from 0. Omit it unless the user asks for a position: a new transaction goes last"
		),
	recurring: z
		.boolean()
		.optional()
		.describe(
			"Whether it repeats every month. It cannot be true together with installment"
		),
	installment: z
		.strictObject({
			number: z
				.int()
				.describe("Number of the installment paid in this month"),
			total: z.int().describe("How many installments the purchase has")
		})
		.optional()
		.describe(
			"For a purchase paid in installments, like number 3 of total 12. It can start at any number. Once set it cannot be corrected"
		),
	contactId: z
		.uuid()
		.nullable()
		.optional()
		.describe(
			"The contact who owes the transaction, from list_contacts. Use it in an income to say who owes it; null uses the default contact of the section. It is not who an expense is shared with: that is splitContactId. For an expense paid entirely for someone else, use a share of 0 and splitContactId instead"
		),
	splitContactId: z
		.uuid()
		.nullable()
		.optional()
		.describe(
			"The contact who gets the rest of a shared transaction, the amount minus the user's own part, from list_contacts. Null uses the default contact of the section in an expense, and nobody in an income"
		),
	debtor: z
		.strictObject({
			contactId: z
				.uuid()
				.describe("Who pays the user back, from list_contacts"),
			amount: z
				.int()
				.describe(
					"What they pay back in each installment, in whole pesos greater than 0"
				),
			sectionId: z
				.uuid()
				.describe(
					"The income section of that same month where what they pay back is added"
				)
		})
		.nullable()
		.optional()
		.describe(
			"Only for an installment: someone who pays the user back a part of it. It adds a separate income transaction with that amount, so do not create it by hand. Null for nobody"
		)
});

const itemFields = z.strictObject({
	description: z.string().describe("What was bought, up to 200 characters"),
	amount: z
		.int()
		.describe(
			"Full cost in whole pesos, before splitting it. Negative takes away from the sum of the transaction"
		),
	shareType: shareType.describe(
		"How the user's own part of this item is given: percent of the amount, or fixed for a number of pesos. Always send it together with shareValue. Null in both means the whole item belongs to the user: the share of the transaction and of its section do not apply to items"
	),
	shareValue,
	date: z
		.string()
		.describe(
			"Day of the purchase, as YYYY-MM-DD. It can be outside of the month"
		)
});

const items = z
	.array(itemFields)
	.describe(
		`From 1 to ${MAX_ITEMS_PER_CALL} items. They are all saved or none is, and an error names the position of the item that fails, counting from 0`
	);

const expectedTotal = z
	.int()
	.optional()
	.describe(
		"What the items of this call must add up to, in whole pesos, like the total printed on a statement. If they do not, nothing is saved. Take it from the source, never by adding the items yourself, and omit it if the source has no total"
	);

const transactionTarget = monthInput.extend({ transactionId });

const itemTarget = transactionTarget.extend({ itemId });

export const createTransactionInput = monthInput
	.extend({
		transaction: transactionFields.extend({
			recurring: transactionFields.shape.recurring.describe(
				"Whether it repeats every month. When omitted it takes the recurringByDefault of its section. It cannot be true together with installment"
			)
		}),
		items: items
			.optional()
			.describe(
				`The detail of the transaction, from 1 to ${MAX_ITEMS_PER_CALL} items. Only with amount 0, because the amount becomes their sum. The transaction and its items are all saved or none is, and an error names the position of the item that fails, counting from 0`
			),
		expectedTotal,
		scope: seriesScope
	})
	.strict();

export const updateTransactionInput = transactionTarget
	.extend({
		changes: transactionFields
			.partial()
			.extend({
				recurring: transactionFields.shape.recurring.describe(
					"true makes it repeat from this month on. false stops the series of a recurring transaction or of an installment and deletes its transactions of the later months, whatever the scope is. Omit it to leave it as it is"
				),
				installment: transactionFields.shape.installment.describe(
					"Turns a transaction that does not repeat into that installment, like number 3 of total 12. It is rejected if it already repeats or is an installment"
				),
				debtor: transactionFields.shape.debtor.describe(
					"Only for an installment: someone who pays the user back a part of it, as a separate income transaction. Null removes the debtor and deletes that income transaction"
				)
			})
			.describe(
				"Only the fields that change. An omitted field stays as it is, and null clears it"
			),
		scope: seriesScope
	})
	.strict();

export const deleteTransactionInput = transactionTarget
	.extend({ scope: seriesScope })
	.strict();

export const addItemInput = transactionTarget
	.extend({ item: itemFields })
	.strict();

export const addItemsInput = transactionTarget
	.extend({ items, expectedTotal })
	.strict();

export const updateItemInput = itemTarget
	.extend({
		changes: itemFields
			.partial()
			.describe(
				"Only the fields that change. An omitted field stays as it is, and null clears the share"
			)
	})
	.strict();

export const deleteItemInput = itemTarget.strict();

export const paySectionInput = monthInput
	.extend({
		sectionId: z
			.uuid()
			.describe(
				"The expense section's id, from the sections of that same month in get_month"
			)
	})
	.strict();
