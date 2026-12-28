import { Injectable, UseFilters } from "@nestjs/common";
import type { McpContext } from "@nestjs/mcp";
import { Tool } from "@nestjs/mcp";

import { AdjustmentsService } from "../adjustments/adjustments.service";
import type { Adjustment } from "../adjustments/entities/adjustment.entity";
import { AdjustmentResponse } from "../adjustments/responses/adjustment.response";
import { Serialize } from "../common/decorators/serialize.decorator";
import { ContactsService } from "../contacts/contacts.service";
import type { Contact } from "../contacts/entities/contact.entity";
import { ContactResponse } from "../contacts/responses/contact.response";
import { CreateMonthDto } from "../months/dto/create-month.dto";
import type { MonthPeriod } from "../months/interfaces/month-period.interface";
import { MonthsService } from "../months/months.service";
import { PeriodResponse } from "../months/responses/period.response";
import { FINANCES_WRITE_SCOPE } from "../oauth/oauth.constants";
import { PeriodsService } from "../periods/periods.service";
import { CurrentMcpUser } from "./decorators/current-mcp-user.decorator";
import { CreateAdjustmentInputDto } from "./dto/create-adjustment-input.dto";
import { CreateContactInputDto } from "./dto/create-contact-input.dto";
import { DeleteAdjustmentInputDto } from "./dto/delete-adjustment-input.dto";
import { UpdateAdjustmentInputDto } from "./dto/update-adjustment-input.dto";
import { UpdateContactInputDto } from "./dto/update-contact-input.dto";
import { McpErrorsFilter } from "./filters/mcp-errors.filter";
import type { DoneResult } from "./interfaces/done-result.interface";
import type { McpUser } from "./interfaces/mcp-user.interface";
import {
	createAdjustmentInput,
	createContactInput,
	createMonthInput,
	deleteAdjustmentInput,
	updateAdjustmentInput,
	updateContactInput
} from "./ledger.schemas";
import { DESTRUCTIVE_TOOL, WRITE_TOOL } from "./mcp.constants";
import { DoneResultResponse } from "./responses/done-result.response";

@UseFilters(McpErrorsFilter)
@Injectable()
export class LedgerTools {
	constructor(
		private readonly monthsService: MonthsService,
		private readonly contactsService: ContactsService,
		private readonly periodsService: PeriodsService,
		private readonly adjustmentsService: AdjustmentsService
	) {}

	@Serialize(PeriodResponse)
	@Tool({
		name: "create_month",
		title: "Create a month",
		description:
			"Creates a month in the user's ledger. It is not empty: it copies the sections of the closest existing month (the latest one before it or, if there is none, the next one) and adds the transactions of the series that reach it, recurring ones and installments. Read it with get_month afterwards instead of adding those again. The user's first month starts without sections. If the month already exists it answers PERIOD_ALREADY_EXISTS and changes nothing: use that month. A month can only be deleted on the web, so create only the one the user asked for.",
		inputSchema: createMonthInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async createMonth(
		{ year, month }: CreateMonthDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<MonthPeriod> {
		return await this.monthsService.create(user.id, year, month);
	}

	@Serialize(ContactResponse)
	@Tool({
		name: "create_contact",
		title: "Add a contact",
		description:
			"Adds a person the user shares expenses or debts with. Look for them first with list_contacts and scope all, because names can repeat and nothing stops a duplicate. The email cannot repeat, not even that of a deactivated contact: it answers CONTACT_EMAIL_ALREADY_IN_USE. Contacts are deactivated, reactivated and deleted only on the web.",
		inputSchema: createContactInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async createContact(
		{ contact }: CreateContactInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<Contact> {
		return await this.contactsService.create(user.id, contact);
	}

	@Serialize(ContactResponse)
	@Tool({
		name: "update_contact",
		title: "Edit a contact",
		description:
			"Changes the name, alias or email of a contact, in every month where it appears. A deactivated contact cannot be edited and answers CONTACT_NOT_FOUND: the user has to reactivate it on the web first.",
		inputSchema: updateContactInput,
		annotations: DESTRUCTIVE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async updateContact(
		{ contactId, contact }: UpdateContactInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<Contact> {
		return await this.contactsService.update(user.id, contactId, contact);
	}

	@Serialize(AdjustmentResponse)
	@Tool({
		name: "create_adjustment",
		title: "Add an adjustment",
		description:
			"Adds a manual line to what a contact has to pay in a month, like a balance left from the month before. It does not count in the month's totals: use a transaction for an income or an expense. get_month does not show adjustments: check the ones the contact already has with get_contact_summary.",
		inputSchema: createAdjustmentInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async createAdjustment(
		{ year, month, adjustment }: CreateAdjustmentInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<Adjustment> {
		return await this.adjustmentsService.create(
			user.id,
			year,
			month,
			adjustment
		);
	}

	@Serialize(AdjustmentResponse)
	@Tool({
		name: "update_adjustment",
		title: "Edit an adjustment",
		description:
			"Changes the description, amount or order of an adjustment. Only get_contact_summary shows the adjustments of a month with their ids, one contact at a time: get_month does not include them. An adjustment cannot move to another contact or month: delete it and create it there.",
		inputSchema: updateAdjustmentInput,
		annotations: DESTRUCTIVE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async updateAdjustment(
		{ year, month, adjustmentId, adjustment }: UpdateAdjustmentInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<Adjustment> {
		const period = await this.periodsService.findOne(user.id, year, month);
		return await this.adjustmentsService.update(
			period.id,
			adjustmentId,
			adjustment
		);
	}

	@Serialize(DoneResultResponse)
	@Tool({
		name: "delete_adjustment",
		title: "Delete an adjustment",
		description:
			"Deletes an adjustment for good. Only get_contact_summary shows the adjustments of a month with their ids, one contact at a time: get_month does not include them. Tell the user its description and amount and confirm before deleting it.",
		inputSchema: deleteAdjustmentInput,
		annotations: DESTRUCTIVE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async deleteAdjustment(
		{ year, month, adjustmentId }: DeleteAdjustmentInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<DoneResult> {
		const period = await this.periodsService.findOne(user.id, year, month);
		await this.adjustmentsService.remove(period.id, adjustmentId);

		return { done: true };
	}
}
