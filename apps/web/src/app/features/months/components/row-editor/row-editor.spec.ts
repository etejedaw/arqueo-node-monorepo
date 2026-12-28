import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen, waitFor, within } from "@testing-library/angular";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { NgpDialogRef } from "ng-primitives/dialog";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { type Contact, type Transaction } from "../../../../core/models";
import {
	contactFixture,
	rowFixture,
	sectionFixture
} from "../../testing/month-fixtures";
import { RowEditor } from "./row-editor";
import { type RowEditorData } from "./row-editor.model";

const home = sectionFixture({ shareValue: 50, recurringByDefault: true });
const work = sectionFixture({ id: "s-work", name: "Trabajo", type: "income" });
const prici: Contact = contactFixture();
const juan: Contact = contactFixture({ id: "c-juan", name: "Juan" });
const ripley: Transaction = rowFixture({
	description: "Ripley",
	series: { id: "series", kind: "installment", endedAt: null },
	installment: { number: 3, total: 8 },
	debtor: { contactId: "c-prici", amount: 210000, sectionId: "s-work" }
});
const REST_PICKER = "Contacto al que va el resto";
const OWNER_PICKER = "Contacto que me debe mi parte";
const INCOME_DEBTOR_PICKER = "¿Quién te lo tiene que pagar?";
const INCOME_OWNERSHIP = "¿Es todo tuyo?";
const INCOME_SHARED = "No, una parte es de otra persona";
const INCOME_REST_PICKER = /^(Los otros|Lo demás)/;
const DEBTOR_PICKER = "Contacto que devuelve parte de la cuota";
const DEBTOR_SWITCH = "Alguien me devuelve parte de la cuota";

