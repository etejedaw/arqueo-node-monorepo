import { OmitType } from "@nestjs/mapped-types";
import { Expose } from "class-transformer";

import { PropagatedTransactionResponse } from "../../transactions/responses/propagated-transaction.response";

export class CreatedTransactionResultResponse extends OmitType(
	PropagatedTransactionResponse,
	["items"] as const
) {
	@Expose() readonly itemCount: number;
	@Expose() readonly itemIds: string[];
}
