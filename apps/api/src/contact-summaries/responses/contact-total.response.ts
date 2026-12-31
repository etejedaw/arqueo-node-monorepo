import { Expose, Type } from "class-transformer";

import { SummaryContactResponse } from "./summary-contact.response";
import { SummaryPaymentStateResponse } from "./summary-payment-state.response";

export class ContactTotalResponse {
	@Expose()
	@Type(() => SummaryContactResponse)
	readonly contact: SummaryContactResponse;

	@Expose() readonly total: number;

	@Expose()
	@Type(() => SummaryPaymentStateResponse)
	readonly payment: SummaryPaymentStateResponse;
}
