import { debtTotal, debtView } from "./debt-view";
import { DECEMBER_DEBT } from "./testing/debt-fixtures";

const VISIBLE = { amountsHidden: false };
const HIDDEN = { amountsHidden: true };

describe("debtView", () => {
	it("groups like the email, speaking as the reader and naming the owner", () => {
		const columns = debtView(DECEMBER_DEBT, VISIBLE);

		expect(
			columns.map(groups =>
				groups.map(({ heading, subtotal }) => [heading, subtotal])
			)
		).toEqual([
			[["Gastos que compartimos", 315_000]],
			[
				["Lo que le pago a Esteban", 210_000],
				["Ajustes", 90_000]
			]
		]);
		expect(columns[1][0].lines[0].details).toEqual(["cuota 3 de 8"]);
		expect(columns[0][0].lines.map(({ details }) => details)).toEqual([
			[],
			["mi parte de un ingreso que recibió Esteban, se descuenta"]
		]);
	});

	it("leaves out the groups without lines", () => {
		const empty = { lines: [], subtotal: 0 };

		expect(
			debtView(
				{ ...DECEMBER_DEBT, shared: empty, adjustments: empty },
				VISIBLE
			).map(groups => groups.map(({ heading }) => heading))
		).toEqual([["Lo que le pago a Esteban"]]);
	});

	it("does not tell the sign of a hidden amount", () => {
		expect(debtView(DECEMBER_DEBT, HIDDEN)[0][0].lines[1].details).toEqual([
			"mi parte de un ingreso que recibió Esteban"
		]);
		expect(debtTotal(-5_000, "Esteban", HIDDEN)).toEqual({
			...debtTotal(5_000, "Esteban", HIDDEN),
			amount: -5_000
		});
	});
});

describe("debtTotal", () => {
	it.each([
		[5_000, "Total que me toca pagar", 5_000, "le debo a Esteban"],
		[-5_000, "Total a mi favor", 5_000, "Esteban me debe"],
		[0, "Total del mes", 0, "a mano"]
	])("reads %d as %s", (total, label, amount, explanation) => {
		const view = debtTotal(total, "Esteban", VISIBLE);

		expect(view).toMatchObject({ label, amount });
		expect(view.explanation).toContain(explanation);
	});
});
