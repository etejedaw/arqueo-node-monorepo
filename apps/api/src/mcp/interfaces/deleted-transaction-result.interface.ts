import type { RemovedTransaction } from "../../transactions/interfaces/removed-transaction.interface";
import type { DoneResult } from "./done-result.interface";

export interface DeletedTransactionResult
	extends DoneResult, RemovedTransaction {}
