import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type Period } from "../../../../core/models";
import { MissingMonth } from "./missing-month";

describe("MissingMonth", () => {
	async function renderMissing(
		creating = false,
		periods: Period[] = [
			{ id: "p-nov", year: 2026, month: 11, closedAt: null }
		]
	) {
		const create = vi.fn();
		await render(MissingMonth, {
			inputs: {
				month: { year: 2026, month: 12 },
				periods,
				creating
			},
			on: { create }
		});
		return create;
	}

	it("says the month does not exist and what creating it copies", async () => {
		await renderMissing();

		expect(
			screen.getByRole("heading", {
				name: "Diciembre 2026 todavía no existe"
			})
		).toBeInTheDocument();
		expect(
			screen.getByText(
				/se copian las secciones de noviembre 2026 y los asientos/
			)
		).toBeInTheDocument();
	});

	it("says a month before all the others has no entries", async () => {
		await renderMissing(false, [
			{ id: "p-jan", year: 2027, month: 1, closedAt: null }
		]);

		expect(
			screen.getByText(
				/secciones de enero 2027, el más cercano, pero nace sin asientos/
			)
		).toBeInTheDocument();
	});

	it("creates the month once", async () => {
		const user = userEvent.setup();
		const create = await renderMissing();

		await user.click(
			screen.getByRole("button", { name: "Crear diciembre 2026" })
		);

		expect(create).toHaveBeenCalledOnce();
	});

	it("shows the progress and ignores clicks while creating", async () => {
		const user = userEvent.setup();
		const create = await renderMissing(true);

		const button = screen.getByRole("button", {
			name: "Creando diciembre 2026…"
		});
		expect(button).toHaveAttribute("aria-busy", "true");
		await user.click(button);

		expect(create).not.toHaveBeenCalled();
	});
});
