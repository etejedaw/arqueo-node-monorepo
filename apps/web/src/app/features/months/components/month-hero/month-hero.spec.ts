import "@testing-library/jest-dom/vitest";

import { provideRouter } from "@angular/router";
import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { type MonthSummary } from "../../../../core/models";
import { summaryFixture } from "../../testing/month-fixtures";
import { MonthHero } from "./month-hero";

describe("MonthHero", () => {
	async function renderHero(
		inputs: {
			summary?: MonthSummary | null;
			loading?: boolean;
			canAddRows?: boolean;
		} = {}
	) {
		const rowAdded = vi.fn();
		const sectionAdded = vi.fn();
		const result = await render(MonthHero, {
			providers: [provideAppLocale(), provideRouter([])],
			inputs: {
				month: { year: 2026, month: 12 },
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
				loading: inputs.loading ?? false,
				canAddRows: inputs.canAddRows ?? true
			},
			on: { rowAdded, sectionAdded }
		});
		return { rowAdded, sectionAdded, container: result.container };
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
		expect(
			balance
				.getAllByRole("listitem")
				.map(item => item.textContent?.trim())
		).toEqual([
			"+$2.935.000 entradas",
			"−$1.343.970 salidas",
			"$913.700 por pagar"
		]);
		expect(balance.getByText("+$2.935.000 entradas")).toHaveClass(
			"bg-income-subtle"
		);
		expect(balance.getByText("$913.700 por pagar")).toHaveClass(
			"bg-warning-subtle"
		);
	});

	it("paints a negative balance as money going out", async () => {
		await renderHero({ summary: summaryFixture({ balance: -15000 }) });

		expect(screen.getByText("$-15.000")).toHaveClass("text-expense");
		expect(screen.getByText("Nada por pagar")).toBeInTheDocument();
	});

	it("offers adding an entry and a section, and links to the contact summaries", async () => {
		const user = userEvent.setup();
		const { rowAdded, sectionAdded } = await renderHero();

		await user.click(
			screen.getByRole("button", { name: "Agregar asiento" })
		);
		await user.click(screen.getByRole("button", { name: "Nueva sección" }));

		expect(rowAdded).toHaveBeenCalledOnce();
		expect(sectionAdded).toHaveBeenCalledOnce();
		expect(
			screen.getByRole("link", { name: "Resumen por contacto" })
		).toHaveAttribute("href", "/months/2026/12/contacts");
	});

	it("only offers a new section while the month has none", async () => {
		await renderHero({ canAddRows: false });

		expect(
			screen.queryByRole("button", { name: "Agregar asiento" })
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Nueva sección" })
		).toBeInTheDocument();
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
