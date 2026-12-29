import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { PasswordReveal } from "./password-reveal";

describe("PasswordReveal", () => {
	async function renderPassword() {
		const user = userEvent.setup();
		await render(PasswordReveal, {
			inputs: { password: "clave-generada", userName: "Camila" }
		});
		return user;
	}

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("copies the password and says so", async () => {
		const user = await renderPassword();

		await user.click(
			screen.getByRole("button", { name: "Copiar contraseña" })
		);

		await expect(navigator.clipboard.readText()).resolves.toBe(
			"clave-generada"
		);
		expect(await screen.findByText(/^Copiada/)).toBeInTheDocument();
	});

	it("selects the password when the browser does not let it be copied", async () => {
		const user = await renderPassword();
		vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
			new Error("denied")
		);

		await user.click(
			screen.getByRole("button", { name: "Copiar contraseña" })
		);

		expect(
			await screen.findByText(/No se pudo copiar/)
		).toBeInTheDocument();
		expect(document.getSelection()?.toString()).toBe("clave-generada");
	});
});
