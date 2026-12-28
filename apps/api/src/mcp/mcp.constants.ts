export const MCP_SERVER_NAME = "arqueo";
export const MCP_SERVER_TITLE = "Arqueo";
export const MCP_SERVER_VERSION = "1.0.0";

export const MCP_INSTRUCTIONS = [
	"Arqueo is the user's personal finance ledger, kept month by month.",
	"Amounts are whole Chilean pesos (CLP) and may be negative.",
	"Each month has income and expense sections, and each section has transactions.",
	"A transaction can be shared: amount is the full cost and myShare is the part that belongs to the user. Use myShare for the user's own totals.",
	"Totals, balances and percentages come already calculated: report them as they are instead of adding transactions up.",
	"A section with countsInTotal set to false shows amounts that another section already includes, so they are not part of the month's totals.",
	"Transactions refer to sections and contacts by id: use the sections of the same month and list_contacts to find their names."
].join("\n");

export const READ_ONLY_TOOL = {
	readOnlyHint: true,
	openWorldHint: false
} as const;
