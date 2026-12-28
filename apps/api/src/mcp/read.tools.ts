import { Injectable, UseFilters } from "@nestjs/common";
import type { McpContext } from "@nestjs/mcp";
import { Tool } from "@nestjs/mcp";

import { Serialize } from "../common/decorators/serialize.decorator";
import { ContactSummariesService } from "../contact-summaries/contact-summaries.service";
import type { MonthContactSummary } from "../contact-summaries/interfaces/month-contact-summary.interface";
import { ContactSummaryResponse } from "../contact-summaries/responses/contact-summary.response";
import { ContactsService } from "../contacts/contacts.service";
import { MonthsService } from "../months/months.service";
import { FINANCES_READ_SCOPE } from "../oauth/oauth.constants";
import { PeriodsService } from "../periods/periods.service";
import { SectionsService } from "../sections/sections.service";
import { TransactionsService } from "../transactions/transactions.service";
import { CurrentMcpUser } from "./decorators/current-mcp-user.decorator";
import { McpErrorsFilter } from "./filters/mcp-errors.filter";
import type { ContactsResult } from "./interfaces/contacts-result.interface";
import type { McpUser } from "./interfaces/mcp-user.interface";
import type { MonthResult } from "./interfaces/month-result.interface";
import type { MonthsResult } from "./interfaces/months-result.interface";
import { READ_ONLY_TOOL } from "./mcp.constants";
import { contactsInput, contactSummaryInput, monthInput } from "./mcp.schemas";
import { ContactsResultResponse } from "./responses/contacts-result.response";
import { MonthResultResponse } from "./responses/month-result.response";
import { MonthsResultResponse } from "./responses/months-result.response";
import type {
	ContactsInput,
	ContactSummaryInput,
	MonthInput
} from "./types/mcp-inputs.type";

@UseFilters(McpErrorsFilter)
@Injectable()
export class ReadTools {
	constructor(
		private readonly periodsService: PeriodsService,
		private readonly monthsService: MonthsService,
		private readonly sectionsService: SectionsService,
		private readonly transactionsService: TransactionsService,
		private readonly contactsService: ContactsService,
		private readonly contactSummariesService: ContactSummariesService
	) {}

	@Serialize(MonthsResultResponse)
	@Tool({
		name: "list_months",
		title: "List months",
		description:
			"Lists the months that exist in the user's ledger, past and future. Use it to know which months can be read and which are closed, the ones with closedAt.",
		annotations: READ_ONLY_TOOL,
		scopes: [FINANCES_READ_SCOPE]
	})
	async listMonths(
		_input: object,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<MonthsResult> {
		return { months: await this.periodsService.findAll(user.id) };
	}

	@Serialize(MonthResultResponse)
	@Tool({
		name: "get_month",
		title: "Get a month",
		description:
			"Returns a whole month: its summary (income, expenses, balance, pending expenses and the subtotal of each section), its sections and every transaction with its items, share, installment number and paid status.",
		inputSchema: monthInput,
		annotations: READ_ONLY_TOOL,
		scopes: [FINANCES_READ_SCOPE]
	})
	async getMonth(
		{ year, month }: MonthInput,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<MonthResult> {
		const period = await this.periodsService.findOne(user.id, year, month);
		const [summary, sections, transactions] = await Promise.all([
			this.monthsService.summarize(user.id, year, month),
			this.sectionsService.findAllByPeriod(period.id),
			this.transactionsService.findAllByPeriod(period.id)
		]);

		return {
			year,
			month,
			closedAt: period.closedAt,
			summary,
			sections,
			transactions
		};
	}

	@Serialize(ContactsResultResponse)
	@Tool({
		name: "list_contacts",
		title: "List contacts",
		description:
			"Lists the people the user shares expenses or debts with, with the ids that transactions and sections refer to.",
		inputSchema: contactsInput,
		annotations: READ_ONLY_TOOL,
		scopes: [FINANCES_READ_SCOPE]
	})
	async listContacts(
		{ scope }: ContactsInput,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<ContactsResult> {
		return { contacts: await this.contactsService.findAll(user.id, scope) };
	}

	@Serialize(ContactSummaryResponse)
	@Tool({
		name: "get_contact_summary",
		title: "Get what a contact owes in a month",
		description:
			"Returns how much a contact has to pay the user in a month, line by line: shared expenses, debts and manual adjustments. A negative total means the user owes the contact.",
		inputSchema: contactSummaryInput,
		annotations: READ_ONLY_TOOL,
		scopes: [FINANCES_READ_SCOPE]
	})
	async getContactSummary(
		{ year, month, contactId }: ContactSummaryInput,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<MonthContactSummary> {
		return await this.contactSummariesService.findOne(
			user.id,
			year,
			month,
			contactId
		);
	}
}
