import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { NgpDialogRef } from "ng-primitives/dialog";

import { ChangeEmailDialog } from "./change-email-dialog";

describe("ChangeEmailDialog", () => {
	const close = vi.fn();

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
		await render(ChangeEmailDialog, {
			providers: [
				{
					provide: NgpDialogRef,
					useValue: {
						data: {
							currentEmail: "ada@arqueo.local",
							newEmail: "ada@correo.cl"
						},
						close
					}
				}
			]
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("says which email works from now on and which one stops working", () => {
		expect(
			screen.getByRole("dialog", { name: "Cambiar tu email" })
		).toHaveAccessibleDescription(
			/con ada@correo\.cl, y ada@arqueo\.local dejará de servir/
		);
	});

	it.each([
		["Cambiar email", true],
		["Cancelar", false]
	])("answers when %s is pressed", async (name, confirmed) => {
		await userEvent.setup().click(screen.getByRole("button", { name }));

		expect(close).toHaveBeenCalledExactlyOnceWith({ confirmed });
	});
});
