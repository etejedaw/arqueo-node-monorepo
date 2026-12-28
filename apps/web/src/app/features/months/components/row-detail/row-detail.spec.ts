import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { NgpDialogRef } from "ng-primitives/dialog";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { rowFixture, sectionFixture } from "../../testing/month-fixtures";
import { RowDetail } from "./row-detail";
import { type RowDetailData } from "./row-detail.model";

const work = sectionFixture({ id: "s-work", name: "Trabajo", type: "income" });
const contactNames = new Map([
	["c-prici", "Prici"],
	["c-juan", "Juan"]
]);

describe("RowDetail", () => {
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
		vi.unstubAllGlobals();
	});

	async function renderDetail(extra: Partial<RowDetailData> = {}) {
		close = vi.fn();
		const data: RowDetailData = {
			editable: true,
			month: { year: 2026, month: 12 },
			section: sectionFixture(),
			row: rowFixture(),
			paid: false,
			contactNames,
			...extra
		};
		await render(RowDetail, {
			providers: [
				provideAppLocale(),
				{ provide: NgpDialogRef, useValue: { data, close } }
			]
		});
	}

	function fact(label: string) {
		return screen.getByText(label, { selector: "dt" }).nextElementSibling;
	}

	it("shows an expense without any field to edit", async () => {
		await renderDetail({ paid: true });

		expect(
			screen.getByRole("dialog", { name: "Arriendo" })
		).toHaveAccessibleDescription("En la sección “Hogar”");
		expect(screen.getByText("$650.000")).toBeInTheDocument();
		expect(fact("Estado")).toHaveTextContent("Pagado");
		expect(fact("Repetición")).toHaveTextContent("Una vez");
		expect(screen.queryByText("Mi parte")).not.toBeInTheDocument();
		expect(screen.queryByText("Fecha")).not.toBeInTheDocument();
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
	});

	it("says that an entry of an auto-paid section is paid automatically", async () => {
		await renderDetail({ section: sectionFixture({ autoPaid: true }) });

		expect(fact("Estado")).toHaveTextContent("Pago automático");
	});

	it("shows an income with its notes and without a paid state", async () => {
		await renderDetail({
			section: work,
			row: rowFixture({
				series: { id: "x", kind: "recurring", endedAt: null },
				contactId: "c-juan",
				date: "2026-12-05",
				notes: "Llega el último día hábil"
			})
		});

		expect(screen.queryByText("Estado")).not.toBeInTheDocument();
		expect(fact("Fecha")).toHaveTextContent(/^\s*0?5.dic/);
		expect(fact("Repetición")).toHaveTextContent("Cada mes");
		expect(fact("Quién me lo debe")).toHaveTextContent("Juan");
		expect(
			screen.getByText("Llega el último día hábil")
		).toBeInTheDocument();
	});

	it("says that the contact of its section owes an income", async () => {
		await renderDetail({
			section: { ...work, defaultContactId: "c-prici" }
		});

		expect(fact("Quién me lo debe")).toHaveTextContent("Prici");
	});

	it("says whose the rest is, following the section when the row does not", async () => {
		await renderDetail({
			section: sectionFixture({ defaultContactId: "c-prici" }),
			row: rowFixture({ myShare: 325000 })
		});

		expect(fact("Mi parte")).toHaveTextContent("$325.000");
		expect(fact("El resto")).toHaveTextContent("$325.000 para Prici");
	});

	it("shows the installment and who pays part of it back", async () => {
		await renderDetail({
			row: rowFixture({
				series: { id: "x", kind: "installment", endedAt: null },
				installment: { number: 3, total: 8 },
				debtor: {
					contactId: "c-prici",
					amount: 210000,
					sectionId: "s-work"
				}
			})
		});

		expect(fact("Repetición")).toHaveTextContent("Cuota 3 de 8");
		expect(fact("Me devuelven")).toHaveTextContent(
			"Prici, $210.000 de esta cuota"
		);
	});

	it("lists the items with their date and my share", async () => {
		await renderDetail({
			row: rowFixture({
				items: [
					{
						id: "i1",
						description: "Jumbo",
						amount: 45990,
						shareType: "percent",
						shareValue: 50,
						myShare: 22995,
						date: "2026-12-08"
					}
				]
			})
		});

		const item = screen.getByRole("listitem");
		expect(item).toHaveTextContent("Jumbo");
		expect(item).toHaveTextContent("$45.990");
		expect(item).toHaveTextContent("mía $22.995");
	});

	it("asks to edit or just closes", async () => {
		const user = userEvent.setup();
		await renderDetail();

		await user.click(screen.getByRole("button", { name: "Editar" }));
		expect(close).toHaveBeenLastCalledWith({ edit: true });

		await user.click(screen.getByRole("button", { name: "Cerrar" }));
		expect(close).toHaveBeenLastCalledWith({ edit: false });
	});
});
