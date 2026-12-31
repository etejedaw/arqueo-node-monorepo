import type { RegisteredPayment } from "./registered-payment.interface";

export interface HistoryPayment extends RegisteredPayment {
	isLatest: boolean;
}
