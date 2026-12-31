import { Expose, Type } from "class-transformer";

import { SavedSummaryAdjustmentResponse } from "./saved-summary-adjustment.response";

export class SavedSummaryAdjustmentGroupResponse {
	@Expose()
	@Type(() => SavedSummaryAdjustmentResponse)
	readonly lines: SavedSummaryAdjustmentResponse[];

	@Expose() readonly subtotal: number;
}
