import { Expose, Type } from "class-transformer";

import { DebtAdjustmentResponse } from "./debt-adjustment.response";

export class DebtAdjustmentGroupResponse {
	@Expose()
	@Type(() => DebtAdjustmentResponse)
	readonly lines: DebtAdjustmentResponse[];

	@Expose() readonly subtotal: number;
}
