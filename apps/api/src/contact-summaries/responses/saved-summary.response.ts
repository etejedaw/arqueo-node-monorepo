import { Expose, Type } from "class-transformer";

import { SavedSummaryAdjustmentGroupResponse } from "./saved-summary-adjustment-group.response";
import { SavedSummaryLineGroupResponse } from "./saved-summary-line-group.response";

export class SavedSummaryResponse {
	@Expose() readonly number: number;
	@Expose() readonly total: number;
	@Expose() readonly createdAt: Date;
	@Expose() readonly contactName: string;

	@Expose()
	@Type(() => SavedSummaryLineGroupResponse)
	readonly shared: SavedSummaryLineGroupResponse;

	@Expose()
	@Type(() => SavedSummaryLineGroupResponse)
	readonly owed: SavedSummaryLineGroupResponse;

	@Expose()
	@Type(() => SavedSummaryAdjustmentGroupResponse)
	readonly adjustments: SavedSummaryAdjustmentGroupResponse;
}
