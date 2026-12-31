import { Expose, Type } from "class-transformer";

import { SummaryInstallmentResponse } from "./summary-installment.response";
import { SummaryLineItemResponse } from "./summary-line-item.response";

export class SavedSummaryLineResponse {
	@Expose() readonly transactionId: string;
	@Expose() readonly sectionType: "income" | "expense";
	@Expose() readonly description: string;
	@Expose() readonly date: string | null;

	@Expose()
	@Type(() => SummaryInstallmentResponse)
	readonly installment: SummaryInstallmentResponse | null;

	@Expose() readonly amount: number;

	@Expose()
	@Type(() => SummaryLineItemResponse)
	readonly items: SummaryLineItemResponse[];
}
