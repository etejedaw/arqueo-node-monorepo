import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../../core/locale/app-locale";
import { summaryFixture } from "../testing/month-fixtures";
import { MonthPage } from "./month-page";

describe("MonthPage", () => {
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2026, 11, 8, 10, 0));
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
		httpTesting.verify();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	async function renderPage() {
		const result = await render(MonthPage, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				provideAppLocale()
			],
			routes: [{ path: "months/:year/:month", component: MonthPage }],
			initialRoute: "/months/2026/12"
		});
		httpTesting = TestBed.inject(HttpTestingController);
		return result;
	}

	function answerPeriods() {
		httpTesting
			.expectOne("/api/v1/periods")
			.flush([{ id: "p-dec", year: 2026, month: 12, closedAt: null }]);
	}

	function answerMonth(summaryStatus = 200) {
		const summary = httpTesting.expectOne(
			"/api/v1/periods/2026/12/summary"
		);
		const sections = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections"
		);
		const rows = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions"
		);
		if (summaryStatus !== 200) {
			summary.flush(null, { status: summaryStatus, statusText: "Error" });
			expect(sections.cancelled).toBe(true);
			expect(rows.cancelled).toBe(true);
			return;
		}
		summary.flush(summaryFixture());
		sections.flush([]);
		rows.flush([]);
	}

	it("shows the shape of the month while it loads", async () => {
		const { fixture } = await renderPage();
		fixture.detectChanges();

		expect(screen.getByRole("status")).toHaveTextContent("Cargando el mes");
		expect(
			screen.getByRole("heading", { level: 1, name: "Diciembre 2026" })
		).toBeInTheDocument();
		answerPeriods();
		answerMonth();
	});

	it("offers a retry when the month fails to load and loads it again", async () => {
		const user = userEvent.setup();
		const { fixture } = await renderPage();
		answerPeriods();
		answerMonth(500);
		await fixture.whenStable();

		expect(
			await screen.findByRole("heading", {
				name: "No pudimos cargar diciembre 2026"
			})
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Reintentar" }));
		answerMonth();
		await fixture.whenStable();

		expect(
			await screen.findByRole("group", { name: "Saldo del mes" })
		).toBeInTheDocument();
	});

	it("guides an empty month to its first sections", async () => {
		const { fixture } = await renderPage();
		answerPeriods();
		answerMonth();
		await fixture.whenStable();

		expect(
			await screen.findByRole("button", {
				name: "Nueva sección de entrada"
			})
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Nueva sección de salida" })
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Agregar asiento" })
		).not.toBeInTheDocument();
	});

	it("keeps both pages of the book and hides the one not chosen on small screens", async () => {
		const user = userEvent.setup();
		const { fixture } = await renderPage();
		answerPeriods();
		answerMonth();
		await fixture.whenStable();

		const income = await screen.findByRole("region", { name: "Entradas" });
		const expense = screen.getByRole("region", { name: "Salidas" });
		const host = (region: HTMLElement) =>
			region.closest("app-ledger-page")!;
		expect(screen.getByRole("radio", { name: "Salidas" })).toHaveAttribute(
			"aria-checked",
			"true"
		);
		expect(host(income)).toHaveClass("hidden", "lg:block");
		expect(host(expense)).not.toHaveClass("hidden");

		await user.click(screen.getByRole("radio", { name: "Entradas" }));

		expect(host(income)).not.toHaveClass("hidden");
		expect(host(expense)).toHaveClass("hidden", "lg:block");
	});

	it("links to the contact summaries of the month", async () => {
		const { fixture } = await renderPage();
		answerPeriods();
		answerMonth();
		await fixture.whenStable();

		expect(
			await screen.findByRole("link", { name: "Resumen por contacto" })
		).toHaveAttribute("href", "/months/2026/12/contacts");
	});
});
