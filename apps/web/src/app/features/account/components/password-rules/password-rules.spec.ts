import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";

import { PasswordRules } from "./password-rules";

describe("PasswordRules", () => {
	it("says in text which rules are met, not only with the icon and the color", async () => {
		await render(PasswordRules, {
			inputs: {
				rules: [
					{ label: "Entre 8 y 15 caracteres", isMet: true },
					{ label: "Las dos coinciden", isMet: false }
				]
			}
		});

		const [met, pending] = screen.getAllByRole("listitem");
		expect(met).toHaveTextContent("Entre 8 y 15 caracteres (cumplido)");
		expect(pending).toHaveTextContent("Las dos coinciden (pendiente)");
	});
});
