import { Expose, Type } from "class-transformer";

import { SavedSummaryLineResponse } from "./saved-summary-line.response";

export class SavedSummaryLineGroupResponse {
	@Expose()
	@Type(() => SavedSummaryLineResponse)
	readonly lines: SavedSummaryLineResponse[];

	@Expose() readonly subtotal: number;
}
