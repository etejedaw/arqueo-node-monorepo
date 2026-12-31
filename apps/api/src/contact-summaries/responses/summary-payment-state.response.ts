import { Expose } from "class-transformer";

export class SummaryPaymentStateResponse {
	@Expose() readonly status: "unpaid" | "paid" | "underpaid" | "overpaid";
	@Expose() readonly paid: number;
	@Expose() readonly pending: number;
}
