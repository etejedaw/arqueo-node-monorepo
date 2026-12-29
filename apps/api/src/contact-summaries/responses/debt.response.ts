import { Expose, Type } from "class-transformer";

import { CreditorResponse } from "./creditor.response";
import { DebtAdjustmentGroupResponse } from "./debt-adjustment-group.response";
import { DebtLineGroupResponse } from "./debt-line-group.response";
import { DebtMonthResponse } from "./debt-month.response";

export class DebtResponse extends DebtMonthResponse {
	@Expose()
	@Type(() => CreditorResponse)
	readonly creditor: CreditorResponse;

	@Expose()
	@Type(() => DebtLineGroupResponse)
	readonly shared: DebtLineGroupResponse;

	@Expose()
	@Type(() => DebtLineGroupResponse)
	readonly owed: DebtLineGroupResponse;

	@Expose()
	@Type(() => DebtAdjustmentGroupResponse)
	readonly adjustments: DebtAdjustmentGroupResponse;
}
