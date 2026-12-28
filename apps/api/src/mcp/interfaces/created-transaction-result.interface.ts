import type { PropagatedTransaction } from "../../transactions/interfaces/propagated-transaction.interface";

export interface CreatedTransactionResult extends Omit<
	PropagatedTransaction,
	"items"
> {
	itemCount: number;
	itemIds: string[];
}
