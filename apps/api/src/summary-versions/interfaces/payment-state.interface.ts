import type { PaymentStatus } from "../types/payment-status.type";

export interface PaymentState {
	status: PaymentStatus;
	paid: number;
	pending: number;
}
