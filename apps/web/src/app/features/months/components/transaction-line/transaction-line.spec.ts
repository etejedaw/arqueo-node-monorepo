import "@testing-library/jest-dom/vitest";

import { fireEvent, render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { type Transaction } from "../../../../core/models";
import { rowFixture } from "../../testing/month-fixtures";
import { TransactionLine } from "./transaction-line";

describe("TransactionLine", () => {
	async function renderLine(
		row: Transaction,
		inputs: {
			paid?: boolean;
			saving?: boolean;
			contactNames?: ReadonlyMap<string, string>;
			payable?: boolean;
		} = {}
	) {
		const paidChange = vi.fn();
		const opened = vi.fn();
		await render(TransactionLine, {
			providers: [provideAppLocale()],
			inputs: {
				row,
				paid: inputs.paid ?? row.paid,
				saving: inputs.saving ?? false,
				contactNames: inputs.contactNames ?? new Map(),
				payable: inputs.payable ?? true
			},
			on: { paidChange, opened }
		});
		return { paidChange, opened };
	}

	it("shows the description and the amount, and names its detail button", async () => {
		const user = userEvent.setup();
		const { opened } = await renderLine(rowFixture());

		const button = screen.getByRole("button", {
			name: /^Ver Arriendo, \$650\.000(,|$)/
		});
		expect(screen.getByText("Arriendo")).toBeInTheDocument();
		expect(screen.getByText("$650.000")).toBeInTheDocument();
		await user.click(button);

		expect(opened).toHaveBeenCalledOnce();
	});

	it("opens the detail when its text is clicked", async () => {
		const user = userEvent.setup();
		const { opened } = await renderLine(rowFixture());

		await user.click(screen.getByText("$650.000"));

		expect(opened).toHaveBeenCalledOnce();
	});

	it("does not open the detail when the pointer selects its text", async () => {
		const user = userEvent.setup();
		const { opened } = await renderLine(rowFixture());
		const amount = screen.getByText("$650.000");

		await user.pointer([
			{
				target: amount,
				offset: 0,
				coords: { clientX: 10 },
				keys: "[MouseLeft>]"
			},
			{ target: amount, offset: 8, coords: { clientX: 70 } },
			{ keys: "[/MouseLeft]" }
		]);

		expect(getSelection()?.toString()).toBe("$650.000");
		expect(opened).not.toHaveBeenCalled();
	});

	it("opens the detail when text that was already selected is clicked", async () => {
		const { opened } = await renderLine(rowFixture());
		const amount = screen.getByText("$650.000");
		getSelection()?.selectAllChildren(amount);

		fireEvent.mouseDown(amount, { clientX: 10 });
		fireEvent.click(amount, { clientX: 10 });

		expect(opened).toHaveBeenCalledOnce();
	});

	it("opens the detail with the keyboard even if its text is selected", async () => {
		const user = userEvent.setup();
		const { opened } = await renderLine(rowFixture());
		getSelection()?.selectAllChildren(screen.getByText("$650.000"));

		screen.getByRole("button", { name: /^Ver Arriendo/ }).focus();
		await user.keyboard("{Enter}");

		expect(opened).toHaveBeenCalledOnce();
	});

	it("shows my share only when it differs from the amount", async () => {
		await renderLine(
			rowFixture({
				myShare: 325000,
				series: { id: "x", kind: "recurring", endedAt: null }
			})
		);

		expect(screen.getByText("mía $325.000")).toBeInTheDocument();
		expect(
			screen.getByRole("button", {
				name: "Ver Arriendo, $650.000, mía $325.000, cada mes"
			})
		).toBeInTheDocument();
	});

	it("shows and says the date of the entry", async () => {
		await renderLine(rowFixture({ date: "2026-12-05" }));

		expect(screen.getByText(/^0?5.dic/)).toBeInTheDocument();
		expect(
			screen.getByRole("button", {
				name: /^Ver Arriendo, \$650\.000, 0?5.dic/
			})
		).toBeInTheDocument();
	});

	it("tags installments and items, and marks notes with an icon", async () => {
		await renderLine(
			rowFixture({
				series: { id: "x", kind: "installment", endedAt: null },
				installment: { number: 3, total: 8 },
				items: [
					{
						id: "i1",
						description: "Uno",
						amount: 1,
						shareType: null,
						shareValue: null,
						myShare: 1,
						date: "2026-12-01"
					},
					{
						id: "i2",
						description: "Dos",
						amount: 2,
						shareType: null,
						shareValue: null,
						myShare: 2,
						date: "2026-12-02"
					}
				],
				notes: "Llega con el sueldo"
			})
		);

		expect(screen.getByText("Cuota 3 de 8")).toBeInTheDocument();
		expect(screen.getByText("2 ítems")).toBeInTheDocument();
		expect(screen.getByTitle("Nota")).toBeInTheDocument();
		expect(screen.queryByTitle("Cada mes")).not.toBeInTheDocument();
	});

	it("marks an open recurring series and a note with icons and says both", async () => {
		await renderLine(
			rowFixture({
				series: { id: "x", kind: "recurring", endedAt: null },
				notes: "Llega con el sueldo"
			})
		);

		expect(screen.getByTitle("Cada mes")).toBeInTheDocument();
		expect(
			screen.getByRole("button", {
				name: "Ver Arriendo, $650.000, cada mes, nota"
			})
		).toBeInTheDocument();
	});

	it("does not mark a recurring series that already ended", async () => {
		await renderLine(
			rowFixture({
				series: {
					id: "x",
					kind: "recurring",
					endedAt: "2026-12-01T00:00:00.000Z"
				}
			})
		);

		expect(screen.queryByTitle("Cada mes")).not.toBeInTheDocument();
	});

	it("labels its contact, who gets its rest and who pays back the installment", async () => {
		await renderLine(
			rowFixture({
				description: "Ripley",
				contactId: "c-prici",
				splitContactId: "c-juan",
				debtor: {
					contactId: "c-prici",
					amount: 210000,
					sectionId: "s-others"
				}
			}),
			{
				contactNames: new Map([
					["c-prici", "Prici"],
					["c-juan", "Juan"]
				])
			}
		);

		expect(screen.getByText("Prici")).toBeInTheDocument();
		expect(screen.getByText("Resto a Juan")).toBeInTheDocument();
		expect(
			screen.getByRole("button", {
				name: "Ver Ripley, $650.000, contacto Prici, resto a Juan, Prici devuelve $210.000"
			})
		).toBeInTheDocument();
	});

	it("marks the assignments without a name when the names did not load", async () => {
		await renderLine(
			rowFixture({
				contactId: "c-prici",
				splitContactId: "c-juan",
				debtor: { contactId: "c-prici", amount: 1000, sectionId: null }
			})
		);

		expect(screen.getByText("Con contacto")).toBeInTheDocument();
		expect(screen.getByText("Resto asignado")).toBeInTheDocument();
		expect(screen.getByText("Te devuelven $1.000")).toBeInTheDocument();
	});

	it("emits the new paid state from its checkbox", async () => {
		const user = userEvent.setup();
		const { paidChange } = await renderLine(rowFixture());

		await user.click(
			screen.getByRole("checkbox", { name: "Pagado: Arriendo" })
		);

		expect(paidChange).toHaveBeenCalledExactlyOnceWith(true);
	});

	it("leaves the checkbox out when the entry is not paid", async () => {
		await renderLine(rowFixture({ description: "Sueldo" }), {
			payable: false
		});

		expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: /^Ver Sueldo/ })
		).toBeInTheDocument();
	});

	it("dims a paid entry and blocks the checkbox while it saves", async () => {
		const user = userEvent.setup();
		const { paidChange } = await renderLine(rowFixture({ paid: true }), {
			saving: true
		});

		expect(screen.getByText("Arriendo")).toHaveClass("text-fg-muted");
		const checkbox = screen.getByRole("checkbox", {
			name: "Pagado: Arriendo"
		});
		expect(checkbox).toHaveAttribute("aria-checked", "true");
		expect(checkbox).toHaveAttribute("aria-busy", "true");
		await user.click(checkbox);
		expect(paidChange).not.toHaveBeenCalled();
	});

	it("says how much of an income is for the contact of its rest", async () => {
		await renderLine(
			rowFixture({
				description: "Freelance",
				amount: 400000,
				myShare: 240000,
				splitContactId: "c-ana"
			}),
			{ payable: false, contactNames: new Map([["c-ana", "Ana"]]) }
		);

		expect(screen.getByText("$160.000 para Ana")).toBeInTheDocument();
		expect(
			screen.getByRole("button", {
				name: "Ver Freelance, $400.000, mía $240.000, $160.000 para Ana"
			})
		).toBeInTheDocument();
	});

	it("does not need the name to say that part of an income is for someone else", async () => {
		await renderLine(
			rowFixture({
				amount: 400000,
				myShare: 240000,
				splitContactId: "c-ana"
			}),
			{ payable: false }
		);

		expect(
			screen.getByText("$160.000 para otra persona")
		).toBeInTheDocument();
	});

	it("leaves the contact of the rest out of an income without rest", async () => {
		await renderLine(rowFixture({ splitContactId: "c-ana" }), {
			payable: false
		});

		expect(screen.queryByText(/para otra persona/)).not.toBeInTheDocument();
	});

	it.each([
		["nobody in particular", null],
		["the contact who owes it", "c-prici"]
	])(
		"shows only what the contact owes when the rest of an income is for %s",
		async (_owner, splitContactId) => {
			await renderLine(
				rowFixture({
					description: "Deuda",
					amount: 721995,
					myShare: 686245,
					contactId: "c-prici",
					splitContactId
				}),
				{
					payable: false,
					contactNames: new Map([["c-prici", "Pricila"]])
				}
			);

			expect(
				screen.getByRole("button", {
					name: /^Ver Deuda, \$686\.245, contacto Pricila/
				})
			).toBeInTheDocument();
			expect(screen.getByText("$686.245")).toBeInTheDocument();
			expect(screen.queryByText(/\$721\.995/)).not.toBeInTheDocument();
			expect(screen.queryByText(/^mía/)).not.toBeInTheDocument();
		}
	);

	it("shows the whole income when the contact owes it and the rest is for another", async () => {
		await renderLine(
			rowFixture({
				amount: 400000,
				myShare: 240000,
				contactId: "c-prici",
				splitContactId: "c-ana"
			}),
			{ payable: false, contactNames: new Map([["c-ana", "Ana"]]) }
		);

		expect(screen.getByText("$400.000")).toBeInTheDocument();
		expect(screen.getByText("$160.000 para Ana")).toBeInTheDocument();
		expect(screen.queryByText(/^mía/)).not.toBeInTheDocument();
	});

	it("keeps the whole amount of an expense that a contact owes", async () => {
		await renderLine(rowFixture({ myShare: 325000, contactId: "c-prici" }));

		expect(screen.getByText("$650.000")).toBeInTheDocument();
		expect(screen.getByText("mía $325.000")).toBeInTheDocument();
	});
});
