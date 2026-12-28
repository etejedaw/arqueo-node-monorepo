import type { TransactionWithSeries } from "./transaction-with-series.interface";

export interface AddedItems {
	transaction: TransactionWithSeries;
	itemIds: string[];
}
