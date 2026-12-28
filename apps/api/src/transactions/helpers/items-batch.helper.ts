import type { CreateTransactionItemDto } from "../dto/create-transaction-item.dto";
import type { ItemsBatch } from "../interfaces/items-batch.interface";
import { MAX_AMOUNT } from "../transactions.constants";
import {
	InvalidItemShareError,
	ItemsTotalMismatchError,
	TransactionAmountOutOfRangeError,
	TransactionShareOutOfRangeError
} from "../transactions.errors";
import type { NewTransactionItem } from "../types/new-transaction-item.type";
import type { ShareableItem } from "../types/shareable-item.type";
import { isValidShare, totalItemShare } from "./my-share.helper";

const MAX_TOTAL = BigInt(MAX_AMOUNT);

export function assertValidBatch({ items, expectedTotal }: ItemsBatch): void {
	items.forEach(({ shareType = null, shareValue = null }, position) => {
		if (!isValidShare({ shareType, shareValue }))
			throw new InvalidItemShareError(shareType, shareValue, position);
	});

	const total = totalAmount(items);
	if (expectedTotal !== undefined && total !== BigInt(expectedTotal))
		throw new ItemsTotalMismatchError(total, expectedTotal);
}

export function newItemsOf(
	transactionId: string,
	items: CreateTransactionItemDto[],
	createdAt: Date
): NewTransactionItem[] {
	return items.map(
		({ shareType = null, shareValue = null, ...fields }, position) => ({
			...fields,
			shareType,
			shareValue,
			transactionId,
			createdAt: new Date(createdAt.getTime() + position)
		})
	);
}

export function amountFromItems(
	transactionId: string,
	items: ShareableItem[]
): number {
	const total = totalAmount(items);
	if (isOutOfRange(total))
		throw new TransactionAmountOutOfRangeError(transactionId);
	if (isOutOfRange(totalItemShare(items)))
		throw new TransactionShareOutOfRangeError(transactionId);

	return Number(total);
}

export function isOutOfRange(total: bigint): boolean {
	return total > MAX_TOTAL || total < -MAX_TOTAL;
}

function totalAmount(items: Pick<ShareableItem, "amount">[]): bigint {
	return items.reduce((total, { amount }) => total + BigInt(amount), 0n);
}
