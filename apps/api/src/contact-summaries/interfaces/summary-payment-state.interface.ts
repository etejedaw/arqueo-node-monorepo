export interface SummaryPaymentState {
	status: "unpaid" | "paid" | "underpaid" | "overpaid";
	paid: number;
	pending: number;
}
