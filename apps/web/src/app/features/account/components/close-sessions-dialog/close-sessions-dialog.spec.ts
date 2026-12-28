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

import { type SessionScope } from "../../../../core/models";
import { AuthService } from "../../../../core/services/auth";
import { ToastService } from "../../../../core/services/toast";
import { CloseSessionsDialog } from "./close-sessions-dialog";

const SESSIONS_URL = "/api/v1/users/me/sessions";
const NO_CONTENT = { status: 204, statusText: "No Content" };

describe("CloseSessionsDialog", () => {
	const toast = { success: vi.fn(), error: vi.fn() };
	const auth = { clearSession: vi.fn() };
	const close = vi.fn();
	let httpTesting: HttpTestingController;

	async function renderDialog(scope: SessionScope) {
		await render(CloseSessionsDialog, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: ToastService, useValue: toast },
				{ provide: AuthService, useValue: auth },
				{ provide: NgpDialogRef, useValue: { data: { scope }, close } }
			]
		});
		httpTesting = TestBed.inject(HttpTestingController);
		return userEvent.setup();
	}

	function confirmButton() {
		return screen.getByRole("button", { name: /^Cerra(r sesiones|ndo…)$/ });
	}

	beforeEach(() => {
		vi.clearAllMocks();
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
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	it("closes the other sessions once and keeps this one", async () => {
		const user = await renderDialog("others");
		expect(
			screen.getByRole("dialog", { name: "Cerrar las otras sesiones" })
		).toHaveAccessibleDescription(/En este sigues dentro/);

		await user.dblClick(confirmButton());
		httpTesting
			.expectOne(`${SESSIONS_URL}?scope=others`)
			.flush(null, NO_CONTENT);

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
		expect(toast.success).toHaveBeenCalledTimes(1);
		expect(auth.clearSession).not.toHaveBeenCalled();
	});

	it("leaves the app after closing every session", async () => {
		const user = await renderDialog("all");
		expect(
			screen.getByRole("dialog", { name: "Cerrar todas las sesiones" })
		).toHaveAccessibleDescription(/también este/);

		await user.click(confirmButton());
		expect(auth.clearSession).not.toHaveBeenCalled();
		httpTesting
			.expectOne(`${SESSIONS_URL}?scope=all`)
			.flush(null, NO_CONTENT);

		expect(auth.clearSession).toHaveBeenCalledTimes(1);
	});

	it("stays open and in the session when it fails", async () => {
		const user = await renderDialog("all");

		await user.click(confirmButton());
		httpTesting
			.expectOne(`${SESSIONS_URL}?scope=all`)
			.flush(null, { status: 500, statusText: "Error" });

		expect(toast.error).toHaveBeenCalledTimes(1);
		expect(close).not.toHaveBeenCalled();
		expect(auth.clearSession).not.toHaveBeenCalled();
	});

	it("closes nothing when it is cancelled", async () => {
		const user = await renderDialog("others");

		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: false });
	});
});
