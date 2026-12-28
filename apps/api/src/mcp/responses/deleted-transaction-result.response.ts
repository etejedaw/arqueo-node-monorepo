import { Expose } from "class-transformer";

import { RemovedTransactionResponse } from "../../transactions/responses/removed-transaction.response";

export class DeletedTransactionResultResponse extends RemovedTransactionResponse {
	@Expose() readonly done: true;
}
