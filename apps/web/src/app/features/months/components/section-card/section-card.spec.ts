import "@testing-library/jest-dom/vitest";

import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { type PaidToggle } from "../../inject-paid-toggle";
import { type SectionCard as SectionCardData } from "../../month-view.model";
import {
	rowFixture,
	sectionFixture,
	summarySectionFixture
} from "../../testing/month-fixtures";
import { SectionCard } from "./section-card";

function cardData(extra: Partial<SectionCardData> = {}): SectionCardData {
	return {
		section: sectionFixture({ shareValue: 50 }),
		summary: summarySectionFixture({
			total: 1072820,
			myShare: 536410,
			rowCount: 2,
			paidCount: 1
		}),
		rows: [
			rowFixture({ myShare: 325000, paid: true }),
			rowFixture({
				id: "t-internet",
				description: "Internet",
				amount: 24990,
				myShare: 12495
			})
		],
		contactNames: new Map([["c-prici", "Prici"]]),
		...extra
	};
}

describe("SectionCard", () => {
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

	async function renderCard(
		card = cardData(),
		options: {
			canMoveUp?: boolean;
			canMoveDown?: boolean;
			collapsed?: boolean;
			isSaving?: PaidToggle["isSaving"];
		} = {}
	) {
		const { isSaving, ...inputs } = options;
		const paid: PaidToggle = {
			toggle: vi.fn(),
			markSectionPaid: vi.fn(),
			isPaid: row => row.paid,
			isSaving: isSaving ?? (row => row.id === "t-internet")
		};
		const outputs = {
			rowOpened: vi.fn(),
			rowAdded: vi.fn(),
			action: vi.fn(),
			collapseToggled: vi.fn(),
			moveRequested: vi.fn()
		};
		await render(SectionCard, {
			providers: [provideAppLocale()],
			inputs: { card, paid, ...inputs },
			on: outputs
		});
		return {
			paid,
			outputs,
			article: within(screen.getByRole("article", { name: "Hogar" }))
		};
	}

	it("shows how many are paid, my share against the total and the share", async () => {
		const { article } = await renderCard();

		expect(article.getByText("1 de 2 pagados")).toBeInTheDocument();
		expect(article.getByText("$536.410")).toBeInTheDocument();
		expect(article.getByText("de $1.072.820")).toBeInTheDocument();
		expect(article.getByText("Mi parte 50%")).toBeInTheDocument();
	});

	it("shows only the total when my share is all of it", async () => {
		const { article } = await renderCard(
			cardData({
				section: sectionFixture(),
				summary: summarySectionFixture({ total: 5000, myShare: 5000 }),
				rows: []
			})
		);

		expect(article.getByText("$5.000")).toBeInTheDocument();
		expect(article.queryByText(/^de \$/)).not.toBeInTheDocument();
		expect(article.queryByText(/Mi parte/)).not.toBeInTheDocument();
	});

	it("dims a section that does not count in the total and says so", async () => {
		await renderCard(
			cardData({
				section: sectionFixture({
					countsInTotal: false,
					shareValue: 30
				})
			})
		);

		const article = within(screen.getByRole("article", { name: "Hogar" }));
		expect(article.getByText("No suma al total")).toBeInTheDocument();
		expect(article.getByText("Mi parte 30%")).toBeInTheDocument();
		expect(article.getByText("$536.410")).toHaveClass("text-fg-muted");
	});

	it("tells which part of the income the section takes", async () => {
		const { article } = await renderCard(
			cardData({
				summary: summarySectionFixture({
					total: 5000,
					myShare: 5000,
					percentOfIncome: 25.2
				})
			})
		);

		expect(article.getByText(/^25,2%/)).toHaveTextContent(
			"· 25,2% de las entradas"
		);
	});

	it("leaves the percentage out when the month has no income", async () => {
		const { article } = await renderCard(
			cardData({
				summary: summarySectionFixture({ percentOfIncome: null })
			})
		);

		expect(article.queryByText(/de las entradas/)).not.toBeInTheDocument();
	});

	it("shows neither the percentage nor the share nor the rest in an income section", async () => {
		const { article } = await renderCard(
			cardData({
				section: sectionFixture({
					type: "income",
					shareValue: 50,
					defaultContactId: "c-prici",
					countsInTotal: false
				}),
				summary: summarySectionFixture({
					type: "income",
					percentOfIncome: 25.2
				}),
				rows: []
			})
		);

		expect(article.queryByText(/de las entradas/)).not.toBeInTheDocument();
		expect(article.queryByText(/Mi parte/)).not.toBeInTheDocument();
		expect(article.queryByText(/^Resto/)).not.toBeInTheDocument();
		expect(article.getByText("No suma al total")).toBeInTheDocument();
	});

	it("says who owes an income section and shows what they pay of each entry", async () => {
		const { article } = await renderCard(
			cardData({
				section: sectionFixture({
					type: "income",
					defaultContactId: "c-prici"
				}),
				summary: summarySectionFixture({ type: "income" }),
				rows: [
					rowFixture({
						description: "Pizza",
						amount: 14000,
						myShare: 7000
					})
				]
			})
		);

		expect(article.getByText("Te debe Prici")).toBeInTheDocument();
		expect(
			article.getByRole("button", { name: "Ver Pizza, $7.000" })
		).toBeInTheDocument();
	});

	it("does not say that the contact of an expense section owes it", async () => {
		const { article } = await renderCard(
			cardData({
				section: sectionFixture({ defaultContactId: "c-prici" })
			})
		);

		expect(article.queryByText(/^Te debe/)).not.toBeInTheDocument();
	});

	it("shows only my share as the subtotal of an income section", async () => {
		const { article } = await renderCard(
			cardData({
				section: sectionFixture({ type: "income" }),
				summary: summarySectionFixture({
					type: "income",
					total: 721995,
					myShare: 686245
				}),
				rows: []
			})
		);

		expect(article.getByText("$686.245")).toBeInTheDocument();
		expect(article.queryByText(/^de \$/)).not.toBeInTheDocument();
	});

	it("offers no way to move the only section of its page", async () => {
		const user = userEvent.setup();
		const { article } = await renderCard();

		expect(
			article.queryByRole("button", { name: "Mover Hogar" })
		).not.toBeInTheDocument();
		await user.click(
			article.getByRole("button", { name: "Acciones de Hogar" })
		);
		await screen.findByRole("menuitem", { name: "Editar sección" });
		expect(
			screen.queryByRole("menuitem", { name: "Subir" })
		).not.toBeInTheDocument();
	});

	it("moves from the menu and disables the move past the edge", async () => {
		const user = userEvent.setup();
		const { article, outputs } = await renderCard(cardData(), {
			canMoveDown: true
		});

		await user.click(
			article.getByRole("button", { name: "Acciones de Hogar" })
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Subir" })
		);
		expect(outputs.moveRequested).not.toHaveBeenCalled();
		await user.click(screen.getByRole("menuitem", { name: "Bajar" }));

		expect(outputs.moveRequested).toHaveBeenCalledExactlyOnceWith({
			move: "moveDown",
			control: "menu"
		});
		expect(outputs.action).not.toHaveBeenCalled();
	});

	it("moves with the arrows of its handle, never past the edge", async () => {
		const user = userEvent.setup();
		const { article, outputs } = await renderCard(cardData(), {
			canMoveUp: true
		});
		const handle = article.getByRole("button", { name: "Mover Hogar" });
		expect(handle).toHaveAccessibleDescription(
			"Arrastra o usa las flechas arriba y abajo"
		);

		handle.focus();
		await user.keyboard("{ArrowDown}{ArrowUp}");

		expect(outputs.moveRequested).toHaveBeenCalledExactlyOnceWith({
			move: "moveUp",
			control: "handle"
		});
	});

	it("does not offer to pay the entries of an income section", async () => {
		const { article } = await renderCard(
			cardData({
				section: sectionFixture({ type: "income", name: "Hogar" }),
				summary: summarySectionFixture({
					type: "income",
					rowCount: 2,
					paidCount: 1
				})
			})
		);

		expect(article.queryByRole("checkbox")).not.toBeInTheDocument();
		expect(article.queryByText(/pagados/)).not.toBeInTheDocument();
		expect(
			article.getByRole("button", { name: /^Ver Internet/ })
		).toBeInTheDocument();
	});

	it("shows an auto-paid section without checkboxes or dimmed entries", async () => {
		const { article } = await renderCard(
			cardData({ section: sectionFixture({ autoPaid: true }) })
		);

		expect(article.getByText("Pago automático")).toBeInTheDocument();
		expect(article.queryByText(/pagados?$/)).not.toBeInTheDocument();
		expect(article.queryByRole("checkbox")).not.toBeInTheDocument();
		expect(article.getByText("Arriendo")).toHaveClass("text-fg");
	});

	it("shows a mail icon that says who gets the emails of its changes", async () => {
		const user = userEvent.setup();
		const label = "Avisa los cambios por correo a Prici";
		const { article } = await renderCard(
			cardData({
				section: sectionFixture({
					defaultContactId: "c-prici",
					notifyContact: true
				})
			})
		);

		await user.hover(article.getByRole("img", { name: label }));

		expect(await screen.findByRole("tooltip")).toHaveTextContent(label);
	});

	it("has no mail icon when the section does not email its contact", async () => {
		const { article } = await renderCard(
			cardData({
				section: sectionFixture({ defaultContactId: "c-prici" })
			})
		);

		expect(
			article.queryByRole("img", { name: /por correo/ })
		).not.toBeInTheDocument();
	});

	it("says who gets the rest and passes the names on to its rows", async () => {
		const { article } = await renderCard(
			cardData({
				section: sectionFixture({
					shareValue: 50,
					defaultContactId: "c-prici"
				}),
				rows: [rowFixture({ contactId: "c-prici" })]
			})
		);

		expect(article.getByText("Resto a Prici")).toBeInTheDocument();
		expect(article.getByText("Prici")).toBeInTheDocument();
	});

	it("still says that the rest is assigned while the name is missing", async () => {
		const { article } = await renderCard(
			cardData({
				section: sectionFixture({ defaultContactId: "c-prici" }),
				contactNames: new Map()
			})
		);

		expect(article.getByText("Resto asignado")).toBeInTheDocument();
	});

	describe("marking all as paid", () => {
		const MARK_ALL = "Marcar todos como pagados";
		const idle = { isSaving: () => false };

		async function openMenu() {
			const user = userEvent.setup();
			await user.click(
				screen.getByRole("button", { name: "Acciones de Hogar" })
			);
			await screen.findByRole("menuitem", { name: "Editar sección" });
			return user;
		}

		it("marks the entries of its section, also while it is collapsed", async () => {
			const card = cardData();
			const { paid } = await renderCard(card, {
				...idle,
				collapsed: true
			});

			const user = await openMenu();
			await user.click(screen.getByRole("menuitem", { name: MARK_ALL }));

			expect(paid.markSectionPaid).toHaveBeenCalledExactlyOnceWith(
				"s-home",
				card.rows
			);
		});

		it("is disabled while one of its entries is being saved", async () => {
			const { paid } = await renderCard();

			const user = await openMenu();
			await user.click(screen.getByRole("menuitem", { name: MARK_ALL }));

			expect(paid.markSectionPaid).not.toHaveBeenCalled();
		});

		it.each<[string, Partial<SectionCardData>]>([
			[
				"an income section",
				{ section: sectionFixture({ type: "income" }) }
			],
			[
				"an auto-paid section",
				{ section: sectionFixture({ autoPaid: true }) }
			],
			["an empty section", { rows: [] }],
			[
				"a section with everything paid",
				{ rows: [rowFixture({ paid: true })] }
			]
		])("is not offered in %s", async (_, extra) => {
			await renderCard(cardData(extra), idle);

			await openMenu();

			expect(
				screen.queryByRole("menuitem", { name: MARK_ALL })
			).not.toBeInTheDocument();
		});
	});

	describe("collapsing", () => {
		it("controls its entries with a button that says the action and the section", async () => {
			const user = userEvent.setup();
			const { article, outputs } = await renderCard();
			const button = article.getByRole("button", {
				name: "Contraer Hogar"
			});

			expect(button).toHaveAttribute("aria-expanded", "true");
			expect(
				document.getElementById(button.getAttribute("aria-controls")!)
			).toContainElement(
				article.getByRole("button", { name: /^Ver Internet/ })
			);
			await user.click(button);

			expect(outputs.collapseToggled).toHaveBeenCalledOnce();
		});

		it("keeps its whole header and hides the entries", async () => {
			const { article } = await renderCard(cardData(), {
				collapsed: true,
				canMoveUp: true
			});

			expect(
				article.getByRole("button", { name: "Expandir Hogar" })
			).toHaveAttribute("aria-expanded", "false");
			expect(article.getByText("1 de 2 pagados")).toBeVisible();
			expect(article.getByText("$536.410")).toBeVisible();
			expect(article.getByText(/^0%/)).toBeVisible();
			expect(
				article.getByRole("button", { name: "Mover Hogar" })
			).toBeVisible();
			expect(
				article.getByRole("button", { name: "Acciones de Hogar" })
			).toBeVisible();
			expect(article.queryByRole("checkbox")).not.toBeInTheDocument();
			expect(
				article.queryByRole("button", { name: /^Ver / })
			).not.toBeInTheDocument();
			expect(
				article.queryByRole("button", { name: /^Agregar asiento/ })
			).not.toBeInTheDocument();
		});
	});

	it("toggles a row through the paid toggle and keeps a saving row busy", async () => {
		const user = userEvent.setup();
		const { article, paid } = await renderCard();

		await user.click(
			article.getByRole("checkbox", { name: "Pagado: Arriendo" })
		);

		expect(paid.toggle).toHaveBeenCalledWith(
			expect.objectContaining({ id: "t-rent" }),
			false
		);
		expect(
			article.getByRole("checkbox", { name: "Pagado: Internet" })
		).toHaveAttribute("aria-busy", "true");
	});

	it("opens a row, adds one and forwards the menu actions", async () => {
		const user = userEvent.setup();
		const { article, outputs } = await renderCard();

		await user.click(
			article.getByRole("button", {
				name: /^Ver Internet, \$24\.990(,|$)/
			})
		);
		await user.click(
			article.getByRole("button", { name: "Agregar asiento en Hogar" })
		);
		await user.click(
			article.getByRole("button", { name: "Acciones de Hogar" })
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Editar sección" })
		);

		expect(outputs.rowOpened).toHaveBeenCalledWith(
			expect.objectContaining({ id: "t-internet" })
		);
		expect(outputs.rowAdded).toHaveBeenCalledOnce();
		expect(outputs.action).toHaveBeenCalledExactlyOnceWith("edit");
	});
});
