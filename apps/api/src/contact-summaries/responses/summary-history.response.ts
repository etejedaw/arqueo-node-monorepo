import { Expose, Type } from "class-transformer";

import { HistoryEmailResponse } from "./history-email.response";
import { HistoryPaymentResponse } from "./history-payment.response";
import { HistoryVersionResponse } from "./history-version.response";

export class SummaryHistoryResponse {
	@Expose()
	@Type(() => HistoryVersionResponse)
	readonly versions: HistoryVersionResponse[];

	@Expose()
	@Type(() => HistoryEmailResponse)
	readonly emails: HistoryEmailResponse[];

	@Expose()
	@Type(() => HistoryPaymentResponse)
	readonly payments: HistoryPaymentResponse[];
}
