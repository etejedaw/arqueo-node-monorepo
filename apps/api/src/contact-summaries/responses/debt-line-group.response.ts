import { Expose, Type } from "class-transformer";

import { DebtLineResponse } from "./debt-line.response";

export class DebtLineGroupResponse {
	@Expose()
	@Type(() => DebtLineResponse)
	readonly lines: DebtLineResponse[];

	@Expose() readonly subtotal: number;
}