describe("RowEditor", () => {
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

	async function renderEditor(
		row: Transaction | null,
		{
			sections = [work, home],
			contacts = [prici, juan],
			sectionId = null as string | null
		} = {}
	) {
		close = vi.fn();
		const data: RowEditorData = {
			month: { year: 2026, month: 12 },
			sections,
			row,
			sectionId
		};
		await render(RowEditor, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				provideAppLocale(),
				{ provide: NgpDialogRef, useValue: { data, close } }
			]
		});
		const httpTesting = TestBed.inject(HttpTestingController);
		httpTesting.expectOne("/api/v1/contacts?scope=all").flush(contacts);
		return httpTesting;
	}

	function outcomeLines() {
		const outcome = within(
			screen.getByRole("group", { name: "Cómo queda" })
		);
		const amounts = outcome.queryAllByRole("definition");
		return outcome
			.queryAllByRole("term")
			.map(
				(term, index) =>
					`${term.textContent?.trim()} ${amounts[index].textContent?.trim()}`
			);
	}

	async function pickerOf(name: string | RegExp) {
		return within(await screen.findByRole("radiogroup", { name }));
	}

	it("groups the sections by type and shows the section's share in the share control", async () => {
		await renderEditor(null);

		expect(
			screen.getByRole("radiogroup", { name: "Secciones de salida" })
		).toHaveTextContent("Hogar");
		expect(
			screen.getByRole("radiogroup", { name: "Secciones de entrada" })
		).toHaveTextContent("Trabajo");
		expect(
			screen.getByRole("radio", { name: "La de la sección (50%)" })
		).toHaveAttribute("aria-checked", "true");
		expect(screen.getByLabelText("Monto")).toHaveFocus();
	});

	it("names the section it was opened from instead of offering to change it", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(null, { sectionId: "s-work" });

		expect(screen.getByText("En la sección “Trabajo”")).toBeInTheDocument();
		expect(
			screen.queryByRole("radiogroup", { name: "Secciones de entrada" })
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("radiogroup", { name: "Secciones de salida" })
		).not.toBeInTheDocument();

		await user.type(screen.getByLabelText("Monto"), "1000");
		await user.type(screen.getByLabelText("Descripción"), "Sueldo");
		await user.click(screen.getByRole("button", { name: "Agregar" }));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions?scope=this"
		);
		expect(request.request.body).toMatchObject({ sectionId: "s-work" });
	});

	describe("made of items", () => {
		const ROWS_URL = "/api/v1/periods/2026/12/transactions?scope=this";
		const ITEMS_URL = "/api/v1/periods/2026/12/transactions/t-rent/items";
		const created = rowFixture({
			description: "Compras",
			amount: 0,
			myShare: 0,
			splitContactId: "c-prici"
		});

		function savedItem(id: string, amount: number, myShare: number) {
			return {
				id,
				description: id,
				amount,
				shareType: "percent" as const,
				shareValue: 50,
				myShare,
				date: "2026-12-08"
			};
		}

		async function startWithItems(user: UserEvent) {
			const httpTesting = await renderEditor(null, {
				sectionId: "s-home"
			});
			await user.type(screen.getByLabelText("Descripción"), "Compras");
			await user.click(
				screen.getByRole("radio", { name: "Suma de ítems" })
			);
			return httpTesting;
		}

		async function fillItem(
			user: UserEvent,
			description: string,
			amount: string,
			percent: string
		) {
			await user.click(
				screen.getByRole("button", { name: "Agregar ítem" })
			);
			await user.type(
				await screen.findByLabelText("Descripción del ítem"),
				description
			);
			await user.type(screen.getByLabelText("Monto del ítem"), amount);
			await user.click(screen.getByRole("radio", { name: "Porcentaje" }));
			await user.type(screen.getByLabelText("Mi porcentaje"), percent);
		}

		it("adds the items before creating the entry and saves them all together", async () => {
			const user = userEvent.setup();
			const httpTesting = await startWithItems(user);

			expect(
				screen.queryByRole("radiogroup", { name: "Mi parte" })
			).not.toBeInTheDocument();
			expect(
				screen.queryByLabelText("Descripción del ítem")
			).not.toBeInTheDocument();
			await fillItem(user, "Farmacia", "9000", "50");
			await user.click(
				screen.getByRole("button", { name: "Agregar ítem" })
			);
			expect(screen.getByLabelText("Total")).toHaveTextContent("$9.000");
			expect(screen.getByText("mía $4.500")).toBeInTheDocument();
			await user.click(
				(await pickerOf("Contacto al que va el resto")).getByRole(
					"radio",
					{ name: "Prici" }
				)
			);

			await fillItem(user, "Pan", "2000", "0");
			await user.click(screen.getByRole("button", { name: "Agregar" }));

			const creation = httpTesting.expectOne(ROWS_URL);
			expect(creation.request.body).toMatchObject({
				description: "Compras",
				amount: 0,
				splitContactId: "c-prici"
			});
			creation.flush({ ...created, propagation: null });

			const first = httpTesting.expectOne(ITEMS_URL);
			expect(first.request.body).toEqual({
				description: "Farmacia",
				amount: 9000,
				date: expect.any(String),
				shareType: "percent",
				shareValue: 50
			});
			const farmacia = savedItem("Farmacia", 9000, 4500);
			first.flush({ ...created, amount: 9000, items: [farmacia] });
			const second = httpTesting.expectOne(ITEMS_URL);
			expect(second.request.body).toMatchObject({
				description: "Pan",
				amount: 2000,
				shareValue: 0
			});
			expect(close).not.toHaveBeenCalled();
			second.flush({
				...created,
				amount: 11000,
				items: [farmacia, savedItem("Pan", 2000, 0)]
			});

			expect(close).toHaveBeenCalledExactlyOnceWith({
				changed: true,
				addedToSectionId: "s-home"
			});
		});

		it("edits and removes an item that is not saved yet", async () => {
			const user = userEvent.setup();
			await startWithItems(user);
			await fillItem(user, "Farmacia", "9000", "50");
			await user.click(
				screen.getByRole("button", { name: "Agregar ítem" })
			);

			await user.click(
				screen.getByRole("button", { name: "Editar ítem Farmacia" })
			);
			const amount = await screen.findByLabelText("Monto del ítem");
			await user.clear(amount);
			await user.type(amount, "7000");
			await user.click(
				screen.getByRole("button", { name: "Guardar ítem" })
			);
			expect(screen.getByLabelText("Total")).toHaveTextContent("$7.000");

			await user.click(
				screen.getByRole("button", { name: "Editar ítem Farmacia" })
			);
			await user.click(
				await screen.findByRole("button", { name: "Eliminar ítem" })
			);
			await user.click(
				await screen.findByRole("button", { name: "Sí, eliminar ítem" })
			);
			expect(screen.getByLabelText("Total")).toHaveTextContent("$0");
		});

		it("does not offer items in an entry with its own amount", async () => {
			await renderEditor(rowFixture());

			expect(
				screen.queryByRole("button", { name: "Agregar ítem" })
			).not.toBeInTheDocument();
		});

		it("offers items in an entry in zero until an amount is written", async () => {
			const user = userEvent.setup();
			await renderEditor(rowFixture({ amount: 0, myShare: 0 }));

			expect(
				screen.getByRole("button", { name: "Agregar ítem" })
			).toBeInTheDocument();
			await user.clear(screen.getByLabelText("Monto"));
			await user.type(screen.getByLabelText("Monto"), "5000");
			expect(
				screen.queryByRole("button", { name: "Agregar ítem" })
			).not.toBeInTheDocument();
		});

		it("creates the entry without items to add them later", async () => {
			const user = userEvent.setup();
			const httpTesting = await startWithItems(user);

			await user.click(
				screen.getByRole("button", { name: "Agregar ítem" })
			);
			await user.click(screen.getByRole("button", { name: "Agregar" }));

			const creation = httpTesting.expectOne(ROWS_URL);
			expect(creation.request.body).toMatchObject({ amount: 0 });
			creation.flush({ ...created, propagation: null });
			expect(close).toHaveBeenCalledExactlyOnceWith({
				changed: true,
				addedToSectionId: "s-home"
			});
		});

		it("does not create the entry while an item is incomplete", async () => {
			const user = userEvent.setup();
			await startWithItems(user);

			await user.click(
				screen.getByRole("button", { name: "Agregar ítem" })
			);
			await user.type(
				await screen.findByLabelText("Descripción del ítem"),
				"Farmacia"
			);
			await user.click(screen.getByRole("button", { name: "Agregar" }));

			expect(screen.getByLabelText("Monto del ítem")).toHaveFocus();
			expect(screen.getByText("Escribe el monto.")).toBeInTheDocument();
		});

		it("keeps the items that could not be saved and retries only those", async () => {
			const user = userEvent.setup();
			const httpTesting = await startWithItems(user);
			await fillItem(user, "Farmacia", "9000", "50");
			await user.click(
				screen.getByRole("button", { name: "Agregar ítem" })
			);
			await fillItem(user, "Pan", "2000", "0");
			await user.click(screen.getByRole("button", { name: "Agregar" }));

			httpTesting
				.expectOne(ROWS_URL)
				.flush({ ...created, propagation: null });
			const farmacia = savedItem("Farmacia", 9000, 4500);
			httpTesting
				.expectOne(ITEMS_URL)
				.flush({ ...created, amount: 9000, items: [farmacia] });
			httpTesting
				.expectOne(ITEMS_URL)
				.flush(null, { status: 500, statusText: "Server Error" });

			expect(close).not.toHaveBeenCalled();
			await waitFor(() =>
				expect(screen.getByLabelText("Total")).toHaveTextContent(
					"$11.000"
				)
			);
			await user.click(
				screen.getByRole("button", { name: "Guardar cambios" })
			);
			const retried = httpTesting.expectOne(ITEMS_URL);
			expect(retried.request.body).toMatchObject({ description: "Pan" });
			retried.flush({
				...created,
				amount: 11000,
				items: [farmacia, savedItem("Pan", 2000, 0)]
			});
			expect(close).toHaveBeenCalledExactlyOnceWith({
				changed: true,
				addedToSectionId: "s-home"
			});
		});
	});

	it("still lets an existing row move to another section", async () => {
		await renderEditor(rowFixture(), { sectionId: "s-home" });

		expect(
			screen.getByRole("radiogroup", { name: "Secciones de salida" })
		).toBeInTheDocument();
	});

	it("follows the repetition the chosen section suggests", async () => {
		const user = userEvent.setup();
		const personal = sectionFixture({
			id: "s-personal",
			name: "Personales",
			recurringByDefault: false
		});
		await renderEditor(null, { sections: [home, personal] });

		await user.click(screen.getByRole("radio", { name: "Personales" }));
		expect(screen.getByRole("radio", { name: "Una vez" })).toHaveAttribute(
			"aria-checked",
			"true"
		);
		await user.click(screen.getByRole("radio", { name: "Hogar" }));
		expect(
			screen.getByRole("radio", { name: "Repetir cada mes" })
		).toHaveAttribute("aria-checked", "true");
	});

	it("validates in Spanish and does not send an invalid row", async () => {
		const user = userEvent.setup();
		await renderEditor(null);

		await user.type(screen.getByLabelText("Monto"), "12,5");
		await user.type(screen.getByLabelText("Descripción"), "---");
		await user.click(screen.getByRole("radio", { name: "En cuotas" }));
		await user.click(screen.getByRole("button", { name: "Agregar" }));

		expect(
			screen.getByText("Escribe un monto entero en pesos, sin decimales.")
		).toBeInTheDocument();
		expect(
			screen.getByText("Usa al menos una letra o un número.")
		).toBeInTheDocument();
		expect(
			screen.getByText("Escribe cuántas cuotas son en total.")
		).toBeInTheDocument();
		expect(screen.getByLabelText("Monto")).toHaveFocus();
	});

	it("asks for the scope of a change in a series and offers to stop repeating", async () => {
		await renderEditor(
			rowFixture({
				series: { id: "series", kind: "installment", endedAt: null },
				installment: { number: 3, total: 8 }
			})
		);

		expect(
			screen.getByText(/Es la cuota 3 de 8\. ¿El cambio aplica/)
		).toBeInTheDocument();
		expect(
			screen.getByRole("radio", { name: "Solo este mes" })
		).toHaveAttribute("aria-checked", "true");
		expect(
			screen.getByRole("switch", { name: "Cortar las cuotas aquí" })
		).toBeInTheDocument();
		expect(
			screen.getByText("Se borran las cuotas de los meses siguientes.")
		).toBeInTheDocument();
		expect(
			screen.queryByRole("radiogroup", { name: "Repetición" })
		).not.toBeInTheDocument();
	});

	it("makes an existing row repeat in this month and the following ones", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(rowFixture());

		expect(screen.getByRole("radio", { name: "Una vez" })).toHaveAttribute(
			"aria-checked",
			"true"
		);
		expect(
			screen.queryByRole("radio", { name: "Este y los siguientes" })
		).not.toBeInTheDocument();

		await user.click(
			screen.getByRole("radio", { name: "Repetir cada mes" })
		);
		await user.click(
			screen.getByRole("radio", { name: "Este y los siguientes" })
		);
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=following"
		);
		expect(request.request.body).toEqual({ recurring: true });
		request.flush({ ...rowFixture(), propagation: null });
		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
	});

	it("turns an existing row into an installment that a contact pays back in part", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(rowFixture());

		await user.click(screen.getByRole("radio", { name: "En cuotas" }));
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);
		expect(
			screen.getByText("Escribe cuántas cuotas son en total.")
		).toBeInTheDocument();

		await user.type(screen.getByLabelText("Total de cuotas"), "8");
		await user.click(screen.getByRole("switch", { name: DEBTOR_SWITCH }));
		await user.click(
			(await pickerOf(DEBTOR_PICKER)).getByRole("radio", {
				name: "Prici"
			})
		);
		await user.type(
			screen.getByLabelText("Cuánto devuelve de cada cuota"),
			"210.000"
		);
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=this"
		);
		expect(request.request.body).toEqual({
			installment: { number: 1, total: 8 },
			debtor: {
				contactId: "c-prici",
				amount: 210000,
				sectionId: "s-work"
			}
		});
		request.flush({ ...rowFixture(), propagation: null });
	});

	it("closes without a request when nothing changed", async () => {
		const user = userEvent.setup();
		await renderEditor(rowFixture());

		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: false });
	});

	it("deletes a row of a series for the following months after confirming", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(
			rowFixture({
				series: { id: "series", kind: "recurring", endedAt: null }
			})
		);

		await user.click(
			screen.getByRole("radio", { name: "Este y los siguientes" })
		);
		await user.click(screen.getByRole("button", { name: "Eliminar" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"¿Eliminar este asiento y los de los meses siguientes?"
		);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Sí, eliminar asiento" })
			).toHaveFocus()
		);
		await user.keyboard("{Enter}");
		await user.click(screen.getByRole("button", { name: "Eliminando…" }));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=following"
		);
		expect(request.request.method).toBe("DELETE");
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
	});

	it("keeps the amount read-only when the row has items", async () => {
		await renderEditor(
			rowFixture({
				amount: 98050,
				items: [
					{
						id: "i1",
						description: "Jumbo",
						amount: 98050,
						shareType: null,
						shareValue: null,
						myShare: 98050,
						date: "2026-12-08"
					}
				]
			})
		);

		expect(screen.queryByLabelText("Monto")).not.toBeInTheDocument();
		expect(screen.getByLabelText("Total")).toHaveTextContent("$98.050");
		expect(screen.getByText("Es la suma de su ítem.")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Editar ítem Jumbo" })
		).toHaveTextContent("8 dic");
	});

	it("goes back to the delete button when the confirmation is dismissed", async () => {
		const user = userEvent.setup();
		await renderEditor(
			rowFixture({
				series: { id: "series", kind: "recurring", endedAt: null }
			})
		);

		expect(
			screen.getByRole("switch", { name: "Dejar de repetir" })
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Eliminar" }));
		await user.click(
			await screen.findByRole("button", { name: "No, volver" })
		);

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Eliminar" })
			).toHaveFocus()
		);
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("shows whose rest the row inherits and replaces it only in this row", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(rowFixture(), {
			sections: [work, { ...home, defaultContactId: "c-prici" }]
		});

		const rest = await pickerOf(REST_PICKER);
		expect(
			rest.getByRole("radio", { name: "Prici, como la sección" })
		).toHaveAttribute("aria-checked", "true");
		expect(
			rest.queryByRole("radio", { name: "Prici" })
		).not.toBeInTheDocument();
		await user.click(rest.getByRole("radio", { name: "Juan" }));
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=this"
		);
		expect(request.request.body).toEqual({
			splitContactId: "c-juan"
		});
		request.flush({ ...rowFixture(), propagation: null });
	});

	it("says how much each one pays before saving", async () => {
		const user = userEvent.setup();
		await renderEditor(null, {
			sections: [work, { ...home, defaultContactId: "c-prici" }],
			sectionId: "s-home"
		});

		expect(
			screen.getByText("Si lo pagaste por otra persona, pon 0%.")
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Lo que no es mi parte se suma a su resumen del mes."
			)
		).toBeInTheDocument();
		await user.type(screen.getByLabelText("Monto"), "973750");
		expect(
			screen.getByText("Tú pagas $486.875 y Prici te debe $486.875.")
		).toBeInTheDocument();

		await user.click(screen.getByRole("radio", { name: "Porcentaje" }));
		await user.type(screen.getByLabelText("Mi porcentaje"), "0");
		expect(
			screen.getByText("Tú pagas $0 y Prici te debe $973.750.")
		).toBeInTheDocument();
	});

	it("does not ask who owes my part of an expense and drops it when it was chosen for an income", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(null);

		await user.click(screen.getByRole("radio", { name: "Trabajo" }));
		await user.click(
			(await pickerOf(INCOME_DEBTOR_PICKER)).getByRole("radio", {
				name: "Prici"
			})
		);
		await user.click(screen.getByRole("radio", { name: "Hogar" }));
		expect(
			screen.queryByRole("radiogroup", { name: OWNER_PICKER })
		).not.toBeInTheDocument();
		await user.type(screen.getByLabelText("Monto"), "1000");
		await user.type(screen.getByLabelText("Descripción"), "Pan");
		await user.click(screen.getByRole("button", { name: "Agregar" }));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions?scope=this"
		);
		expect(request.request.body).not.toHaveProperty("contactId");
		request.flush({ ...rowFixture(), propagation: null });
	});

	it("shows who owes my part of an expense that already has it, to remove it", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(
			rowFixture({ contactId: "c-prici" })
		);

		const owner = await pickerOf(OWNER_PICKER);
		expect(owner.getByRole("radio", { name: "Prici" })).toHaveAttribute(
			"aria-checked",
			"true"
		);
		await user.click(owner.getByRole("radio", { name: "Nadie" }));
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=this"
		);
		expect(request.request.body).toEqual({ contactId: null });
		request.flush({ ...rowFixture(), propagation: null });
	});

	it("does not ask for the rest of an expense when my share is all of it or the row is an income", async () => {
		const user = userEvent.setup();
		await renderEditor(null);

		expect(
			await screen.findByRole("radiogroup", { name: REST_PICKER })
		).toBeInTheDocument();
		await user.click(screen.getByRole("radio", { name: "Porcentaje" }));
		await user.type(screen.getByLabelText("Mi porcentaje"), "100");
		expect(
			screen.queryByRole("radiogroup", { name: REST_PICKER })
		).not.toBeInTheDocument();
		await user.clear(screen.getByLabelText("Mi porcentaje"));
		await user.type(screen.getByLabelText("Mi porcentaje"), "40");
		await user.click(screen.getByRole("radio", { name: "Trabajo" }));
		expect(
			screen.queryByRole("radiogroup", { name: REST_PICKER })
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("radio", { name: INCOME_SHARED })
		).toHaveAttribute("aria-checked", "true");
		expect(screen.getByLabelText("Tu parte")).toHaveValue("40");
	});

	it("drops the contact of the rest when the row moves to an income section", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(
			rowFixture({ splitContactId: "c-juan" })
		);

		await user.click(screen.getByRole("radio", { name: "Trabajo" }));
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=this"
		);
		expect(request.request.body).toEqual({
			sectionId: "s-work",
			splitContactId: null
		});
		request.flush({ ...rowFixture(), propagation: null });
	});

	it("creates an installment that a contact pays back in part", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(null);

		expect(
			screen.queryByRole("switch", { name: DEBTOR_SWITCH })
		).not.toBeInTheDocument();
		await user.type(screen.getByLabelText("Monto"), "510000");
		await user.type(screen.getByLabelText("Descripción"), "Ripley");
		await user.click(screen.getByRole("radio", { name: "En cuotas" }));
		await user.type(screen.getByLabelText("Total de cuotas"), "8");
		await user.click(screen.getByRole("switch", { name: DEBTOR_SWITCH }));
		await user.click(screen.getByRole("button", { name: "Agregar" }));

		expect(
			screen.getByText("Elige quién devuelve parte de la cuota.")
		).toBeInTheDocument();
		expect(
			screen.getByText("Escribe un monto entero en pesos, mayor que 0.")
		).toBeInTheDocument();
		expect(
			screen.getByRole("group", { name: "Lo que me devuelven" })
		).toHaveFocus();

		await user.click(
			(await pickerOf(DEBTOR_PICKER)).getByRole("radio", {
				name: "Prici"
			})
		);
		await user.type(
			screen.getByLabelText("Cuánto devuelve de cada cuota"),
			"210.000"
		);
		expect(
			screen.getByText(/Se anota como la entrada “Ripley Prici”/)
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Agregar" }));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions?scope=this"
		);
		expect(request.request.body).toEqual({
			sectionId: "s-home",
			description: "Ripley",
			amount: 510000,
			installment: { number: 1, total: 8 },
			debtor: {
				contactId: "c-prici",
				amount: 210000,
				sectionId: "s-work"
			}
		});
		request.flush({ ...rowFixture(), propagation: null });
	});

	it("leaves the debtor out when the row stops being an installment", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(null);

		await user.type(screen.getByLabelText("Monto"), "510000");
		await user.type(screen.getByLabelText("Descripción"), "Ripley");
		await user.click(screen.getByRole("radio", { name: "En cuotas" }));
		await user.click(screen.getByRole("switch", { name: DEBTOR_SWITCH }));
		await user.click(screen.getByRole("radio", { name: "Una vez" }));
		await user.click(screen.getByRole("button", { name: "Agregar" }));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions?scope=this"
		);
		expect(request.request.body).not.toHaveProperty("debtor");
		request.flush({ ...rowFixture(), propagation: null });
	});

	it("removes the debtor of an installment in the following months too", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(ripley);

		const debtorSwitch = screen.getByRole("switch", {
			name: DEBTOR_SWITCH
		});
		expect(debtorSwitch).toHaveAttribute("aria-checked", "true");
		await user.click(debtorSwitch);
		await user.click(
			screen.getByRole("radio", { name: "Este y los siguientes" })
		);
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=following"
		);
		expect(request.request.body).toEqual({ debtor: null });
		request.flush({ ...rowFixture(), propagation: null });
	});

	it("saves other changes when the month has no row of what the debtor pays back", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor({
			...ripley,
			debtor: { contactId: "c-prici", amount: 210000, sectionId: null }
		});

		await user.type(screen.getByLabelText("Notas"), "Sin interés");
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=this"
		);
		expect(request.request.body).toEqual({ notes: "Sin interés" });
		request.flush({ ...rowFixture(), propagation: null });
	});

	it("removes the date of the entry", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(
			rowFixture({ date: "2026-12-05" })
		);

		await user.click(
			screen.getByRole("button", { name: "Borrar Fecha del asiento" })
		);
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=this"
		);
		expect(request.request.body).toEqual({ date: null });
		request.flush({ ...rowFixture(), propagation: null });
	});

	describe("in an income section", () => {
		const freelance = rowFixture({
			sectionId: "s-work",
			description: "Freelance",
			amount: 400000,
			shareType: "percent",
			shareValue: 60,
			myShare: 240000,
			splitContactId: "c-juan"
		});
		const splitItem = {
			id: "i1",
			description: "Logo",
			amount: 400000,
			shareType: "percent" as const,
			shareValue: 60,
			myShare: 240000,
			date: "2026-12-08"
		};

		async function save(httpTesting: HttpTestingController) {
			await userEvent.click(
				screen.getByRole("button", { name: "Guardar cambios" })
			);
			const request = httpTesting.expectOne(
				"/api/v1/periods/2026/12/transactions/t-rent?scope=this"
			);
			request.flush({ ...freelance, propagation: null });
			return request.request.body as unknown;
		}

		it("offers the income sections before the expense ones", async () => {
			await renderEditor(null, { sections: [home, work] });

			const names = screen
				.getAllByRole("radiogroup", { name: /^Secciones de/ })
				.map(group => group.getAttribute("aria-label"));
			expect(names).toEqual([
				"Secciones de entrada",
				"Secciones de salida"
			]);
		});

		it("splits a new income with a contact and previews both parts", async () => {
			const user = userEvent.setup();
			const httpTesting = await renderEditor(null);

			await user.type(screen.getByLabelText("Monto"), "400000");
			await user.type(screen.getByLabelText("Descripción"), "Freelance");
			await user.click(screen.getByRole("radio", { name: "Trabajo" }));
			expect(
				screen.getByRole("radio", { name: "Sí, todo" })
			).toHaveAttribute("aria-checked", "true");
			expect(outcomeLines()).toEqual(["Queda para ti $400.000"]);
			expect(
				screen.queryByRole("radiogroup", { name: "Mi parte" })
			).not.toBeInTheDocument();
			expect(
				await screen.findByRole("radiogroup", {
					name: INCOME_DEBTOR_PICKER
				})
			).toBeInTheDocument();

			await user.click(
				screen.getByRole("radio", { name: INCOME_SHARED })
			);
			expect(
				screen.getByText("Escribe tu parte para ver cómo queda.")
			).toBeInTheDocument();
			await user.click(screen.getByRole("button", { name: "Agregar" }));
			expect(screen.getByLabelText("Tu parte")).toHaveFocus();
			await user.type(screen.getByLabelText("Tu parte"), "60");
			expect(outcomeLines()).toEqual(["Queda para ti $240.000"]);
			const owner = await pickerOf("Los otros $160.000 son de");
			expect(
				owner.getByRole("radio", { name: "Otra persona" })
			).toHaveAttribute("aria-checked", "true");
			await user.click(owner.getByRole("radio", { name: "Juan" }));
			expect(outcomeLines()).toEqual([
				"Le debes a Juan $160.000",
				"Queda para ti $240.000"
			]);
			await user.click(screen.getByRole("button", { name: "Agregar" }));

			const request = httpTesting.expectOne(
				"/api/v1/periods/2026/12/transactions?scope=this"
			);
			expect(request.request.body).toEqual({
				sectionId: "s-work",
				description: "Freelance",
				amount: 400000,
				shareType: "percent",
				shareValue: 60,
				splitContactId: "c-juan",
				recurring: false
			});
			request.flush({ ...freelance, propagation: null });
		});

		it("opens a split income as shared and clears the split when it is all mine", async () => {
			const user = userEvent.setup();
			const httpTesting = await renderEditor(freelance);

			expect(
				screen.getByRole("radio", { name: INCOME_SHARED })
			).toHaveAttribute("aria-checked", "true");
			await pickerOf("Los otros $160.000 son de");
			expect(outcomeLines()).toEqual([
				"Le debes a Juan $160.000",
				"Queda para ti $240.000"
			]);
			await user.click(screen.getByRole("radio", { name: "Sí, todo" }));

			expect(
				screen.queryByRole("radiogroup", { name: INCOME_REST_PICKER })
			).not.toBeInTheDocument();
			expect(await save(httpTesting)).toEqual({
				shareType: null,
				shareValue: null,
				splitContactId: null
			});
		});

		it("changes the unit of what is mine", async () => {
			const user = userEvent.setup();
			const httpTesting = await renderEditor(freelance);

			await user.click(
				screen.getByRole("radio", { name: "Monto en pesos" })
			);
			await user.clear(screen.getByLabelText("Tu parte"));
			await user.type(screen.getByLabelText("Tu parte"), "500000");

			expect(outcomeLines()).toEqual(["Queda para ti $400.000"]);
			expect(await save(httpTesting)).toEqual({
				shareType: "fixed",
				shareValue: 500000
			});
		});

		it("shows the same split as an expense when the row changes its type", async () => {
			const user = userEvent.setup();
			await renderEditor(freelance);

			await user.click(screen.getByRole("radio", { name: "Hogar" }));

			expect(screen.getByLabelText("Mi porcentaje")).toHaveValue("60");
			expect(
				(await pickerOf(REST_PICKER)).getByRole("radio", {
					name: "Juan"
				})
			).toHaveAttribute("aria-checked", "true");
		});

		it("says who owes whom when a contact owes an income shared with another", async () => {
			const user = userEvent.setup();
			const httpTesting = await renderEditor(freelance);

			await user.click(
				(await pickerOf(INCOME_DEBTOR_PICKER)).getByRole("radio", {
					name: "Prici"
				})
			);

			expect(outcomeLines()).toEqual([
				"Prici te debe $400.000",
				"Le debes a Juan $160.000",
				"Queda para ti $240.000"
			]);
			expect(await save(httpTesting)).toEqual({ contactId: "c-prici" });
		});

		it("follows the contact that owes its section until another is chosen", async () => {
			const user = userEvent.setup();
			const httpTesting = await renderEditor(freelance, {
				sections: [{ ...work, defaultContactId: "c-prici" }, home]
			});

			const picker = await pickerOf(INCOME_DEBTOR_PICKER);
			expect(
				picker.getByRole("radio", { name: "Prici, como la sección" })
			).toHaveAttribute("aria-checked", "true");
			expect(outcomeLines()).toEqual([
				"Prici te debe $400.000",
				"Le debes a Juan $160.000",
				"Queda para ti $240.000"
			]);
			await user.click(picker.getByRole("radio", { name: "Juan" }));

			expect(outcomeLines()).toEqual([
				"Juan te debe $240.000",
				"Queda para ti $240.000"
			]);
			expect(await save(httpTesting)).toEqual({ contactId: "c-juan" });
		});

		it("remembers the unit of my part after saying that it is all mine", async () => {
			const user = userEvent.setup();
			await renderEditor(freelance);

			await user.click(
				screen.getByRole("radio", { name: "Monto en pesos" })
			);
			await user.click(screen.getByRole("radio", { name: "Sí, todo" }));
			await user.click(
				screen.getByRole("radio", { name: INCOME_SHARED })
			);

			expect(
				screen.getByRole("radio", { name: "Monto en pesos" })
			).toHaveAttribute("aria-checked", "true");
		});

		it("takes the split from the items and only asks whose the rest is", async () => {
			const user = userEvent.setup();
			const httpTesting = await renderEditor({
				...freelance,
				shareType: null,
				shareValue: null,
				splitContactId: null,
				items: [splitItem]
			});

			expect(
				screen.queryByRole("radiogroup", { name: INCOME_OWNERSHIP })
			).not.toBeInTheDocument();
			await user.click(
				(await pickerOf(INCOME_REST_PICKER)).getByRole("radio", {
					name: "Juan"
				})
			);
			expect(outcomeLines()).toEqual([
				"Le debes a Juan $160.000",
				"Queda para ti $240.000"
			]);
			expect(await save(httpTesting)).toEqual({
				splitContactId: "c-juan"
			});
		});

		it("does not ask whose the rest is when the items leave none", async () => {
			await renderEditor({
				...freelance,
				shareType: null,
				shareValue: null,
				splitContactId: null,
				myShare: 400000,
				items: [
					{
						...splitItem,
						shareType: null,
						shareValue: null,
						myShare: 400000
					}
				]
			});

			expect(
				screen.queryByRole("radiogroup", { name: INCOME_REST_PICKER })
			).not.toBeInTheDocument();
		});
	});
});
