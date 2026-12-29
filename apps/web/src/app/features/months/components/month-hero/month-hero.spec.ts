import "@testing-library/jest-dom/vitest";

import { provideRouter } from "@angular/router";
import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { type MonthSummary, type Period } from "../../../../core/models";
import { summaryFixture } from "../../testing/month-fixtures";
import { MonthHero } from "./month-hero";

describe("MonthHero", () => {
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
		vi.unstubAllGlobals();
	});

	async function renderHero(
		inputs: {
			summary?: MonthSummary | null;
			loading?: boolean;
			periods?: Period[];
		} = {}
	) {
		const deleteRequested = vi.fn();
		const closeRequested = vi.fn();
		const reopenRequested = vi.fn();
		const result = await render(MonthHero, {
			on: { deleteRequested, closeRequested, reopenRequested },
			providers: [provideAppLocale(), provideRouter([])],
			inputs: {
				month: { year: 2026, month: 12 },
				periods: inputs.periods ?? [],
				summary:
					inputs.summary === undefined
						? summaryFixture({
								income: 2935000,
								expenses: 1343970,
								balance: 1591030,
								pendingExpenses: 913700,
								balancePercentOfIncome: 54.2
							})
						: inputs.summary,
				loading: inputs.loading ?? false
			}
		});
		return {
			container: result.container,
			deleteRequested,
			closeRequested,
			reopenRequested
		};
	}

	it("titles the month with its name and its year", async () => {
		await renderHero();

		expect(
			screen.getByRole("heading", { level: 1, name: "Diciembre 2026" })
		).toBeInTheDocument();
		expect(screen.getByText("2026")).toHaveClass("text-fg-muted");
	});

	it("shows the balance of the month with what comes in, goes out and is still to pay", async () => {
		await renderHero();

		const balance = within(
			screen.getByRole("group", { name: "Saldo del mes" })
		);
		expect(balance.getByText("$1.591.030")).toBeInTheDocument();
		const amounts = balance.getAllByRole("definition");
		expect(
			balance
				.getAllByRole("term")
				.map((term, index) => [
					term.textContent?.trim(),
					amounts[index].textContent?.trim()
				])
		).toEqual([
			["Entradas", "$2.935.000"],
			["Salidas", "$1.343.970"],
			["Por pagar", "$913.700"]
		]);
		expect(amounts[0]).toHaveClass("text-income");
		expect(amounts[2]).toHaveClass("text-warning");
	});

	it("steps to the months around the one shown from its title", async () => {
		await renderHero({
			periods: [
				{ id: "p-nov", year: 2026, month: 11, closedAt: null },
				{ id: "p-dec", year: 2026, month: 12, closedAt: null }
			]
		});

		expect(
			screen.getByRole("link", { name: "Mes anterior: Noviembre 2026" })
		).toHaveAttribute("href", "/months/2026/11");
	});

	it("shows a negative income with its sign and as money going out", async () => {
		await renderHero({ summary: summaryFixture({ income: -15000 }) });

		expect(screen.getByText("−$15.000")).toHaveClass("text-expense");
	});

	it("keeps the minus of expenses that are really negative", async () => {
		await renderHero({ summary: summaryFixture({ expenses: -15000 }) });

		expect(screen.getByText("−$15.000")).toBeInTheDocument();
	});

	it("paints a negative balance as money going out", async () => {
		await renderHero({ summary: summaryFixture({ balance: -15000 }) });

		expect(screen.getByText("−$15.000")).toHaveClass("text-expense");
		expect(screen.getByText("Nada")).toBeInTheDocument();
	});

	it("tells which part of the income the balance is", async () => {
		await renderHero();

		expect(screen.getByText("54,2% de las entradas")).toBeInTheDocument();
	});

	it("keeps the minus in the percentage of a negative balance", async () => {
		await renderHero({
			summary: summaryFixture({
				balance: -15000,
				balancePercentOfIncome: -12.5
			})
		});

		expect(screen.getByText("−12,5% de las entradas")).toBeInTheDocument();
	});

	it("leaves the percentage out when the month has no income", async () => {
		await renderHero({
			summary: summaryFixture({ balancePercentOfIncome: null })
		});

		expect(screen.queryByText(/de las entradas/)).not.toBeInTheDocument();
	});

	it("links to the contact summaries without offering to create anything", async () => {
		await renderHero();

		expect(
			screen.getByRole("link", { name: "Resumen por contacto" })
		).toHaveAttribute("href", "/months/2026/12/contacts");
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("asks to delete a month that exists from its menu", async () => {
		const user = userEvent.setup();
		const { deleteRequested } = await renderHero({
			periods: [{ id: "p-dec", year: 2026, month: 12, closedAt: null }]
		});

		await user.click(
			screen.getByRole("button", { name: "Acciones de diciembre 2026" })
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Eliminar mes" })
		);

		expect(deleteRequested).toHaveBeenCalledOnce();
	});

	it("asks to close an open month from its menu", async () => {
		const user = userEvent.setup();
		const { closeRequested } = await renderHero({
			periods: [{ id: "p-dec", year: 2026, month: 12, closedAt: null }]
		});
		expect(screen.queryByText("Cerrado")).not.toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: "Acciones de diciembre 2026" })
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Cerrar mes" })
		);

		expect(closeRequested).toHaveBeenCalledOnce();
	});

	it("marks a closed month and only offers to open it", async () => {
		const user = userEvent.setup();
		const { reopenRequested } = await renderHero({
			periods: [
				{
					id: "p-dec",
					year: 2026,
					month: 12,
					closedAt: "2027-01-02T12:00:00.000Z"
				}
			]
		});
		expect(screen.getByText("Cerrado")).toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: "Acciones de diciembre 2026" })
		);
		const reopen = await screen.findByRole("menuitem", {
			name: "Abrir mes"
		});
		expect(screen.getAllByRole("menuitem")).toEqual([reopen]);
		await user.click(reopen);

		expect(reopenRequested).toHaveBeenCalledOnce();
	});

	it("has no menu for a month that does not exist", async () => {
		await renderHero({
			summary: null,
			periods: [{ id: "p-nov", year: 2026, month: 11, closedAt: null }]
		});

		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("keeps only the title while there is no summary", async () => {
		const { container } = await renderHero({ summary: null });

		expect(
			screen.getByRole("heading", { level: 1, name: "Diciembre 2026" })
		).toBeInTheDocument();
		expect(screen.queryByRole("group")).not.toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
		expect(container.querySelector("ui-skeleton")).toBeNull();
	});

	it("draws the shape of the balance while the month loads", async () => {
		const { container } = await renderHero({
			summary: null,
			loading: true
		});

		expect(
			container.querySelectorAll("ui-skeleton").length
		).toBeGreaterThan(0);
		expect(screen.queryByRole("group")).not.toBeInTheDocument();
	});
});
