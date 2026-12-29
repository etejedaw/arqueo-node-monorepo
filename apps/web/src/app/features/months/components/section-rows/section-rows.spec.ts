import "@testing-library/jest-dom/vitest";

import { CdkDrag, CdkDropList } from "@angular/cdk/drag-drop";
import { By } from "@angular/platform-browser";
import { render, screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { type PaidToggle } from "../../inject-paid-toggle";
import {
	rowFixture,
	sectionFixture,
	summarySectionFixture
} from "../../testing/month-fixtures";
import { SectionRows } from "./section-rows";

describe("SectionRows", () => {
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

	async function renderRows(
		names = ["Arriendo", "Luz", "Agua"],
		editable = true
	) {
		const paid: PaidToggle = {
			toggle: vi.fn(),
			markSectionPaid: vi.fn(),
			isPaid: row => row.paid,
			isSaving: () => false
		};
		const outputs = { rowOpened: vi.fn(), rowMoved: vi.fn() };
		const { fixture } = await render(SectionRows, {
			providers: [provideAppLocale()],
			inputs: {
				card: {
					section: sectionFixture(),
					summary: summarySectionFixture(),
					rows: names.map(description =>
						rowFixture({ id: `t-${description}`, description })
					),
					contactNames: new Map()
				},
				paid,
				editable
			},
			on: outputs
		});
		const list = fixture.debugElement
			.query(By.directive(CdkDropList))
			.injector.get(CdkDropList);
		const drop = (previousIndex: number, currentIndex: number) =>
			list.dropped.emit({
				previousIndex,
				currentIndex
			} as Parameters<typeof list.dropped.emit>[0]);
		return { ...outputs, fixture, drop };
	}

	function handle(name: string) {
		return screen.getByRole("button", { name: `Mover ${name}` });
	}

	it("moves one step with the arrows of the handle and keeps the focus", async () => {
		const user = userEvent.setup();
		const { rowMoved } = await renderRows();

		handle("Luz").focus();
		await user.keyboard("{ArrowDown}");
		await user.keyboard("{ArrowUp}");

		expect(rowMoved.mock.calls).toEqual([
			[{ rowId: "t-Luz", toIndex: 2 }],
			[{ rowId: "t-Luz", toIndex: 0 }]
		]);
		expect(handle("Luz")).toHaveFocus();
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
	});

	it("moves one step from the menu of the handle, without dragging", async () => {
		const user = userEvent.setup();
		const { rowMoved, rowOpened } = await renderRows();

		await user.click(handle("Agua"));
		await user.click(
			await screen.findByRole("menuitem", { name: "Subir" })
		);

		expect(rowMoved).toHaveBeenCalledExactlyOnceWith({
			rowId: "t-Agua",
			toIndex: 1
		});
		expect(rowOpened).not.toHaveBeenCalled();
		await waitFor(() => expect(handle("Agua")).toHaveFocus());
	});

	it("does not move a row past the ends of its section", async () => {
		const user = userEvent.setup();
		const { fixture, rowMoved } = await renderRows();

		handle("Arriendo").focus();
		await user.keyboard("{ArrowUp}");
		handle("Agua").focus();
		await user.keyboard("{ArrowDown}");
		expect(rowMoved).not.toHaveBeenCalled();

		await user.click(handle("Arriendo"));
		await screen.findByRole("menuitem", { name: "Subir" });
		await fixture.whenStable();
		expect(screen.getByRole("menuitem", { name: "Subir" })).toHaveAttribute(
			"data-disabled"
		);
		expect(
			screen.getByRole("menuitem", { name: "Bajar" })
		).not.toHaveAttribute("data-disabled");
	});

	it("moves a dropped row and ignores a drop in its own place", async () => {
		const { rowMoved, drop } = await renderRows();

		drop(1, 1);
		expect(rowMoved).not.toHaveBeenCalled();
		drop(2, 0);

		expect(rowMoved).toHaveBeenCalledExactlyOnceWith({
			rowId: "t-Agua",
			toIndex: 0
		});
	});

	it("cancels a drag with escape, but not the next one", async () => {
		const user = userEvent.setup();
		const { fixture, rowMoved, drop } = await renderRows();
		const drag = fixture.debugElement
			.query(By.directive(CdkDrag))
			.injector.get(CdkDrag);
		const start = () =>
			drag.started.emit({} as Parameters<typeof drag.started.emit>[0]);

		start();
		await user.keyboard("{Escape}");
		drop(0, 2);
		expect(rowMoved).not.toHaveBeenCalled();

		start();
		drop(0, 2);
		expect(rowMoved).toHaveBeenCalledOnce();
	});

	it("still opens a row when it is pressed outside its handle", async () => {
		const user = userEvent.setup();
		const { rowOpened, rowMoved } = await renderRows();

		await user.click(screen.getByRole("button", { name: /^Ver Luz/ }));

		expect(rowOpened).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ id: "t-Luz" })
		);
		expect(rowMoved).not.toHaveBeenCalled();
	});

	it.each([
		["the only row of a section", ["Arriendo"], true],
		["the rows of a closed month", ["Arriendo", "Luz"], false]
	])("has no handle for %s", async (_label, names, editable) => {
		await renderRows(names, editable);

		expect(
			screen.queryByRole("button", { name: /^Mover/ })
		).not.toBeInTheDocument();
	});
});
