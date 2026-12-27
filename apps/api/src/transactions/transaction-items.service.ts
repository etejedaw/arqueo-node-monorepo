import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";

import { CreateTransactionItemDto } from "./dto/create-transaction-item.dto";
import { UpdateTransactionItemDto } from "./dto/update-transaction-item.dto";
import { Transaction } from "./entities/transaction.entity";
import { TransactionItem } from "./entities/transaction-item.entity";
import { isValidShare, totalItemShare } from "./helpers/my-share.helper";
import type { ItemsTotal } from "./interfaces/items-total.interface";
import type { Share } from "./interfaces/share.interface";
import type { TransactionWithSeries } from "./interfaces/transaction-with-series.interface";
import { MAX_AMOUNT } from "./transactions.constants";
import {
	InvalidShareError,
	TransactionAmountOutOfRangeError,
	TransactionHasOwnAmountError,
	TransactionItemNotFoundError,
	TransactionShareOutOfRangeError
} from "./transactions.errors";
import { TransactionsService } from "./transactions.service";

const MAX_TOTAL = BigInt(MAX_AMOUNT);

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
	): Promise<TransactionWithSeries> {
		const {
			shareType = null,
			shareValue = null,
			...fields
		} = createTransactionItemDto;
		this.assertValidShare({ shareType, shareValue });

		return await this.itemsRepository.manager.transaction(async manager => {
			const transaction = await this.transactionsService.lockForUpdate(
				manager,
				periodId,
				transactionId
			);
			await this.assertAcceptsItems(manager, transaction);
			const item = manager.create(TransactionItem, {
				...fields,
				shareType,
				shareValue,
				transactionId
			});
			await manager.save(item);
			await this.updateTransactionAmount(manager, transactionId);

			return await this.transactionsService.findOne(
				periodId,
				transactionId,
				manager
			);
		});
	}

	async update(
		periodId: string,
		transactionId: string,
		itemId: string,
		updateTransactionItemDto: UpdateTransactionItemDto
	): Promise<TransactionWithSeries> {
		return await this.itemsRepository.manager.transaction(async manager => {
			await this.transactionsService.lockForUpdate(
				manager,
				periodId,
				transactionId
			);
			const item = await this.findItem(manager, transactionId, itemId);
			manager.merge(TransactionItem, item, updateTransactionItemDto);
			this.assertValidShare(item);
			await manager.save(item);
			await this.updateTransactionAmount(manager, transactionId);

			return await this.transactionsService.findOne(
				periodId,
				transactionId,
				manager
			);
		});
	}

	async remove(
		periodId: string,
		transactionId: string,
		itemId: string
	): Promise<void> {
		await this.itemsRepository.manager.transaction(async manager => {
			await this.transactionsService.lockForUpdate(
				manager,
				periodId,
				transactionId
			);
			const item = await this.findItem(manager, transactionId, itemId);
			await manager.remove(item);
			await this.updateTransactionAmount(manager, transactionId);
		});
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

function isOutOfRange(total: bigint): boolean {
	return total > MAX_TOTAL || total < -MAX_TOTAL;
}
