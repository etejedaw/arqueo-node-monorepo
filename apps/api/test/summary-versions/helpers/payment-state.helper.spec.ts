import {
	paymentStateOf,
	pendingAmount
} from "../../../src/summary-versions/helpers/payment-state.helper";
import { PaymentOutOfRangeError } from "../../../src/summary-versions/summary-versions.errors";

describe("paymentStateOf", () => {
	it.each([
		[358_000, undefined, "unpaid", 0, 358_000],
		[350_000, 350_000, "paid", 350_000, 0],
		[358_000, 350_000, "underpaid", 350_000, 8_000],
		[340_000, 350_000, "overpaid", 350_000, -10_000],
		[-5_000, undefined, "unpaid", 0, -5_000],
		[-5_000, -5_000, "paid", -5_000, 0],
		[0, 0, "paid", 0, 0]
	])(
		"with a total of %s and %s paid is %s",
		(total, paid, status, sum, pending) => {
			expect(paymentStateOf(total, paid)).toEqual({
				status,
				paid: sum,
				pending
			});
		}
	);

	it("rejects a difference that cannot be shown exactly", () => {
		expect(() =>
			pendingAmount(Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER)
		).toThrow(PaymentOutOfRangeError);
	});
});
