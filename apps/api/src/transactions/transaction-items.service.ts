import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";

import { CreateTransactionItemDto } from "./dto/create-transaction-item.dto";
import { UpdateTransactionItemDto } from "./dto/update-transaction-item.dto";
import { Transaction } from "./entities/transaction.entity";
import { TransactionItem } from "./entities/transaction-item.entity";
import {
	assertValidBatch,
	isOutOfRange,
	newItemsOf
} from "./helpers/items-batch.helper";
import { isValidShare, totalItemShare } from "./helpers/my-share.helper";
import type { AddedItems } from "./interfaces/added-items.interface";
import type { ItemsBatch } from "./interfaces/items-batch.interface";
import type { ItemsTotal } from "./interfaces/items-total.interface";
import type { Share } from "./interfaces/share.interface";
import type { TransactionWithSeries } from "./interfaces/transaction-with-series.interface";
import {
	InvalidShareError,
	TransactionAmountOutOfRangeError,
	TransactionHasOwnAmountError,
	TransactionItemNotFoundError,
	TransactionShareOutOfRangeError
} from "./transactions.errors";
import { TransactionsService } from "./transactions.service";

@Injectable()
export class TransactionItemsService {
	constructor(
		@InjectRepository(TransactionItem)
		private readonly itemsRepository: Repository<TransactionItem>,
		private readonly transactionsService: TransactionsService
	) {}

	async create(
		periodId: string,
		transactionId: string,
		createTransactionItemDto: CreateTransactionItemDto
	): Promise<AddedItems> {
		const { shareType = null, shareValue = null } =
			createTransactionItemDto;
		this.assertValidShare({ shareType, shareValue });

		return await this.insertItems(periodId, transactionId, [
			createTransactionItemDto
		]);
	}

	async createMany(
		periodId: string,
		transactionId: string,
		batch: ItemsBatch
	): Promise<AddedItems> {
		assertValidBatch(batch);

		return await this.insertItems(periodId, transactionId, batch.items);
	}

	async update(
		periodId: string,
		transactionId: string,
		itemId: string,
		updateTransactionItemDto: UpdateTransactionItemDto
	): Promise<TransactionWithSeries> {
		return await this.itemsRepository.manager.transaction(
			async manager =>
				await this.transactionsService.trackNotices(
					manager,
					periodId,
					async () => {
						await this.transactionsService.lockForUpdate(
							manager,
							periodId,
							transactionId
						);
						const item = await this.findItem(
							manager,
							transactionId,
							itemId
						);
						manager.merge(
							TransactionItem,
							item,
							updateTransactionItemDto
						);
						this.assertValidShare(item);
						await manager.save(item);
						await this.updateTransactionAmount(
							manager,
							transactionId
						);

						return await this.transactionsService.findOne(
							periodId,
							transactionId,
							manager
						);
					}
				)
		);
	}

	async remove(
		periodId: string,
		transactionId: string,
		itemId: string
	): Promise<void> {
		await this.itemsRepository.manager.transaction(async manager => {
			await this.transactionsService.trackNotices(
				manager,
				periodId,
				async () => {
					await this.transactionsService.lockForUpdate(
						manager,
						periodId,
						transactionId
					);
					const item = await this.findItem(
						manager,
						transactionId,
						itemId
					);
					await manager.remove(item);
					await this.updateTransactionAmount(manager, transactionId);
				}
			);
		});
	}

	private async insertItems(
		periodId: string,
		transactionId: string,
		createTransactionItemDtos: CreateTransactionItemDto[]
	): Promise<AddedItems> {
		return await this.itemsRepository.manager.transaction(
			async manager =>
				await this.transactionsService.trackNotices(
					manager,
					periodId,
					async () => {
						const transaction =
							await this.transactionsService.lockForUpdate(
								manager,
								periodId,
								transactionId
							);
						await this.assertAcceptsItems(manager, transaction);
						const items = manager.create(
							TransactionItem,
							newItemsOf(
								transactionId,
								createTransactionItemDtos,
								new Date()
							)
						);
						await manager.save(items);
						await this.updateTransactionAmount(
							manager,
							transactionId
						);

						return {
							transaction: await this.transactionsService.findOne(
								periodId,
								transactionId,
								manager
							),
							itemIds: items.map(({ id }) => id)
						};
					}
				)
		);
	}

	private async assertAcceptsItems(
		manager: EntityManager,
		{ id, amount }: Transaction
	): Promise<void> {
		if (amount === 0) return;

		const hasItems = await manager.exists(TransactionItem, {
			where: { transactionId: id }
		});
		if (!hasItems) throw new TransactionHasOwnAmountError(id);
	}

	private async findItem(
		manager: EntityManager,
		transactionId: string,
		itemId: string
	): Promise<TransactionItem> {
		const item = await manager.findOne(TransactionItem, {
			where: { id: itemId, transactionId }
		});
		if (!item) throw new TransactionItemNotFoundError(itemId);

		return item;
	}

	private async updateTransactionAmount(
		manager: EntityManager,
		transactionId: string
	): Promise<void> {
		const result = await manager
			.createQueryBuilder(TransactionItem, "item")
			.select("SUM(item.amount)", "total")
			.where("item.transactionId = :transactionId", { transactionId })
			.getRawOne<ItemsTotal>();
		const amount = BigInt(result?.total ?? 0);
		if (isOutOfRange(amount))
			throw new TransactionAmountOutOfRangeError(transactionId);
		await this.assertShareInRange(manager, transactionId);

		await manager.update(
			Transaction,
			{ id: transactionId },
			{ amount: Number(amount) }
		);
	}

	private async assertShareInRange(
		manager: EntityManager,
		transactionId: string
	): Promise<void> {
		const items = await manager.find(TransactionItem, {
			where: { transactionId },
			select: { amount: true, shareType: true, shareValue: true }
		});
		if (isOutOfRange(totalItemShare(items)))
			throw new TransactionShareOutOfRangeError(transactionId);
	}

	private assertValidShare(share: Share): void {
		if (!isValidShare(share))
			throw new InvalidShareError(share.shareType, share.shareValue);
	}
}
