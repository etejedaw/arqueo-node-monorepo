import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { NgpDialogRef } from "ng-primitives/dialog";

import { ToastService } from "../../../../core/services/toast";
import { DeleteMonthDialog } from "./delete-month-dialog";
import { type DeleteMonthData } from "./delete-month-dialog.model";

const MONTH_URL = "/api/v1/periods/2026/12";

describe("DeleteMonthDialog", () => {
	let close: ReturnType<typeof vi.fn>;
	let toastError: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({
				matches: false,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn()
			}))
		);
	});

	afterEach(() => {
		TestBed.inject(HttpTestingController).verify();
		vi.unstubAllGlobals();
	});

	async function renderDialog() {
		close = vi.fn();
		toastError = vi.fn();
		const data: DeleteMonthData = { month: { year: 2026, month: 12 } };
		await render(DeleteMonthDialog, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: ToastService, useValue: { error: toastError } },
				{ provide: NgpDialogRef, useValue: { data, close } }
			]
		});
		return TestBed.inject(HttpTestingController);
	}

	function confirmButton() {
		return screen.getByRole("button", { name: "Eliminar mes" });
	}

	it("names the month and warns what goes with it", async () => {
		await renderDialog();

		expect(
			screen.getByRole("dialog", { name: "Eliminar diciembre 2026" })
		).toHaveAccessibleDescription(
			"Se borrarán sus secciones, sus asientos y sus ajustes con contactos, y no se puede deshacer. Los otros meses no cambian."
		);
	});

	it("deletes the month with a single request and cannot be closed meanwhile", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderDialog();

		await user.click(confirmButton());
		const busy = screen.getByRole("button", { name: "Eliminando…" });
		expect(busy).toHaveAttribute("aria-busy", "true");
		await user.click(busy);
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(close).not.toHaveBeenCalled();

		const request = httpTesting.expectOne(MONTH_URL);
		expect(request.request.method).toBe("DELETE");
		request.flush(null, { status: 204, statusText: "No Content" });
		expect(close).toHaveBeenCalledExactlyOnceWith({ deleted: true });
	});

	it("takes a month that no longer exists as deleted, without an error", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderDialog();

		await user.click(confirmButton());
		httpTesting.expectOne(MONTH_URL).flush(
			{
				statusCode: 404,
				code: "PERIOD_NOT_FOUND",
				message: "The month does not exist"
			},
			{ status: 404, statusText: "Not Found" }
		);

		expect(close).toHaveBeenCalledExactlyOnceWith({ deleted: true });
		expect(toastError).not.toHaveBeenCalled();
	});

	it("stays open to try again when it fails", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderDialog();

		await user.click(confirmButton());
		httpTesting
			.expectOne(MONTH_URL)
			.flush(null, { status: 500, statusText: "Error" });

		expect(toastError).toHaveBeenCalledOnce();
		expect(close).not.toHaveBeenCalled();
		await user.click(
			await screen.findByRole("button", { name: "Eliminar mes" })
		);
		httpTesting
			.expectOne(MONTH_URL)
			.flush(null, { status: 204, statusText: "No Content" });
		expect(close).toHaveBeenCalledExactlyOnceWith({ deleted: true });
	});

	it("deletes nothing when it is cancelled", async () => {
		const user = userEvent.setup();
		await renderDialog();

		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(close).toHaveBeenCalledExactlyOnceWith({ deleted: false });
	});
});
