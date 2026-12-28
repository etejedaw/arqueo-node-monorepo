import { Injectable, UseFilters } from "@nestjs/common";
import type { McpContext } from "@nestjs/mcp";
import { Tool } from "@nestjs/mcp";

import { Serialize } from "../common/decorators/serialize.decorator";
import { FINANCES_WRITE_SCOPE } from "../oauth/oauth.constants";
import { PeriodsService } from "../periods/periods.service";
import type { AddedItems } from "../transactions/interfaces/added-items.interface";
import type { PropagatedTransaction } from "../transactions/interfaces/propagated-transaction.interface";
import type { TransactionWithSeries } from "../transactions/interfaces/transaction-with-series.interface";
import { PropagatedTransactionResponse } from "../transactions/responses/propagated-transaction.response";
import { TransactionResponse } from "../transactions/responses/transaction.response";
import { TransactionItemsService } from "../transactions/transaction-items.service";
import { TransactionsService } from "../transactions/transactions.service";
import { CurrentMcpUser } from "./decorators/current-mcp-user.decorator";
import { AddItemInputDto } from "./dto/add-item-input.dto";
import { AddItemsInputDto } from "./dto/add-items-input.dto";
import { CreateTransactionInputDto } from "./dto/create-transaction-input.dto";
import { DeleteTransactionInputDto } from "./dto/delete-transaction-input.dto";
import { ItemTargetInputDto } from "./dto/item-target-input.dto";
import { PaySectionInputDto } from "./dto/pay-section-input.dto";
import { UpdateItemInputDto } from "./dto/update-item-input.dto";
import { UpdateTransactionInputDto } from "./dto/update-transaction-input.dto";
import { McpErrorsFilter } from "./filters/mcp-errors.filter";
import type { AddedItemsResult } from "./interfaces/added-items-result.interface";
import type { CreatedTransactionResult } from "./interfaces/created-transaction-result.interface";
import type { DeletedTransactionResult } from "./interfaces/deleted-transaction-result.interface";
import type { DoneResult } from "./interfaces/done-result.interface";
import type { McpUser } from "./interfaces/mcp-user.interface";
import { DESTRUCTIVE_TOOL, WRITE_TOOL } from "./mcp.constants";
import { AddedItemsResultResponse } from "./responses/added-items-result.response";
import { CreatedTransactionResultResponse } from "./responses/created-transaction-result.response";
import { DeletedTransactionResultResponse } from "./responses/deleted-transaction-result.response";
import { DoneResultResponse } from "./responses/done-result.response";
import {
	addItemInput,
	addItemsInput,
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

	@Serialize(CreatedTransactionResultResponse)
	@Tool({
		name: "create_transaction",
		title: "Add a transaction",
		description:
			"Adds an income or an expense to a section of a month. To add purchases to a transaction that already exists, use add_item or add_items instead. A transaction has its own amount or items, never both: to detail it with items, send them in items with amount 0. It answers the transaction with how many items it has and their ids in the order given, without repeating them. With scope following, a transaction that repeats or is an installment is also created in the later months that exist, and propagation says in which months it was applied and which were skipped for not having that section or, in closed, for being closed: tell the user about the ones where it was not applied.",
		inputSchema: createTransactionInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async createTransaction(
		{
			year,
			month,
			transaction,
			scope,
			items = [],
			expectedTotal
		}: CreateTransactionInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<CreatedTransactionResult> {
		const period = await this.periodsService.findOne(user.id, year, month);
		const created = await this.transactionsService.create(
			period,
			transaction,
			scope,
			{ items, expectedTotal }
		);

		return toCreatedTransactionResult(created);
	}

	@Serialize(PropagatedTransactionResponse)
	@Tool({
		name: "update_transaction",
		title: "Edit a transaction",
		description:
			"Changes only the given fields of a transaction, also to mark it as paid, move it to another section or stop repeating it. The amount of a transaction with items cannot be changed here: change its items. With scope following, the description, amount, share, section, contacts and debtor also change in the later months of its series, while notes, date, paid and position never do. propagation says in which months it was applied, which were skipped for not having that section and, in closed, which were left as they were for being closed: tell the user about the ones where it was not applied. Setting recurring to false deletes the later transactions of the series, so confirm it with the user.",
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

	@Serialize(DeletedTransactionResultResponse)
	@Tool({
		name: "delete_transaction",
		title: "Delete a transaction",
		description:
			"Deletes a transaction with all its items. It cannot be undone. With scope this, a transaction that repeats keeps its other months; with scope following, its later months are deleted too and it stops repeating, except in closed months, which propagation lists in closed: tell the user about them.",
		inputSchema: deleteTransactionInput,
		annotations: DESTRUCTIVE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async deleteTransaction(
		{ year, month, transactionId, scope }: DeleteTransactionInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<DeletedTransactionResult> {
		const period = await this.periodsService.findOne(user.id, year, month);
		const propagation = await this.transactionsService.remove(
			period,
			transactionId,
			scope
		);

		return { done: true, propagation };
	}

	@Serialize(AddedItemsResultResponse)
	@Tool({
		name: "add_item",
		title: "Add an item to a transaction",
		description:
			"Adds one purchase to the detail of a transaction that already exists; for two or more, use add_items. It answers the id of the new item and the new amount of the transaction, which is the sum of its items. It works if the transaction already has items or its amount is 0. If it has its own amount it answers TRANSACTION_HAS_OWN_AMOUNT: explain it and ask the user before changing that amount, because the items would replace it.",
		inputSchema: addItemInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async addItem(
		{ year, month, transactionId, item }: AddItemInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<AddedItemsResult> {
		const period = await this.periodsService.findOne(user.id, year, month);
		const added = await this.transactionItemsService.create(
			period.id,
			transactionId,
			item
		);

		return toAddedItemsResult(added);
	}

	@Serialize(AddedItemsResultResponse)
	@Tool({
		name: "add_items",
		title: "Add several items to a transaction",
		description:
			"Adds several purchases at once to the detail of a transaction that already exists: all of them are saved or none is. It answers the ids of the new items in the order given, and the new amount and item count of the whole transaction. It works if the transaction already has items or its amount is 0. If it has its own amount it answers TRANSACTION_HAS_OWN_AMOUNT: explain it and ask the user before changing that amount, because the items would replace it. If it answers ITEMS_TOTAL_MISMATCH, review the items against the source instead of changing expectedTotal.",
		inputSchema: addItemsInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async addItems(
		{ year, month, transactionId, items, expectedTotal }: AddItemsInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<AddedItemsResult> {
		const period = await this.periodsService.findOne(user.id, year, month);
		const added = await this.transactionItemsService.createMany(
			period.id,
			transactionId,
			{ items, expectedTotal }
		);

		return toAddedItemsResult(added);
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

function toAddedItemsResult({
	transaction,
	itemIds
}: AddedItems): AddedItemsResult {
	const { id, amount, myShare, items } = transaction;

	return {
		transactionId: id,
		amount,
		myShare,
		itemCount: items.length,
		itemIds
	};
}

function toCreatedTransactionResult({
	items,
	...transaction
}: PropagatedTransaction): CreatedTransactionResult {
	const inOrderGiven = items.toSorted(
		(one, other) => one.createdAt.getTime() - other.createdAt.getTime()
	);

	return {
		...transaction,
		itemCount: items.length,
		itemIds: inOrderGiven.map(({ id }) => id)
	};
}
