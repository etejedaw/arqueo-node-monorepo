import { Expose, Type } from "class-transformer";

import { CreditorResponse } from "./creditor.response";
import { DebtMonthResponse } from "./debt-month.response";

export class CreditorMonthsResponse extends CreditorResponse {
	@Expose()
	@Type(() => DebtMonthResponse)
	readonly months: DebtMonthResponse[];
}
