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

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { sectionFixture } from "../../testing/month-fixtures";
import { DeleteSectionDialog } from "./delete-section-dialog";
import { type DeleteSectionData } from "./delete-section-dialog.model";

describe("DeleteSectionDialog", () => {
	let close: ReturnType<typeof vi.fn>;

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

	async function renderDialog(rowCount: number, total = 0) {
		close = vi.fn();
		const data: DeleteSectionData = {
			month: { year: 2026, month: 12 },
			section: sectionFixture(),
			rowCount,
			total
		};
		await render(DeleteSectionDialog, {
			providers: [
				provideAppLocale(),
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: NgpDialogRef, useValue: { data, close } }
			]
		});
		return TestBed.inject(HttpTestingController);
	}

	it("confirms with a danger dialog and deletes the empty section", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderDialog(0);

		expect(
			screen.getByRole("dialog", { name: "Eliminar Hogar" })
		).toHaveAccessibleDescription(/Se quita solo de diciembre 2026/);
		await user.click(
			screen.getByRole("button", { name: "Eliminar sección" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections/s-home"
		);
		expect(request.request.method).toBe("DELETE");
		request.flush(null, { status: 204, statusText: "No Content" });
		expect(close).toHaveBeenCalledExactlyOnceWith({ deleted: true });
	});

	it.each([
		[
			4,
			320000,
			"Se eliminarán también sus 4 asientos de diciembre, por $320.000. Los otros meses no cambian."
		],
		[
			1,
			15000,
			"Se eliminará también su asiento de diciembre, por $15.000. Los otros meses no cambian."
		]
	])(
		"warns that %i entries go with the section and deletes them",
		async (rowCount, total, warning) => {
			const user = userEvent.setup();
			const httpTesting = await renderDialog(rowCount, total);

			expect(
				screen.getByRole("dialog", { name: "Eliminar Hogar" })
			).toHaveAccessibleDescription(warning);
			await user.click(
				screen.getByRole("button", {
					name: "Eliminar sección y asientos"
				})
			);

			httpTesting
				.expectOne(
					"/api/v1/periods/2026/12/sections/s-home?withTransactions=true"
				)
				.flush(null, { status: 204, statusText: "No Content" });
			expect(close).toHaveBeenCalledExactlyOnceWith({ deleted: true });
		}
	);

	it("asks to confirm without figures when the API says it has entries now", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderDialog(0);

		await user.click(
			screen.getByRole("button", { name: "Eliminar sección" })
		);
		httpTesting.expectOne("/api/v1/periods/2026/12/sections/s-home").flush(
			{
				statusCode: 409,
				code: "SECTION_NOT_EMPTY",
				message: "The section has rows"
			},
			{ status: 409, statusText: "Conflict" }
		);

		await waitFor(() =>
			expect(
				screen.getByRole("dialog", { name: "Eliminar Hogar" })
			).toHaveAccessibleDescription(
				"Ahora tiene asientos en diciembre, que se eliminarán también. Los otros meses no cambian."
			)
		);
		expect(close).not.toHaveBeenCalled();
		await user.click(
			screen.getByRole("button", { name: "Eliminar sección y asientos" })
		);
		httpTesting
			.expectOne(
				"/api/v1/periods/2026/12/sections/s-home?withTransactions=true"
			)
			.flush(null, { status: 204, statusText: "No Content" });
		expect(close).toHaveBeenCalledExactlyOnceWith({ deleted: true });
	});

	it("deletes nothing when it is cancelled", async () => {
		const user = userEvent.setup();
		await renderDialog(2, 1000);

		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(close).toHaveBeenCalledExactlyOnceWith({ deleted: false });
	});
});
