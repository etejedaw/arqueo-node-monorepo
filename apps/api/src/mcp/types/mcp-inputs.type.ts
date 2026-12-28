import type { z } from "zod";

import type {
	contactsInput,
	contactSummaryInput,
	monthInput
} from "../mcp.schemas";

export type MonthInput = z.infer<typeof monthInput>;
export type ContactsInput = z.infer<typeof contactsInput>;
export type ContactSummaryInput = z.infer<typeof contactSummaryInput>;
