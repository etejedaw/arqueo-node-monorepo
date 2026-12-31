import { Expose } from "class-transformer";

import { RegisteredPaymentResponse } from "./registered-payment.response";

export class HistoryPaymentResponse extends RegisteredPaymentResponse {
	@Expose() readonly isLatest: boolean;
}
