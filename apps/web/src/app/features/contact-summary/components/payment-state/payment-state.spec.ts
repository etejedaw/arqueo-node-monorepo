import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import {
	type SummaryPayment,
	type SummaryPaymentStatus
} from "../../../../core/models";
import { AmountsService } from "../../../../core/services/amounts";
import { PaymentState } from "./payment-state";

const PAYMENTS: Record<SummaryPaymentStatus, SummaryPayment> = {
	unpaid: { status: "unpaid", paid: 0, pending: 358000 },
	paid: { status: "paid", paid: 358000, pending: 0 },
	underpaid: { status: "underpaid", paid: 350000, pending: 8000 },
	overpaid: { status: "overpaid", paid: 360000, pending: -2000 }
};

describe("PaymentState", () => {
	async function show(
		status: SummaryPaymentStatus,
		inputs: { compact?: boolean; versionNumber?: number } = {}
	) {
		const { fixture } = await render(PaymentState, {
			providers: [provideAppLocale()],
			inputs: { payment: PAYMENTS[status], ...inputs }
		});
		return fixture;
	}

	it("says nothing without payments", async () => {
		const fixture = await show("unpaid");
		expect(fixture.nativeElement).toHaveTextContent("");
	});

	it.each([
		["paid" as const, "Pagado"],
		["underpaid" as const, "Pagó $350.000 (versión 1), faltan $8.000"],
		["overpaid" as const, "Pagó $360.000 (versión 1), $2.000 a su favor"]
	])("tells %s in words", async (status, text) => {
		await show(status, { versionNumber: 1 });
		expect(screen.getByText(text)).toBeInTheDocument();
	});

	it.each([
		["paid" as const, "Pagado"],
		["underpaid" as const, "Faltan $8.000"],
		["overpaid" as const, "$2.000 a favor"]
	])("tells %s in a few words", async (status, text) => {
		await show(status, { compact: true });
		expect(screen.getByText(text)).toBeInTheDocument();
	});

	it.each(["underpaid" as const, "overpaid" as const])(
		"does not give away who owes with hidden amounts when %s",
		async status => {
			const fixture = await show(status);
			const amounts = fixture.debugElement.injector.get(AmountsService);
			if (!amounts.hidden()) {
				amounts.toggle();
			}
			expect(
				await screen.findByText("Pago con diferencia")
			).toBeInTheDocument();
			expect(screen.queryByText(/falta|favor/)).not.toBeInTheDocument();
		}
	);
});
