import "@testing-library/jest-dom/vitest";

import { type HttpTestingController } from "@angular/common/http/testing";
import { screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type PaymentChoice } from "../../payment-choices.model";
import {
	PRICI_ID,
	summaryFixture
} from "../../testing/contact-summary-fixtures";
import { failWith, renderDialog } from "../../testing/render-dialog";
import { PaySummaryDialog } from "./pay-summary-dialog";
import { type PaySummaryData } from "./pay-summary-dialog.model";

const PAYMENTS_URL = `/api/v1/periods/2026/12/contacts/${PRICI_ID}/summary/payments`;
const SENT: PaymentChoice = {
	revision: "rev-1",
	total: 350000,
	isCurrent: false,
	isLastSent: true,
	version: { number: 1, wasSent: true, moment: "2026-12-28T15:00:00.000Z" }
};
const CURRENT: PaymentChoice = {
	revision: "rev-current",
	total: 358000,
	isCurrent: true,
	isLastSent: false,
	version: null
};

const SHARED: PaymentChoice = {
	revision: "rev-2",
	total: 355000,
	isCurrent: false,
	isLastSent: false,
	version: { number: 2, wasSent: false, moment: "2026-12-29T15:00:00.000Z" }
};

describe("PaySummaryDialog", () => {
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		vi.useFakeTimers({
			now: new Date("2026-12-30T15:00:00Z"),
			toFake: ["Date"]
		});
	});

	afterEach(() => {
		httpTesting.verify();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	async function open(extra: Partial<PaySummaryData> = {}) {
		const opened = await renderDialog(PaySummaryDialog, {
			month: { year: 2026, month: 12 },
			contact: summaryFixture().contact,
			payment: { status: "unpaid", paid: 0, pending: 358000 },
			choices: [CURRENT],
			...extra
		});
		httpTesting = opened.httpTesting;
		return { ...opened, user: userEvent.setup() };
	}

	function submitButton() {
		return screen.getByRole("button", {
			name: /^(Marcar como pagado|Guardando…)$/
		});
	}

	it("explains that it is not income", async () => {
		await open();
		expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
			"Prici cubrió su parte. Es solo una marca: no se suma a tus ingresos."
		);
		expect(screen.getByText("$358.000")).toBeInTheDocument();
	});

	it("lets the keyboard choose between what was sent and what there is now", async () => {
		const { user } = await open({ choices: [SENT, CURRENT] });
		const sent = screen.getByRole("radio", {
			name: "Versión 1 Enviada el 28 dic $350.000"
		});
		const current = screen.getByRole("radio", {
			name: "Resumen actual Como está ahora $358.000"
		});
		expect(sent).toBeChecked();

		await user.click(sent);
		await user.keyboard("{ArrowDown}");
		expect(current).toBeChecked();
		await user.click(submitButton());

		expect(httpTesting.expectOne(PAYMENTS_URL).request.body).toEqual({
			revision: "rev-current"
		});
	});

	it("starts on the last version sent, even when a newer one was shared", async () => {
		await open({ choices: [SHARED, SENT, CURRENT] });

		expect(screen.getByRole("radio", { name: /^Versión 1/ })).toBeChecked();
		expect(
			screen.getByRole("radio", {
				name: "Versión 2 Guardada el 29 dic $355.000"
			})
		).not.toBeChecked();
	});

	it("starts on the newest version when none of them was sent", async () => {
		await open({ choices: [SHARED, CURRENT] });

		expect(screen.getByRole("radio", { name: /^Versión 2/ })).toBeChecked();
		expect(
			screen.getByRole("group", {
				name: "El resumen cambió y hay más de una versión. ¿Cuál pagó?"
			})
		).toBeInTheDocument();
	});

	it("records once, even when it is confirmed twice", async () => {
		const { user, close, toast } = await open();

		await user.dblClick(submitButton());
		const request = httpTesting.expectOne(PAYMENTS_URL);
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(close).not.toHaveBeenCalled();
		request.flush({
			id: "p-1",
			paidAt: "2026-12-30T15:00:00.000Z",
			amount: 358000,
			versionNumber: 2
		});

		expect(toast.success).toHaveBeenCalledWith(
			"Marcamos la versión 2 como pagada."
		);
		expect(close).toHaveBeenCalledExactlyOnceWith({ isOutdated: true });
	});

	it.each([
		["SUMMARY_CHANGED", 409],
		["SUMMARY_ALREADY_PAID", 409],
		["CONTACT_NOT_FOUND", 404]
	])(
		"closes and asks for the current summary after %s",
		async (code, status) => {
			const { user, close } = await open();
			await user.click(submitButton());
			httpTesting
				.expectOne(PAYMENTS_URL)
				.flush(...failWith(code, status));

			expect(close).toHaveBeenCalledExactlyOnceWith({ isOutdated: true });
		}
	);

	it("stays open to try again when the server fails", async () => {
		const { user, close, toast } = await open();
		await user.click(submitButton());
		httpTesting
			.expectOne(PAYMENTS_URL)
			.flush(null, { status: 500, statusText: "Error" });

		expect(toast.error).toHaveBeenCalledWith(
			"No se pudo registrar el pago. Inténtalo de nuevo."
		);
		expect(close).not.toHaveBeenCalled();
		await waitFor(() =>
			expect(submitButton()).not.toHaveAttribute("aria-busy")
		);
	});

	it("records nothing when it is cancelled", async () => {
		const { user, close } = await open();
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(close).toHaveBeenCalledExactlyOnceWith({ isOutdated: false });
	});
});
