import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting,
	type TestRequest
} from "@angular/common/http/testing";
import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Router, RouterOutlet, type Routes } from "@angular/router";
import { render, screen, waitFor, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../core/locale/app-locale";
import { type Creditor, type Debt, type DebtMonth } from "../../core/models";
import { AmountsService } from "../../core/services/amounts";
import { CreditorPage } from "./creditor-page/creditor-page";
import { DebtsPage } from "./debts-page/debts-page";
import { creditorPath, creditorUrl, debtUrl } from "./debts-route";
import { DECEMBER_DEBT, ESTEBAN } from "./testing/debt-fixtures";

const ANA: Creditor = {
	id: "8f1c2f0e-3b5a-4c1d-9e2f-0a1b2c3d4e5f",
	name: "Ana"
};
const NOVEMBER = { year: 2026, month: 11 };
const DECEMBER = { year: 2026, month: 12 };
const BASE = "/api/v1/debts";

const routes: Routes = [
	{ path: "debts", pathMatch: "full", component: DebtsPage },
	{ matcher: creditorPath, component: CreditorPage }
];

@Component({ imports: [RouterOutlet], template: "<router-outlet />" })
class TestShell {}

describe("Debts interaction", () => {
	let httpTesting: HttpTestingController;
	let creditors: Creditor[];
	let months: Record<string, DebtMonth[]>;
	let failingUrls: string[];

	function answer(req: TestRequest) {
		const { url } = req.request;
		if (failingUrls.includes(url)) {
			return req.flush(null, { status: 500, statusText: "Error" });
		}
		if (url === BASE) {
			return req.flush(creditors);
		}
		const [id, year, month] = url.slice(BASE.length + 1).split("/");
		const creditor = creditors.find(candidate => candidate.id === id);
		if (creditor && !year) {
			return req.flush({ ...creditor, months: months[id] });
		}
		const found = (months[id] ?? []).find(
			item => item.year === +year && item.month === +month
		);
		if (!creditor || !found) {
			return req.flush(
				{ statusCode: 404, code: "DEBT_NOT_FOUND", message: "Nothing" },
				{ status: 404, statusText: "Not Found" }
			);
		}
		const debt: Debt = { ...DECEMBER_DEBT, ...found, creditor };
		return req.flush(debt);
	}

	function answerPending() {
		httpTesting
			.match(() => true)
			.filter(req => !req.cancelled)
			.forEach(answer);
	}

	async function untilVisible(assertion: () => void) {
		await waitFor(() => {
			TestBed.tick();
			answerPending();
			assertion();
		});
	}

	async function open(initialRoute: string) {
		await render(TestShell, {
			routes,
			initialRoute,
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				provideAppLocale()
			],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
			}
		});
	}

	function heading(name: string) {
		return screen.getByRole("heading", { level: 1, name });
	}

	beforeEach(() => {
		creditors = [ESTEBAN];
		failingUrls = [];
		months = {
			[ESTEBAN.id]: [
				{ ...NOVEMBER, total: -20_000 },
				{ ...DECEMBER, total: 615_000 }
			],
			[ANA.id]: []
		};
	});

	afterEach(() => {
		answerPending();
		httpTesting.verify();
	});

	it("opens the only person directly, in their latest month", async () => {
		await open("/debts");

		await untilVisible(() =>
			expect(
				screen.getByText("Total que me toca pagar")
			).toBeInTheDocument()
		);
		expect(TestBed.inject(Router).url).toBe(creditorUrl(ESTEBAN.id));
		expect(heading("Esteban")).toBeInTheDocument();
		expect(screen.getByText("$615.000")).toBeInTheDocument();
		expect(
			screen.getByRole("region", { name: "Lo que le pago a Esteban" })
		).toHaveTextContent(/Ripley.*cuota 3 de 8.*\$210\.000/);
		expect(
			within(
				screen.getByRole("list", { name: "Detalle de Ripley" })
			).getByText("Zapatos")
		).toBeInTheDocument();
		expect(
			screen.queryByRole("link", { name: /Todas las personas/ })
		).not.toBeInTheDocument();
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
	});

	it("moves between the months and reads a total in favour as such", async () => {
		await open(creditorUrl(ESTEBAN.id));
		await untilVisible(() =>
			expect(
				screen.getByRole("link", { name: "Diciembre 2026" })
			).toHaveAttribute("aria-current", "page")
		);

		await userEvent
			.setup()
			.click(screen.getByRole("link", { name: "Noviembre 2026" }));

		await untilVisible(() =>
			expect(screen.getByText("Total a mi favor")).toBeInTheDocument()
		);
		expect(screen.getByText("$20.000")).toBeInTheDocument();
		expect(
			screen.getByText("Es lo que Esteban me debe este mes.")
		).toBeInTheDocument();
		expect(TestBed.inject(Router).url).toBe(debtUrl(ESTEBAN.id, NOVEMBER));
	});

	it("hides the amounts without telling who owes whom", async () => {
		await open(debtUrl(ESTEBAN.id, NOVEMBER));
		await untilVisible(() =>
			expect(screen.getByText("Total a mi favor")).toBeInTheDocument()
		);

		TestBed.inject(AmountsService).toggle();

		await waitFor(() =>
			expect(screen.queryByText(/\$\d/)).not.toBeInTheDocument()
		);
		expect(screen.queryByText("Total a mi favor")).not.toBeInTheDocument();
		expect(screen.getByText("Total del mes")).toBeInTheDocument();
	});

	it("lists several people with their latest total", async () => {
		creditors = [ANA, ESTEBAN];
		await open("/debts");

		await untilVisible(() =>
			expect(screen.getByText("$615.000")).toBeInTheDocument()
		);
		const people = within(screen.getByRole("list", { name: "Personas" }));
		expect(
			people.getByRole("link", { name: /Ana.*Todavía no hay cuentas/ })
		).toHaveAttribute("href", creditorUrl(ANA.id));
		expect(
			people.getByRole("link", { name: /Esteban.*Diciembre 2026/ })
		).toHaveAttribute("href", creditorUrl(ESTEBAN.id));

		await userEvent
			.setup()
			.click(people.getByRole("link", { name: /Ana/ }));

		await untilVisible(() =>
			expect(
				screen.getByRole("heading", {
					name: "Todavía no hay cuentas con Ana"
				})
			).toBeInTheDocument()
		);
		expect(
			screen.getByRole("link", { name: "Todas las personas" })
		).toHaveAttribute("href", "/debts");
	});

	it("explains that nobody linked the user", async () => {
		creditors = [];
		await open("/debts");

		await untilVisible(() =>
			expect(
				screen.getByRole("heading", {
					name: "Nadie lleva cuentas contigo por ahora"
				})
			).toBeInTheDocument()
		);
	});

	it("shows a month without accounts and keeps the others at hand", async () => {
		await open(debtUrl(ESTEBAN.id, { year: 2026, month: 3 }));

		await untilVisible(() =>
			expect(
				screen.getByRole("heading", {
					name: "No hay nada en marzo 2026"
				})
			).toBeInTheDocument()
		);
		expect(
			screen.getByRole("link", { name: "Diciembre 2026" })
		).toBeInTheDocument();
	});

	it("shows someone who stopped sharing as if they did not exist", async () => {
		creditors = [];
		await open(debtUrl(ESTEBAN.id, DECEMBER));

		await untilVisible(() =>
			expect(
				screen.getByRole("heading", {
					name: "No hay cuentas que mostrar aquí"
				})
			).toBeInTheDocument()
		);
		expect(
			screen.queryByRole("button", { name: "Reintentar" })
		).not.toBeInTheDocument();
	});

	it("offers a retry when the server fails", async () => {
		failingUrls = [`${BASE}/${ESTEBAN.id}`, BASE];
		await open(creditorUrl(ESTEBAN.id));
		await untilVisible(() =>
			expect(
				screen.getByRole("heading", {
					name: "No pudimos cargar estas cuentas"
				})
			).toBeInTheDocument()
		);

		failingUrls = [];
		await userEvent
			.setup()
			.click(screen.getByRole("button", { name: "Reintentar" }));

		await untilVisible(() =>
			expect(screen.getByText("$615.000")).toBeInTheDocument()
		);
	});
});
