import type { TransactionItem } from "../entities/transaction-item.entity";

export type NewTransactionItem = Pick<
	TransactionItem,
	| "transactionId"
	| "description"
	| "amount"
	| "shareType"
	| "shareValue"
	| "date"
	| "createdAt"
>;
