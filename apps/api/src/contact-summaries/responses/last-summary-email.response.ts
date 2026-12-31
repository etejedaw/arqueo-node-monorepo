import { Expose, Type } from "class-transformer";

import { SummaryVersionRefResponse } from "./summary-version-ref.response";

export class LastSummaryEmailResponse {
	@Expose() readonly sentAt: Date;
	@Expose() readonly to: string;
	@Expose() readonly cc: string[];
	@Expose() readonly hasChanged: boolean;

	@Expose()
	@Type(() => SummaryVersionRefResponse)
	readonly version: SummaryVersionRefResponse | null;
}
