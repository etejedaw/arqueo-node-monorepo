import "@testing-library/jest-dom/vitest";

import { type HttpTestingController } from "@angular/common/http/testing";
import { screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import {
	paidHistoryFixture,
	PRICI_ID
} from "../../testing/contact-summary-fixtures";
import { failWith, renderDialog } from "../../testing/render-dialog";
import { UndoPaymentDialog } from "./undo-payment-dialog";

const PAYMENT_URL = `/api/v1/periods/2026/12/contacts/${PRICI_ID}/summary/payments/p-1`;

describe("UndoPaymentDialog", () => {
	let httpTesting: HttpTestingController;

	afterEach(() => {
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	async function open() {
		const opened = await renderDialog(UndoPaymentDialog, {
			month: { year: 2026, month: 12 },
			contactId: PRICI_ID,
			payment: paidHistoryFixture().payments[0]
		});
		httpTesting = opened.httpTesting;
		return { ...opened, user: userEvent.setup() };
	}

	function confirmButton() {
		return screen.getByRole("button", { name: "Sí, deshacer pago" });
	}

	it("undoes once, even when it is confirmed twice", async () => {
		const { user, close } = await open();
		await user.dblClick(confirmButton());

		httpTesting
			.expectOne({ method: "DELETE", url: PAYMENT_URL })
			.flush(null, { status: 204, statusText: "No Content" });
		expect(close).toHaveBeenCalledExactlyOnceWith({ isOutdated: true });
	});

	it("asks for the current history when it is no longer the last one", async () => {
		const { user, close } = await open();
		await user.click(confirmButton());
		httpTesting
			.expectOne(PAYMENT_URL)
			.flush(...failWith("PAYMENT_NOT_LATEST", 409));

		expect(close).toHaveBeenCalledExactlyOnceWith({ isOutdated: true });
	});

	it("says that the payment is already gone", async () => {
		const { user, close, toast } = await open();
		await user.click(confirmButton());
		httpTesting
			.expectOne(PAYMENT_URL)
			.flush(...failWith("PAYMENT_NOT_FOUND", 404));

		expect(toast.error).toHaveBeenCalledExactlyOnceWith(
			"Ese pago ya no existe."
		);
		expect(close).toHaveBeenCalledExactlyOnceWith({ isOutdated: true });
	});

	it("stays open to try again when the server fails", async () => {
		const { user, close, toast } = await open();
		await user.click(confirmButton());
		httpTesting
			.expectOne(PAYMENT_URL)
			.flush(null, { status: 500, statusText: "Error" });

		expect(toast.error).toHaveBeenCalledWith(
			"No se pudo deshacer el pago. Inténtalo de nuevo."
		);
		expect(close).not.toHaveBeenCalled();
	});

	it("keeps the payment when it is not confirmed", async () => {
		const { user, close } = await open();
		await user.click(screen.getByRole("button", { name: "No, volver" }));
		expect(close).toHaveBeenCalledExactlyOnceWith({ isOutdated: false });
	});
});
