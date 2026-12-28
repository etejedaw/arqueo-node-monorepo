import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { NgpDialogRef } from "ng-primitives/dialog";

import { ToastService } from "../../../../core/services/toast";
import {
	PRICI_ID,
	summaryFixture
} from "../../testing/contact-summary-fixtures";
import { SendSummaryDialog } from "./send-summary-dialog";

const EMAIL_URL = `/api/v1/periods/2026/12/contacts/${PRICI_ID}/summary/email`;

describe("SendSummaryDialog", () => {
	const toast = { success: vi.fn(), error: vi.fn() };
	let close: ReturnType<typeof vi.fn>;
	let httpTesting: HttpTestingController;

	beforeEach(async () => {
		vi.clearAllMocks();
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({
				matches: false,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn()
			}))
		);
		close = vi.fn();
		await render(SendSummaryDialog, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: ToastService, useValue: toast },
				{
					provide: NgpDialogRef,
					useValue: {
						data: {
							month: { year: 2026, month: 12 },
							contact: summaryFixture().contact
						},
						close
					}
				}
			]
		});
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	function sendButton() {
		return screen.getByRole("button", { name: /^Envia/ });
	}

	function fail(status: number, code: string) {
		httpTesting
			.expectOne(EMAIL_URL)
			.flush(
				{ statusCode: status, code, message: code },
				{ status, statusText: code }
			);
	}

	it("says what is sent and to which address", () => {
		expect(
			screen.getByRole("dialog", { name: "Enviar resumen a Prici" })
		).toHaveAccessibleDescription(
			"El resumen de diciembre 2026 le llegará a prici@example.com, tal como está ahora."
		);
	});

	it("sends once, even when it is confirmed twice", async () => {
		const user = userEvent.setup();

		await user.dblClick(sendButton());
		const request = httpTesting.expectOne(EMAIL_URL);
		expect(request.request.method).toBe("POST");
		expect(request.request.body).toEqual({ cc: [] });
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(close).not.toHaveBeenCalled();
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(toast.success).toHaveBeenCalledWith(
			"Enviamos el resumen a prici@example.com."
		);
		expect(close).toHaveBeenCalledExactlyOnceWith({
			contactChanged: false
		});
	});

	it("copies every address, separated in any usual way", async () => {
		const user = userEvent.setup();
		await user.type(
			screen.getByLabelText("CC (opcional)"),
			"ana@example.com, beto@example.com;caro@example.com "
		);
		await user.click(sendButton());

		const request = httpTesting.expectOne(EMAIL_URL);
		expect(request.request.body).toEqual({
			cc: ["ana@example.com", "beto@example.com", "caro@example.com"]
		});
		request.flush(null, { status: 204, statusText: "No Content" });
		expect(toast.success).toHaveBeenCalledWith(
			"Enviamos el resumen a prici@example.com, ana@example.com, beto@example.com, caro@example.com."
		);
	});

	it.each([
		["ana@example.com, beto", '"beto" no es un email válido.'],
		["a@x.cl b@x.cl c@x.cl d@x.cl", "Usa como máximo 3 correos en copia."]
	])("sends nothing with %s in copy", async (text, message) => {
		const user = userEvent.setup();
		const field = screen.getByLabelText("CC (opcional)");
		await user.type(field, text);
		await user.click(sendButton());

		await waitFor(() =>
			expect(field).toHaveAccessibleDescription(
				expect.stringContaining(message)
			)
		);
		expect(field).toHaveFocus();
		httpTesting.expectNone(EMAIL_URL);
	});

	it("sends nothing when it is cancelled", async () => {
		await userEvent
			.setup()
			.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(close).toHaveBeenCalledExactlyOnceWith({
			contactChanged: false
		});
	});

	it("stays open to try again when the mail server fails", async () => {
		await userEvent.setup().click(sendButton());
		fail(502, "MAIL_SEND_ERROR");

		expect(toast.error).toHaveBeenCalledWith(
			"No pudimos enviar el correo. Inténtalo de nuevo más tarde."
		);
		expect(close).not.toHaveBeenCalled();
		await waitFor(() =>
			expect(sendButton()).not.toHaveAttribute("aria-busy")
		);
	});

	it.each([
		[404, "CONTACT_NOT_FOUND"],
		[409, "CONTACT_WITHOUT_EMAIL"]
	])(
		"closes and asks for the current contact after a %i",
		async (status, code) => {
			await userEvent.setup().click(sendButton());
			fail(status, code);

			expect(close).toHaveBeenCalledExactlyOnceWith({
				contactChanged: true
			});
		}
	);
});
