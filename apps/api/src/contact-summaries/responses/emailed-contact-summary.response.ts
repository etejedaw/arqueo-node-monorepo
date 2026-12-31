import { Expose, Type } from "class-transformer";

import { ContactSummaryResponse } from "./contact-summary.response";
import { LastSummaryEmailResponse } from "./last-summary-email.response";
import { SummaryPaymentStateResponse } from "./summary-payment-state.response";

export class EmailedContactSummaryResponse extends ContactSummaryResponse {
	@Expose() readonly revision: string;

	@Expose()
	@Type(() => SummaryPaymentStateResponse)
	readonly payment: SummaryPaymentStateResponse;

	@Expose()
	@Type(() => LastSummaryEmailResponse)
	readonly lastEmail: LastSummaryEmailResponse | null;
}
