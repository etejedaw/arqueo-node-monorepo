import type { PaymentState } from "../interfaces/payment-state.interface";
import { PaymentOutOfRangeError } from "../summary-versions.errors";
import type { PaymentStatus } from "../types/payment-status.type";

export function pendingAmount(total: number, paid: number): number {
	const pending = total - paid;
	if (!Number.isSafeInteger(pending)) throw new PaymentOutOfRangeError();

	return pending;
}

export function paymentStateOf(
	total: number,
	paid: number | undefined
): PaymentState {
	if (paid === undefined)
		return { status: "unpaid", paid: 0, pending: total };

	const pending = pendingAmount(total, paid);

	return { status: statusOf(pending), paid, pending };
}

function statusOf(pending: number): PaymentStatus {
	if (pending === 0) return "paid";

	return pending > 0 ? "underpaid" : "overpaid";
}
