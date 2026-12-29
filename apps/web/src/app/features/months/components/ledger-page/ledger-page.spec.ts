import "@testing-library/jest-dom/vitest";

import { CdkDrag, CdkDropList } from "@angular/cdk/drag-drop";
import { By } from "@angular/platform-browser";
import { render, screen, waitFor, within } from "@testing-library/angular";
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
			markSectionPaid: vi.fn(),
			isPaid: row => row.paid,
			isSaving: () => false
		};
		const folding = { isCollapsed: () => false, toggle: vi.fn() };
		const outputs = {
			rowOpened: vi.fn(),
			rowMoved: vi.fn(),
			rowAdded: vi.fn(),
			sectionAction: vi.fn(),
			sectionMoved: vi.fn(),
			sectionAdded: vi.fn()
		};
		const { fixture } = await render(LedgerPage, {
			providers: [provideAppLocale()],
			inputs: {
				...inputs,
				balance: inputs.balance ?? null,
				paid,
				folding
			},
			on: outputs
		});
		return { ...outputs, folding, fixture };
	}

	it("titles the income page and totals it", async () => {
		await renderPage({
			column: { type: "income", cards: [] },
			total: 2450000
		});

		const page = within(screen.getByRole("region", { name: "Entradas" }));
		expect(
			page.getByRole("heading", { level: 2, name: "Entradas" })
		).toBeInTheDocument();
		expect(page.getByText("Total entradas")).toBeInTheDocument();
		expect(page.getByText("$2.450.000")).toHaveClass("text-income");
		expect(page.queryByText("Saldo")).not.toBeInTheDocument();
	});

	it("titles the expense page and closes it with the balance", async () => {
		await renderPage({
			column: expenseColumn,
			total: 650000,
			balance: 1800000
		});

		const page = within(screen.getByRole("region", { name: "Salidas" }));
		expect(page.getByText("Total salidas").parentElement).toHaveTextContent(
			/^Total salidas \$650\.000$/
		);
		expect(page.getByText("Saldo")).toBeInTheDocument();
		expect(page.getByText("$1.800.000")).toBeInTheDocument();
	});

	it.each(["income", "expense"] as const)(
		"keeps the minus of a %s total that is really negative",
		async type => {
			await renderPage({ column: { type, cards: [] }, total: -15000 });

			expect(screen.getByText("−$15.000")).toBeInTheDocument();
		}
	);

	it("asks to fold the section whose button is pressed", async () => {
		const user = userEvent.setup();
		const { folding } = await renderPage({
			column: expenseColumn,
			total: 650000
		});

		await user.click(
			screen.getByRole("button", { name: "Contraer Hogar" })
		);

		expect(folding.toggle).toHaveBeenCalledExactlyOnceWith(home);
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

		await user.click(screen.getByRole("button", { name: /^Ver Arriendo/ }));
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

	it("offers another section of its type next to its title", async () => {
		const user = userEvent.setup();
		const outputs = await renderPage({
			column: expenseColumn,
			total: 650000
		});

		await user.click(
			screen.getByRole("button", { name: "Nueva sección de salida" })
		);

		expect(outputs.sectionAdded).toHaveBeenCalledExactlyOnceWith("expense");
	});

	it("explains what a section is while the page has none", async () => {
		await renderPage({ column: { type: "income", cards: [] }, total: 0 });

		expect(
			screen.getByText(
				"Crea una, como “Trabajo”, y anota dentro tu sueldo."
			)
		).toBeInTheDocument();
	});

	it("announces a row moved inside its section and forwards it", async () => {
		const user = userEvent.setup();
		const { rowMoved, sectionMoved } = await renderPage({
			column: {
				type: "expense",
				cards: [
					{
						...expenseColumn.cards[0],
						rows: [
							rowFixture(),
							rowFixture({ id: "t-water", description: "Agua" })
						]
					}
				]
			},
			total: 0
		});

		screen.getByRole("button", { name: "Mover Agua" }).focus();
		await user.keyboard("{ArrowUp}");

		expect(rowMoved).toHaveBeenCalledExactlyOnceWith({
			sectionId: "s-home",
			rowId: "t-water",
			toIndex: 0
		});
		expect(sectionMoved).not.toHaveBeenCalled();
		expect(screen.getByRole("status")).toHaveTextContent(
			"Agua: posición 1 de 2 en Hogar"
		);
	});

	describe("moving sections", () => {
		const threeSections: MonthColumn = {
			type: "expense",
			cards: ["Hogar", "Mascotas", "Viajes"].map(name => ({
				section: sectionFixture({ id: `s-${name}`, name }),
				summary: summarySectionFixture({ id: `s-${name}`, name }),
				rows: [],
				contactNames: new Map()
			}))
		};

		it("moves one step from the menu, announces it and keeps the focus", async () => {
			const user = userEvent.setup();
			const { sectionMoved } = await renderPage({
				column: threeSections,
				total: 0
			});
			const trigger = screen.getByRole("button", {
				name: "Acciones de Mascotas"
			});

			await user.click(trigger);
			await user.click(
				await screen.findByRole("menuitem", { name: "Subir" })
			);

			expect(sectionMoved).toHaveBeenCalledExactlyOnceWith({
				sectionId: "s-Mascotas",
				toIndex: 0
			});
			expect(screen.getByRole("status")).toHaveTextContent(
				"Mascotas: posición 1 de 3 en Salidas"
			);
			await waitFor(() => expect(trigger).toHaveFocus());
		});

		it("moves one step with the arrows of the handle", async () => {
			const user = userEvent.setup();
			const { sectionMoved } = await renderPage({
				column: threeSections,
				total: 0
			});
			const handle = screen.getByRole("button", {
				name: "Mover Mascotas"
			});

			handle.focus();
			await user.keyboard("{ArrowDown}");

			expect(sectionMoved).toHaveBeenCalledExactlyOnceWith({
				sectionId: "s-Mascotas",
				toIndex: 2
			});
			expect(handle).toHaveFocus();
		});

		it("moves a dropped section and ignores a drop in its own place", async () => {
			const { sectionMoved, fixture } = await renderPage({
				column: threeSections,
				total: 0
			});
			const list = fixture.debugElement
				.query(By.directive(CdkDropList))
				.injector.get(CdkDropList);
			const drop = (previousIndex: number, currentIndex: number) =>
				list.dropped.emit({
					previousIndex,
					currentIndex
				} as Parameters<typeof list.dropped.emit>[0]);

			drop(1, 1);
			expect(sectionMoved).not.toHaveBeenCalled();
			drop(2, 0);

			expect(sectionMoved).toHaveBeenCalledExactlyOnceWith({
				sectionId: "s-Viajes",
				toIndex: 0
			});
		});

		it("cancels a drag with escape, but not the next one", async () => {
			const user = userEvent.setup();
			const { sectionMoved, fixture } = await renderPage({
				column: threeSections,
				total: 0
			});
			const drag = fixture.debugElement
				.query(By.directive(CdkDrag))
				.injector.get(CdkDrag);
			const list = fixture.debugElement
				.query(By.directive(CdkDropList))
				.injector.get(CdkDropList);
			const start = () =>
				drag.started.emit(
					{} as Parameters<typeof drag.started.emit>[0]
				);
			const drop = () =>
				list.dropped.emit({
					previousIndex: 0,
					currentIndex: 2
				} as Parameters<typeof list.dropped.emit>[0]);

			start();
			await user.keyboard("{Escape}");
			drop();
			expect(sectionMoved).not.toHaveBeenCalled();

			start();
			drop();
			expect(sectionMoved).toHaveBeenCalledOnce();
		});
	});
});
