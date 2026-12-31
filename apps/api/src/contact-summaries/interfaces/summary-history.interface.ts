import type { HistoryEmail } from "./history-email.interface";
import type { HistoryPayment } from "./history-payment.interface";
import type { HistoryVersion } from "./history-version.interface";

export interface SummaryHistory {
	versions: HistoryVersion[];
	emails: HistoryEmail[];
	payments: HistoryPayment[];
}
