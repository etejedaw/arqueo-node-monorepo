import { Expose, Type } from "class-transformer";

import { DebtLineItemResponse } from "./debt-line-item.response";
import { SummaryInstallmentResponse } from "./summary-installment.response";

export class DebtLineResponse {
	@Expose() readonly sectionType: "income" | "expense";
	@Expose() readonly description: string;
	@Expose() readonly date: string | null;
	@Expose() readonly amount: number;

	@Expose()
	@Type(() => SummaryInstallmentResponse)
	readonly installment: SummaryInstallmentResponse | null;

	@Expose()
	@Type(() => DebtLineItemResponse)
	readonly items: DebtLineItemResponse[];
}
