export const MCP_SERVER_NAME = "arqueo";
export const MCP_SERVER_TITLE = "Arqueo";
export const MCP_SERVER_VERSION = "1.0.0";

export const MAX_ITEMS_PER_CALL = 200;

export const MCP_INSTRUCTIONS = [
	"Arqueo is the user's personal finance ledger, kept month by month.",
	"Amounts are whole Chilean pesos (CLP) and may be negative.",
	"Each month has income and expense sections, and each section has transactions.",
	"A transaction can be shared: amount is the full cost and myShare is the part that belongs to the user. Use myShare for the user's own totals.",
	"Totals, balances and percentages come already calculated: report them as they are instead of adding transactions up.",
	"A section with countsInTotal set to false shows amounts that another section already includes, so they are not part of the month's totals.",
	"Read the month with get_month before writing, to reuse its ids and avoid duplicates. Change only what the user asked for.",
	"When the user adds a detail or a purchase to something that already exists as a transaction, add an item to that transaction instead of creating another one.",
	"To add two or more items, send them together: with add_items if the transaction already exists, or in the items of create_transaction if it does not. Use add_item only for a single one. When the source states its own total, like a card statement, send it as expectedTotal.",
	"A transaction has either its own amount or items, never both. If it has its own amount, explain it and ask the user before changing it.",
	"Repeating transactions and installments belong to a series: writing affects only the given month unless scope is following. Ask the user when it is not clear which one they want.",
	"A month with closedAt is closed: it can be read but not changed, and writing in it answers PERIOD_CLOSED. Only the user can close or reopen a month, on the web: tell them instead of writing in another month.",
	"Confirm with the user before deleting anything.",
	"Transactions refer to sections and contacts by id: use the sections of the same month and list_contacts to find their names."
].join("\n");

export const WRITE_TOOL = {
	readOnlyHint: false,
	destructiveHint: false,
	openWorldHint: false
} as const;

export const DESTRUCTIVE_TOOL = {
	readOnlyHint: false,
	destructiveHint: true,
	openWorldHint: false
} as const;

export const READ_ONLY_TOOL = {
	readOnlyHint: true,
	openWorldHint: false
} as const;
