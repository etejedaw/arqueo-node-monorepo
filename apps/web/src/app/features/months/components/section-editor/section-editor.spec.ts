import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { NgpDialogRef } from "ng-primitives/dialog";

import { type Contact, type Section } from "../../../../core/models";
import { contactFixture, sectionFixture } from "../../testing/month-fixtures";
import { SectionEditor } from "./section-editor";
import { type SectionEditorData } from "./section-editor.model";

describe("SectionEditor", () => {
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
		section: Section | null,
		contacts: Contact[] = [contactFixture()]
	) {
		close = vi.fn();
		const data: SectionEditorData = {
			month: { year: 2026, month: 12 },
			section,
			type: "expense",
			sections: section ? [section] : []
		};
		await render(SectionEditor, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: NgpDialogRef, useValue: { data, close } }
			]
		});
		const httpTesting = TestBed.inject(HttpTestingController);
		httpTesting.expectOne("/api/v1/contacts?scope=all").flush(contacts);
		return httpTesting;
	}

	const restPicker = { name: "Contacto al que va el resto" };
	const alreadyCounted = {
		name: "Estos montos ya están contados en otra sección"
	};

	it("offers to create apart a section named like one of earlier months", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(null);
		httpTesting
			.expectOne("/api/v1/sections/codes")
			.flush([{ code: "creditos", name: "Créditos" }]);

		await user.type(screen.getByLabelText("Nombre"), "Creditos");
		await user.click(screen.getByRole("radio", { name: "Crear aparte" }));
		await user.click(screen.getByRole("radio", { name: "Entrada" }));
		await user.click(screen.getByRole("button", { name: "Crear sección" }));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections"
		);
		expect(request.request.body).toEqual({
			name: "Creditos",
			type: "income",
			countsInTotal: true,
			recurringByDefault: false,
			connect: false
		});
		request.flush(sectionFixture());
		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
	});

	it("asks for a name before creating", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(null);
		httpTesting.expectOne("/api/v1/sections/codes").flush([]);

		await user.click(screen.getByRole("button", { name: "Crear sección" }));

		expect(
			screen.getByText("Escribe el nombre de la sección.")
		).toBeInTheDocument();
		expect(screen.getByLabelText("Nombre")).toHaveFocus();
	});

	it("edits a section without changing its type and sends only the changes", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(
			sectionFixture({ recurringByDefault: false })
		);

		expect(
			screen.getByRole("dialog", { name: "Editar Hogar" })
		).toBeInTheDocument();
		expect(
			screen.getByText("El tipo se elige al crearla y no se cambia.")
		).toBeInTheDocument();
		expect(
			screen.queryByRole("radio", { name: "Entrada" })
		).not.toBeInTheDocument();
		await user.click(
			screen.getByRole("switch", {
				name: "Los asientos nuevos se repiten"
			})
		);
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections/s-home"
		);
		expect(request.request.method).toBe("PATCH");
		expect(request.request.body).toEqual({ recurringByDefault: true });
		request.flush(sectionFixture({ recurringByDefault: true }));
		expect(close).toHaveBeenCalledExactlyOnceWith({ changed: true });
	});

	it("offers a contact for the rest once my share is not all of it", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(sectionFixture());

		expect(
			screen.queryByRole("radiogroup", restPicker)
		).not.toBeInTheDocument();
		const share = screen.getByLabelText("Mi porcentaje");
		await user.clear(share);
		await user.type(share, "50");
		await user.click(await screen.findByRole("radio", { name: "Prici" }));
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections/s-home"
		);
		expect(request.request.body).toEqual({
			shareType: "percent",
			shareValue: 50,
			defaultContactId: "c-prici"
		});
		request.flush(sectionFixture());
	});

	it("shows the current contact even when it is deactivated, but no other deactivated one", async () => {
		await renderEditor(sectionFixture({ defaultContactId: "c-prici" }), [
			contactFixture({ deletedAt: "2026-12-02T12:00:00.000Z" }),
			contactFixture({
				id: "c-old",
				name: "Pedro",
				deletedAt: "2026-12-02T12:00:00.000Z"
			}),
			contactFixture({ id: "c-juan", name: "Juan" })
		]);

		expect(
			await screen.findByRole("radio", { name: "Prici (desactivado)" })
		).toHaveAttribute("aria-checked", "true");
		expect(screen.getByRole("radio", { name: "Juan" })).toBeInTheDocument();
		expect(screen.queryByText(/Pedro/)).not.toBeInTheDocument();
	});

	it("stays open and reloads the contacts when the chosen one was deactivated elsewhere", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(
			sectionFixture({ shareValue: 50 })
		);

		await user.click(await screen.findByRole("radio", { name: "Prici" }));
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);
		httpTesting.expectOne("/api/v1/periods/2026/12/sections/s-home").flush(
			{
				statusCode: 404,
				code: "CONTACT_NOT_FOUND",
				message: "The contact does not exist"
			},
			{ status: 404, statusText: "Not Found" }
		);
		TestBed.tick();
		httpTesting
			.expectOne("/api/v1/contacts?scope=all")
			.flush([contactFixture({ deletedAt: "2026-12-02T12:00:00.000Z" })]);

		expect(
			await screen.findByRole("radio", { name: "Prici (desactivado)" })
		).toBeInTheDocument();
		expect(close).not.toHaveBeenCalled();
	});

	it("lists the entry type first and explains that an entry section is a group", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(null);
		httpTesting.expectOne("/api/v1/sections/codes").flush([]);

		const name = screen.getByLabelText("Nombre");
		const types = within(screen.getByRole("radiogroup", { name: "Tipo" }));
		expect(
			types.getAllByRole("radio").map(radio => radio.textContent.trim())
		).toEqual(["Entrada", "Salida"]);
		expect(types.getByRole("radio", { name: "Salida" })).toHaveAttribute(
			"aria-checked",
			"true"
		);
		expect(name).toHaveAttribute("placeholder", "Ej: Hogar");
		expect(screen.getByRole("dialog")).not.toHaveAccessibleDescription();

		await user.click(types.getByRole("radio", { name: "Entrada" }));

		expect(name).toHaveAttribute("placeholder", "Ej: Trabajo");
		expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
			"Es un grupo: el monto lo anotas después, como asiento."
		);
	});

	it("hides what only applies to expenses and keeps it when coming back", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(null);
		httpTesting.expectOne("/api/v1/sections/codes").flush([]);

		await user.type(screen.getByLabelText("Nombre"), "Hogar");
		const share = screen.getByLabelText("Mi porcentaje");
		await user.clear(share);
		await user.type(share, "50");
		await user.click(await screen.findByRole("radio", { name: "Prici" }));
		await user.click(screen.getByRole("switch", alreadyCounted));
		await user.click(screen.getByRole("radio", { name: "Entrada" }));

		expect(
			screen.queryByRole("group", { name: "Mi parte por defecto" })
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("radiogroup", restPicker)
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("switch", alreadyCounted)
		).not.toBeInTheDocument();

		await user.click(screen.getByRole("radio", { name: "Salida" }));

		expect(screen.getByLabelText("Mi porcentaje")).toHaveValue("50");
		expect(
			await screen.findByRole("radio", { name: "Prici" })
		).toHaveAttribute("aria-checked", "true");
		expect(screen.getByRole("switch", alreadyCounted)).toBeChecked();
		await user.click(screen.getByRole("button", { name: "Crear sección" }));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections"
		);
		expect(request.request.body).toEqual({
			name: "Hogar",
			type: "expense",
			shareType: "percent",
			shareValue: 50,
			countsInTotal: false,
			recurringByDefault: false,
			defaultContactId: "c-prici"
		});
		request.flush(sectionFixture());
	});

	it("does not let an invalid share block an entry section", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(null);
		httpTesting.expectOne("/api/v1/sections/codes").flush([]);

		await user.type(screen.getByLabelText("Nombre"), "Trabajo");
		const share = screen.getByLabelText("Mi porcentaje");
		await user.clear(share);
		await user.type(share, "150");
		await user.click(screen.getByRole("button", { name: "Crear sección" }));
		expect(
			screen.getByText("El porcentaje va de 0 a 100.")
		).toBeInTheDocument();
		expect(share).toHaveFocus();

		await user.click(screen.getByRole("radio", { name: "Entrada" }));
		await user.click(screen.getByRole("button", { name: "Crear sección" }));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections"
		);
		expect(request.request.body).toEqual({
			name: "Trabajo",
			type: "income",
			countsInTotal: true,
			recurringByDefault: false
		});
		request.flush(sectionFixture({ type: "income" }));
	});

	it("explains my share as a percentage and as a fixed amount", async () => {
		const user = userEvent.setup();
		await renderEditor(sectionFixture());

		const share = screen.getByRole("group", {
			name: "Mi parte por defecto"
		});
		expect(share).toHaveAccessibleDescription(
			"Para gastos compartidos: cuánto de cada asiento pagas tú. Un arriendo a medias: 50%. Cada asiento puede cambiarla."
		);
		await user.click(screen.getByRole("radio", { name: "Monto fijo" }));
		expect(share).toHaveAccessibleDescription(
			"Para gastos compartidos: cuánto de cada asiento pagas tú. Es tu máximo en cada asiento, no el total de la sección. Cada asiento puede cambiarla."
		);
	});

	it("offers to count again an entry section that is out of the total", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderEditor(
			sectionFixture({ type: "income", countsInTotal: false })
		);

		const toggle = screen.getByRole("switch", alreadyCounted);
		expect(toggle).toBeChecked();
		await user.click(toggle);
		expect(screen.getByRole("switch", alreadyCounted)).not.toBeChecked();
		await user.click(
			screen.getByRole("button", { name: "Guardar cambios" })
		);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections/s-home"
		);
		expect(request.request.body).toEqual({ countsInTotal: true });
		request.flush(sectionFixture({ type: "income" }));
	});
});
