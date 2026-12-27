import "@testing-library/jest-dom/vitest";

import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { type PaidToggle } from "../../inject-paid-toggle";
import { type MonthColumn } from "../../month-view.model";
import {
	rowFixture,
	sectionFixture,
	summarySectionFixture
} from "../../testing/month-fixtures";
import { LedgerPage } from "./ledger-page";

const home = sectionFixture();

const expenseColumn: MonthColumn = {
	type: "expense",
	cards: [
		{
			section: home,
			summary: summarySectionFixture({
				total: 650000,
				myShare: 650000,
				rowCount: 1
			}),
			rows: [rowFixture()],
			contactNames: new Map()
		}
	]
};

describe("LedgerPage", () => {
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

	async function renderPage(inputs: {
		column: MonthColumn;
		total: number;
		balance?: number | null;
	}) {
		const paid: PaidToggle = {
			toggle: vi.fn(),
			isPaid: row => row.paid,
			isSaving: () => false
		};
		const outputs = {
			rowOpened: vi.fn(),
			rowAdded: vi.fn(),
			sectionAction: vi.fn(),
			sectionAdded: vi.fn()
		};
		await render(LedgerPage, {
			providers: [provideAppLocale()],
			inputs: { ...inputs, balance: inputs.balance ?? null, paid },
			on: outputs
		});
		return outputs;
	}

	it("titles the income page as the debit side and totals it", async () => {
		await renderPage({
			column: { type: "income", cards: [] },
			total: 2450000
		});

		const page = within(screen.getByRole("region", { name: "Entradas" }));
		expect(
			page.getByRole("heading", { level: 2, name: "Entradas" })
		).toBeInTheDocument();
		expect(page.getByText("Deber")).toBeInTheDocument();
		expect(page.getByText("Total entradas")).toBeInTheDocument();
		expect(page.getByText("+$2.450.000")).toHaveClass("text-income");
		expect(page.queryByText("Saldo")).not.toBeInTheDocument();
	});

	it("titles the expense page as the credit side and closes it with the balance", async () => {
		await renderPage({
			column: expenseColumn,
			total: 650000,
			balance: 1800000
		});

		const page = within(screen.getByRole("region", { name: "Salidas" }));
		expect(page.getByText("Haber")).toBeInTheDocument();
		expect(page.getByText("−$650.000")).toHaveClass("text-expense");
		expect(page.getByText("Saldo")).toBeInTheDocument();
		expect(page.getByText("$1.800.000")).toBeInTheDocument();
	});

	it("shows a zero balance", async () => {
		await renderPage({ column: expenseColumn, total: 0, balance: 0 });

		expect(screen.getByText("Saldo")).toBeInTheDocument();
	});

	it("forwards what happens in its sections", async () => {
		const user = userEvent.setup();
		const outputs = await renderPage({
			column: expenseColumn,
			total: 650000,
			balance: 0
		});

		await user.click(
			screen.getByRole("button", { name: /^Editar Arriendo/ })
		);
		await user.click(
			screen.getByRole("button", { name: "Agregar asiento en Hogar" })
		);
		await user.click(
			screen.getByRole("button", { name: "Acciones de Hogar" })
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Eliminar sección" })
		);

		expect(outputs.rowOpened).toHaveBeenCalledWith(
			expect.objectContaining({ id: "t-rent" })
		);
		expect(outputs.rowAdded).toHaveBeenCalledExactlyOnceWith("s-home");
		expect(outputs.sectionAction).toHaveBeenCalledExactlyOnceWith({
			card: expenseColumn.cards[0],
			action: "delete"
		});
	});

	it("offers a first section of its type while it has none", async () => {
		const user = userEvent.setup();
		const outputs = await renderPage({
			column: { type: "income", cards: [] },
			total: 0
		});

		expect(
			screen.getByText("Todavía no hay secciones de entrada.")
		).toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Nueva sección de entrada" })
		);

		expect(outputs.sectionAdded).toHaveBeenCalledExactlyOnceWith("income");
	});
});
