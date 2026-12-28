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

import { type ConnectedApp } from "../../../../core/models";
import { ToastService } from "../../../../core/services/toast";
import { DisconnectAppDialog } from "./disconnect-app-dialog";

const CONNECTION_URL = "/api/v1/oauth/connections/k-claude";
const claude: ConnectedApp = {
	id: "k-claude",
	clientName: "Claude",
	clientHost: "claude.ai",
	scopes: ["finances:read", "finances:write"],
	createdAt: "2026-12-01T12:00:00.000Z",
	expiresAt: "2026-12-31T12:00:00.000Z"
};

describe("DisconnectAppDialog", () => {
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
		await render(DisconnectAppDialog, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: ToastService, useValue: toast },
				{
					provide: NgpDialogRef,
					useValue: { data: { app: claude }, close }
				}
			]
		});
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	function confirmButton() {
		return screen.getByRole("button", { name: /^Descone/ });
	}

	it("says what happens to the app and to what it wrote", () => {
		expect(
			screen.getByRole("dialog", { name: "Desconectar Claude" })
		).toHaveAccessibleDescription(
			/de inmediato.*Lo que ya anotó se queda como está/
		);
	});

	it("disconnects once, even when it is confirmed twice", async () => {
		const user = userEvent.setup();

		await user.dblClick(confirmButton());
		const request = httpTesting.expectOne(CONNECTION_URL);
		expect(request.request.method).toBe("DELETE");
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(close).not.toHaveBeenCalled();
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
		expect(toast.success).toHaveBeenCalledWith("Desconectaste Claude.");
	});

	it("disconnects nothing when it is cancelled", async () => {
		await userEvent
			.setup()
			.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: false });
	});

	it("closes and asks for the current list when it was already gone", async () => {
		await userEvent.setup().click(confirmButton());
		httpTesting.expectOne(CONNECTION_URL).flush(
			{
				statusCode: 404,
				code: "OAUTH_CONNECTION_NOT_FOUND",
				message: "The connection does not exist"
			},
			{ status: 404, statusText: "Not Found" }
		);

		expect(toast.error).toHaveBeenCalledWith(
			"Esa app ya no está conectada."
		);
		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
	});

	it("stays open to try again after a server failure", async () => {
		const user = userEvent.setup();
		await user.click(confirmButton());
		httpTesting
			.expectOne(CONNECTION_URL)
			.flush(null, { status: 500, statusText: "Error" });
		expect(toast.error).toHaveBeenCalledWith(
			"No se pudo desconectar la app. Inténtalo de nuevo."
		);
		expect(close).not.toHaveBeenCalled();

		await user.click(confirmButton());
		httpTesting
			.expectOne(CONNECTION_URL)
			.flush(null, { status: 204, statusText: "No Content" });

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
	});
});
