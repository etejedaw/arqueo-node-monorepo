import { Expose, Type } from "class-transformer";

import { MonthSummaryResponse } from "../../months/responses/month-summary.response";
import { SectionResponse } from "../../sections/responses/section.response";
import { TransactionResponse } from "../../transactions/responses/transaction.response";

export class MonthResultResponse {
	@Expose() readonly year: number;
	@Expose() readonly month: number;
	@Expose() readonly closedAt: Date | null;

	@Expose()
	@Type(() => MonthSummaryResponse)
	readonly summary: MonthSummaryResponse;

	@Expose()
	@Type(() => SectionResponse)
	readonly sections: SectionResponse[];

	@Expose()
	@Type(() => TransactionResponse)
	readonly transactions: TransactionResponse[];
}
