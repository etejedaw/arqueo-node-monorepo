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

import { ToastService } from "../../../../core/services/toast";
import { CreateMonthDialog } from "./create-month-dialog";
import { type CreateMonthData } from "./create-month-dialog.model";

const PERIODS_URL = "/api/v1/periods";

const periods = [
	{ id: "p-oct", year: 2026, month: 10, closedAt: null },
	{ id: "p-dec", year: 2026, month: 12, closedAt: null }
];

describe("CreateMonthDialog", () => {
	let close: ReturnType<typeof vi.fn>;
	let toastError: ReturnType<typeof vi.fn>;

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

	async function renderDialog(extra: Partial<CreateMonthData> = {}) {
		close = vi.fn();
		toastError = vi.fn();
		const data: CreateMonthData = {
			shown: { year: 2026, month: 12 },
			periods,
			...extra
		};
		await render(CreateMonthDialog, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: ToastService, useValue: { error: toastError } },
				{ provide: NgpDialogRef, useValue: { data, close } }
			]
		});
		return TestBed.inject(HttpTestingController);
	}

	function years() {
		return within(screen.getByRole("group", { name: "Año" }));
	}

	function months() {
		return within(screen.getByRole("group", { name: "Mes" }));
	}

	it("suggests the closest free month before the one shown and focuses it", async () => {
		await renderDialog();

		expect(
			months().getByRole("button", { name: "Noviembre de 2026" })
		).toHaveFocus();
		expect(
			screen.getByRole("button", { name: "Crear noviembre 2026" })
		).toBeInTheDocument();
		expect(screen.getByRole("status")).toHaveTextContent(
			"se copian las secciones de octubre 2026 y los asientos"
		);
	});

	it("offers every year the API accepts", async () => {
		await renderDialog();

		const options = years().getAllByRole("button");
		expect(options[0]).toHaveTextContent("2000");
		expect(options.at(-1)).toHaveTextContent("2100");
	});

	it("does not let an existing month be chosen", async () => {
		await renderDialog();

		expect(
			months().getByRole("button", {
				name: "Diciembre de 2026, ya existe"
			})
		).toBeDisabled();
		expect(
			screen.getByText("Los meses tachados ya existen.")
		).toBeInTheDocument();
	});

	it("explains that a month before all the others has no entries and creates it once", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderDialog();

		await user.click(years().getByRole("button", { name: "2025" }));
		await user.click(
			months().getByRole("button", { name: "Marzo de 2025" })
		);
		expect(screen.getByRole("status")).toHaveTextContent(
			"se copian las secciones de octubre 2026, el más cercano, pero nace sin asientos"
		);
		await user.click(
			screen.getByRole("button", { name: "Crear marzo 2025" })
		);
		await user.click(
			screen.getByRole("button", { name: "Creando marzo 2025…" })
		);

		const request = httpTesting.expectOne(PERIODS_URL);
		expect(request.request.body).toEqual({ year: 2025, month: 3 });
		request.flush(
			{ id: "p-mar", year: 2025, month: 3, closedAt: null },
			{ status: 201, statusText: "Created" }
		);
		expect(close).toHaveBeenCalledExactlyOnceWith({
			created: { year: 2025, month: 3 }
		});
	});

	it("asks for another month when the year chosen already has that one", async () => {
		const user = userEvent.setup();
		await renderDialog({
			periods: [
				...periods,
				{ id: "p-nov-25", year: 2025, month: 11, closedAt: null }
			]
		});

		await user.click(years().getByRole("button", { name: "2025" }));
		expect(screen.getByRole("status")).toHaveTextContent(
			"Noviembre 2025 ya existe"
		);
		await user.click(screen.getByRole("button", { name: "Crear mes" }));

		expect(
			months().getByRole("button", { name: "Enero de 2025" })
		).toHaveFocus();
		expect(close).not.toHaveBeenCalled();
	});

	it("goes to the month when it was created somewhere else meanwhile", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderDialog();

		await user.click(
			screen.getByRole("button", { name: "Crear noviembre 2026" })
		);
		httpTesting.expectOne(PERIODS_URL).flush(
			{
				statusCode: 409,
				code: "PERIOD_ALREADY_EXISTS",
				message: "The month already exists"
			},
			{ status: 409, statusText: "Conflict" }
		);

		expect(close).toHaveBeenCalledExactlyOnceWith({
			created: { year: 2026, month: 11 }
		});
	});

	it("keeps the chosen month to try again when it fails", async () => {
		const user = userEvent.setup();
		const httpTesting = await renderDialog();

		await user.click(
			screen.getByRole("button", { name: "Crear noviembre 2026" })
		);
		httpTesting
			.expectOne(PERIODS_URL)
			.flush(null, { status: 500, statusText: "Error" });

		expect(toastError).toHaveBeenCalledOnce();
		expect(close).not.toHaveBeenCalled();
		expect(
			await screen.findByRole("button", { name: "Crear noviembre 2026" })
		).toBeInTheDocument();
	});
});
