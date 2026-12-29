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

import { type Contact } from "../../../../../core/models";
import { DeleteContactDialog } from "./delete-contact-dialog";

const CONTACT_URL = "/api/v1/contacts/c-pedro";
const pedro: Contact = {
	id: "c-pedro",
	name: "Pedro",
	alias: null,
	email: null,
	sharedByEmail: false,
	createdAt: "2026-12-01T12:00:00.000Z",
	updatedAt: "2026-12-01T12:00:00.000Z",
	deletedAt: "2026-12-08T12:00:00.000Z"
};

describe("DeleteContactDialog", () => {
	let close: ReturnType<typeof vi.fn>;
	let httpTesting: HttpTestingController;

	beforeEach(async () => {
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({
				matches: false,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn()
			}))
		);
		close = vi.fn();
		await render(DeleteContactDialog, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{
					provide: NgpDialogRef,
					useValue: { data: { contact: pedro }, close }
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
		return screen.getByRole("button", { name: /^Elimina/ });
	}

	it("warns that it is final and that a contact in some month stays", () => {
		expect(
			screen.getByRole("dialog", { name: "Eliminar a Pedro" })
		).toHaveAccessibleDescription(
			/Se borra para siempre.*algún mes no se podrá eliminar/
		);
	});

	it("deletes the contact once, even when it is confirmed twice", async () => {
		const user = userEvent.setup();

		await user.dblClick(confirmButton());
		const request = httpTesting.expectOne(CONTACT_URL);
		expect(request.request.method).toBe("DELETE");
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(close).not.toHaveBeenCalled();
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
	});

	it("deletes nothing when it is cancelled", async () => {
		await userEvent
			.setup()
			.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: false });
	});

	it.each([
		[404, "CONTACT_NOT_FOUND"],
		[409, "CONTACT_IN_USE"],
		[409, "CONTACT_STILL_ACTIVE"]
	])(
		"closes and asks for the current list after a %i %s",
		async (status, code) => {
			await userEvent.setup().click(confirmButton());
			httpTesting
				.expectOne(CONTACT_URL)
				.flush(
					{ statusCode: status, code, message: code },
					{ status, statusText: "Error" }
				);

			expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
		}
	);

	it("stays open to try again after a server failure", async () => {
		const user = userEvent.setup();
		await user.click(confirmButton());
		httpTesting
			.expectOne(CONTACT_URL)
			.flush(null, { status: 500, statusText: "Error" });
		expect(close).not.toHaveBeenCalled();

		await user.click(confirmButton());
		httpTesting
			.expectOne(CONTACT_URL)
			.flush(null, { status: 204, statusText: "No Content" });

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
	});
});
