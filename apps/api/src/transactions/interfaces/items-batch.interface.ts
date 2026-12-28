import type { CreateTransactionItemDto } from "../dto/create-transaction-item.dto";

export interface ItemsBatch {
	items: CreateTransactionItemDto[];
	expectedTotal?: number;
}
