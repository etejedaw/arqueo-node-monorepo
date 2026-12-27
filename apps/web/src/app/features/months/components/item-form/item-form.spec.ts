import "@testing-library/jest-dom/vitest";

import { signal } from "@angular/core";
import { render, screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { type TransactionItem } from "../../../../core/models";
import { ViewportService } from "../../../../core/services/viewport";
import { ItemForm } from "./item-form";

const jumbo: TransactionItem = {
	id: "i-jumbo",
	description: "Jumbo",
	amount: 98050,
	shareType: "percent",
	shareValue: 50,
	myShare: 49025,
	date: "2026-12-08"
};

describe("ItemForm", () => {
	async function renderForm(
		item: TransactionItem | null = null,
		income: { isIncome?: boolean; restOwnerName?: string } = {}
	) {
		const outputs = {
			saved: vi.fn(),
			removed: vi.fn(),
			cancelled: vi.fn()
		};
		await render(ItemForm, {
			providers: [
				provideAppLocale(),
				{
					provide: ViewportService,
					useValue: { isMobile: signal(false) }
				}
			],
			inputs: { item, defaultDate: "2026-12-08", ...income },
			on: outputs
		});
		return outputs;
	}

	it("starts a new item on the default date with the description focused", async () => {
		await renderForm();

		expect(
			screen.getByRole("group", { name: "Nuevo ítem" })
		).toBeInTheDocument();
		expect(screen.getByLabelText("Descripción del ítem")).toHaveFocus();
		expect(
			screen.getByRole("button", { name: "Fecha del ítem: 8 dic 2026" })
		).toBeInTheDocument();
	});

	it("explains every missing field instead of saving", async () => {
		const user = userEvent.setup();
		const { saved } = await renderForm();

		await user.click(screen.getByRole("button", { name: "Agregar ítem" }));

		expect(
			screen.getByText("Escribe una descripción.")
		).toBeInTheDocument();
		expect(screen.getByText("Escribe el monto.")).toBeInTheDocument();
		expect(screen.getByLabelText("Descripción del ítem")).toHaveFocus();
		expect(saved).not.toHaveBeenCalled();
	});

	it("saves a signed amount with Enter and a split by percent", async () => {
		const user = userEvent.setup();
		const { saved } = await renderForm();

		await user.type(
			screen.getByLabelText("Descripción del ítem"),
			"Devolución"
		);
		await user.type(screen.getByLabelText("Monto del ítem"), "-5.000");
		await user.click(screen.getByRole("radio", { name: "Porcentaje" }));
		await user.type(screen.getByLabelText("Mi porcentaje"), "120");
		await user.keyboard("{Enter}");
		expect(
			screen.getByText("El porcentaje va de 0 a 100.")
		).toBeInTheDocument();
		expect(saved).not.toHaveBeenCalled();

		await user.clear(screen.getByLabelText("Mi porcentaje"));
		await user.type(screen.getByLabelText("Mi porcentaje"), "50{Enter}");

		expect(saved).toHaveBeenCalledExactlyOnceWith({
			description: "Devolución",
			amount: -5000,
			date: "2026-12-08",
			shareType: "percent",
			shareValue: 50
		});
	});

	it("subtracts an item without typing the minus sign", async () => {
		const user = userEvent.setup();
		const { saved } = await renderForm();

		await user.type(
			screen.getByLabelText("Descripción del ítem"),
			"Transferencia"
		);
		await user.click(screen.getByRole("radio", { name: "Descuenta" }));
		await user.type(screen.getByLabelText("Monto del ítem"), "62.000");
		await user.click(screen.getByRole("button", { name: "Agregar ítem" }));

		expect(saved).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ amount: -62000 })
		);
	});

	it("opens a discount without its sign and turns it into an addition", async () => {
		const user = userEvent.setup();
		const { saved } = await renderForm({ ...jumbo, amount: -30000 });

		expect(
			screen.getByRole("radio", { name: "Descuenta" })
		).toHaveAttribute("aria-checked", "true");
		expect(screen.getByLabelText("Monto del ítem")).toHaveValue("30.000");
		await user.click(screen.getByRole("radio", { name: "Suma" }));
		await user.click(screen.getByRole("button", { name: "Guardar ítem" }));

		expect(saved).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ amount: 30000 })
		);
	});

	it("edits an item and asks before removing it, with the focus on the confirmation", async () => {
		const user = userEvent.setup();
		const { removed, cancelled } = await renderForm(jumbo);

		expect(
			screen.getByRole("group", { name: "Editar ítem" })
		).toBeInTheDocument();
		expect(screen.getByLabelText("Mi porcentaje")).toHaveValue("50");
		await user.click(screen.getByRole("button", { name: "Eliminar ítem" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"¿Eliminar este ítem?"
		);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Sí, eliminar ítem" })
			).toHaveFocus()
		);
		await user.keyboard("{Enter}");
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(removed).toHaveBeenCalledOnce();
		expect(cancelled).toHaveBeenCalledOnce();
	});

	it("asks how much of an income item is mine only when part of it is someone else's", async () => {
		const user = userEvent.setup();
		const { saved } = await renderForm(null, {
			isIncome: true,
			restOwnerName: "Ana"
		});

		expect(
			screen.queryByRole("radiogroup", { name: "Dividir el ítem" })
		).not.toBeInTheDocument();
		await user.type(screen.getByLabelText("Descripción del ítem"), "Logo");
		await user.type(screen.getByLabelText("Monto del ítem"), "100000");
		await user.click(
			screen.getByRole("switch", {
				name: "Parte de este ítem es de otra persona"
			})
		);
		await user.click(screen.getByRole("button", { name: "Agregar ítem" }));
		expect(screen.getByLabelText("¿Cuánto es tuyo?")).toHaveFocus();
		await user.type(screen.getByLabelText("¿Cuánto es tuyo?"), "60");
		expect(
			screen.getByText("Te quedas con $60.000 · $40.000 son de Ana")
		).toBeInTheDocument();
		await user.keyboard("{Enter}");

		expect(saved).toHaveBeenCalledExactlyOnceWith({
			description: "Logo",
			amount: 100000,
			date: "2026-12-08",
			shareType: "percent",
			shareValue: 60
		});
	});

	it("clears the split of an income item when it is turned off", async () => {
		const user = userEvent.setup();
		const { saved } = await renderForm(jumbo, { isIncome: true });

		await user.click(
			screen.getByRole("switch", {
				name: "Parte de este ítem es de otra persona"
			})
		);
		await user.click(screen.getByRole("button", { name: "Guardar ítem" }));

		expect(saved).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ shareType: null, shareValue: null })
		);
	});
});
