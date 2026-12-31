import { Expose } from "class-transformer";

import { SummaryVersionRefResponse } from "./summary-version-ref.response";

export class HistoryVersionResponse extends SummaryVersionRefResponse {
	@Expose() readonly createdAt: Date;
}
