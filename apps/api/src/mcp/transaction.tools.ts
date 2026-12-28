import { Injectable, UseFilters } from "@nestjs/common";
import type { McpContext } from "@nestjs/mcp";
import { Tool } from "@nestjs/mcp";

import { Serialize } from "../common/decorators/serialize.decorator";
import { FINANCES_WRITE_SCOPE } from "../oauth/oauth.constants";
import { PeriodsService } from "../periods/periods.service";
import type { PropagatedTransaction } from "../transactions/interfaces/propagated-transaction.interface";
import type { TransactionWithSeries } from "../transactions/interfaces/transaction-with-series.interface";
import { PropagatedTransactionResponse } from "../transactions/responses/propagated-transaction.response";
import { TransactionResponse } from "../transactions/responses/transaction.response";
import { TransactionItemsService } from "../transactions/transaction-items.service";
import { TransactionsService } from "../transactions/transactions.service";
import { CurrentMcpUser } from "./decorators/current-mcp-user.decorator";
import { AddItemInputDto } from "./dto/add-item-input.dto";
import { CreateTransactionInputDto } from "./dto/create-transaction-input.dto";
import { DeleteTransactionInputDto } from "./dto/delete-transaction-input.dto";
import { ItemTargetInputDto } from "./dto/item-target-input.dto";
import { PaySectionInputDto } from "./dto/pay-section-input.dto";
import { UpdateItemInputDto } from "./dto/update-item-input.dto";
import { UpdateTransactionInputDto } from "./dto/update-transaction-input.dto";
import { McpErrorsFilter } from "./filters/mcp-errors.filter";
import type { DoneResult } from "./interfaces/done-result.interface";
import type { McpUser } from "./interfaces/mcp-user.interface";
import { DESTRUCTIVE_TOOL, WRITE_TOOL } from "./mcp.constants";
import { DoneResultResponse } from "./responses/done-result.response";
import {
	addItemInput,
	createTransactionInput,
	deleteItemInput,
	deleteTransactionInput,
	paySectionInput,
	updateItemInput,
	updateTransactionInput
} from "./transaction.schemas";

@UseFilters(McpErrorsFilter)
@Injectable()
export class TransactionTools {
	constructor(
		private readonly periodsService: PeriodsService,
		private readonly transactionsService: TransactionsService,
		private readonly transactionItemsService: TransactionItemsService
	) {}

	@Serialize(PropagatedTransactionResponse)
	@Tool({
		name: "create_transaction",
		title: "Add a transaction",
		description:
			"Adds an income or an expense to a section of a month. To add a purchase to a transaction that already exists, use add_item instead. A transaction has its own amount or items, never both: to detail it with items, create it with amount 0 and then use add_item. With scope following, a transaction that repeats or is an installment is also created in the later months that exist, and propagation says in which months it was applied and which were skipped for not having that section: tell the user about the skipped ones.",
		inputSchema: createTransactionInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async createTransaction(
		{ year, month, transaction, scope }: CreateTransactionInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<PropagatedTransaction> {
		const period = await this.periodsService.findOne(user.id, year, month);
		return await this.transactionsService.create(
			period,
			transaction,
			scope
		);
	}

	@Serialize(PropagatedTransactionResponse)
	@Tool({
		name: "update_transaction",
		title: "Edit a transaction",
		description:
			"Changes only the given fields of a transaction, also to mark it as paid, move it to another section or stop repeating it. The amount of a transaction with items cannot be changed here: change its items. With scope following, the description, amount, share, section, contacts and debtor also change in the later months of its series, while notes, date, paid and position never do. propagation says in which months it was applied and which were skipped: tell the user about the skipped ones. Setting recurring to false deletes the later transactions of the series, so confirm it with the user.",
		inputSchema: updateTransactionInput,
		annotations: DESTRUCTIVE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async updateTransaction(
		{
			year,
			month,
			transactionId,
			changes,
			scope
		}: UpdateTransactionInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<PropagatedTransaction> {
		const period = await this.periodsService.findOne(user.id, year, month);
		return await this.transactionsService.update(
			period,
			transactionId,
			changes,
			scope
		);
	}

	@Serialize(DoneResultResponse)
	@Tool({
		name: "delete_transaction",
		title: "Delete a transaction",
		description:
			"Deletes a transaction with all its items. It cannot be undone. With scope this, a transaction that repeats keeps its other months; with scope following, its later months are deleted too and it stops repeating.",
		inputSchema: deleteTransactionInput,
		annotations: DESTRUCTIVE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async deleteTransaction(
		{ year, month, transactionId, scope }: DeleteTransactionInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<DoneResult> {
		const period = await this.periodsService.findOne(user.id, year, month);
		await this.transactionsService.remove(period, transactionId, scope);

		return { done: true };
	}

	@Serialize(TransactionResponse)
	@Tool({
		name: "add_item",
		title: "Add an item to a transaction",
		description:
			"Adds a purchase to the detail of a transaction that already exists, and answers the whole transaction with its new amount, which is the sum of its items. It works if the transaction already has items or its amount is 0. If it has its own amount it answers TRANSACTION_HAS_OWN_AMOUNT: explain it and ask the user before changing that amount, because the items would replace it.",
		inputSchema: addItemInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async addItem(
		{ year, month, transactionId, item }: AddItemInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<TransactionWithSeries> {
		const period = await this.periodsService.findOne(user.id, year, month);
		return await this.transactionItemsService.create(
			period.id,
			transactionId,
			item
		);
	}

	@Serialize(TransactionResponse)
	@Tool({
		name: "update_item",
		title: "Edit an item of a transaction",
		description:
			"Changes only the given fields of an item, and answers the whole transaction with its amount recalculated.",
		inputSchema: updateItemInput,
		annotations: DESTRUCTIVE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async updateItem(
		{ year, month, transactionId, itemId, changes }: UpdateItemInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<TransactionWithSeries> {
		const period = await this.periodsService.findOne(user.id, year, month);
		return await this.transactionItemsService.update(
			period.id,
			transactionId,
			itemId,
			changes
		);
	}

	@Serialize(DoneResultResponse)
	@Tool({
		name: "delete_item",
		title: "Delete an item of a transaction",
		description:
			"Deletes an item and recalculates the amount of its transaction. It cannot be undone. The transaction stays even without items, with amount 0.",
		inputSchema: deleteItemInput,
		annotations: DESTRUCTIVE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async deleteItem(
		{ year, month, transactionId, itemId }: ItemTargetInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<DoneResult> {
		const period = await this.periodsService.findOne(user.id, year, month);
		await this.transactionItemsService.remove(
			period.id,
			transactionId,
			itemId
		);

		return { done: true };
	}

	@Serialize(DoneResultResponse)
	@Tool({
		name: "pay_section",
		title: "Mark a section as paid",
		description:
			"Marks every unpaid transaction of an expense section as paid in that month. The ones already paid keep their payment date. There is no way to unmark the whole section at once: to mark only one transaction, use update_transaction.",
		inputSchema: paySectionInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async paySection(
		{ year, month, sectionId }: PaySectionInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<DoneResult> {
		const period = await this.periodsService.findOne(user.id, year, month);
		await this.transactionsService.payAllInSection(period.id, sectionId);

		return { done: true };
	}
}
