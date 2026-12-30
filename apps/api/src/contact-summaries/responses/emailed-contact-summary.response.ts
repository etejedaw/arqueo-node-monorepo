import { Expose, Type } from "class-transformer";

import { ContactSummaryResponse } from "./contact-summary.response";
import { LastSummaryEmailResponse } from "./last-summary-email.response";

export class EmailedContactSummaryResponse extends ContactSummaryResponse {
	@Expose()
	@Type(() => LastSummaryEmailResponse)
	readonly lastEmail: LastSummaryEmailResponse | null;
}
