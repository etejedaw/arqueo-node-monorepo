import { z } from "zod";

import { CONTACT_SCOPES } from "../contacts/types/contact-scope.type";

export const monthInput = z.object({
	year: z.int().describe("Four-digit year, like 2026"),
	month: z.int().min(1).max(12).describe("Month number, from 1 to 12")
});

export const contactsInput = z.object({
	scope: z
		.enum(CONTACT_SCOPES)
		.default("active")
		.describe("active, or all to include deactivated contacts")
});

export const contactSummaryInput = monthInput.extend({
	contactId: z.uuid().describe("The contact's id, from list_contacts")
});
