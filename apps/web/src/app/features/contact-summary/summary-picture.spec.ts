import { provideAppLocale } from "../../core/locale/app-locale";
import { summaryPicture } from "./summary-picture";
import {
	lineFixture,
	summaryFixture
} from "./testing/contact-summary-fixtures";

const DECEMBER = { year: 2026, month: 12 };
const EMPTY = { lines: [], subtotal: 0 };

describe("summaryPicture", () => {
	beforeAll(() => {
		provideAppLocale();
	});

	it("carries the whole summary, written for the contact", () => {
		const picture = summaryPicture(summaryFixture(), DECEMBER);

		expect(picture).toMatchObject({
			month: "Diciembre 2026",
			name: "Prici",
			totalLabel: "Total que te toca pagar",
			total: "$810.000"
		});
		expect(
			picture.columns.map(groups =>
				groups.map(({ heading, subtotal }) => [heading, subtotal])
			)
		).toEqual([
			[["Gastos que compartimos", "$475.000"]],
			[
				["Lo que me pagas a mí", "$245.000"],
				["Ajustes", "+$90.000"]
			]
		]);
		expect(picture.columns[1][0].lines).toEqual([
			{
				description: "Ripley Prici",
				detail: "cuota 3 de 8",
				amount: "$210.000",
				items: []
			},
			{
				description: "Deuda Prici",
				detail: "",
				amount: "$35.000",
				items: [
					{
						date: expect.stringMatching(/^0?3.*dic/),
						description: "Farmacia",
						amount: "$35.000"
					}
				]
			}
		]);
	});

	it("omits the adjustments entirely when there are none", () => {
		const picture = summaryPicture(
			summaryFixture({ adjustments: EMPTY }),
			DECEMBER
		);

		expect(JSON.stringify(picture)).not.toMatch(/ajuste/i);
	});

	it("leaves out the names of the sections, which are only for the owner", () => {
		expect(
			JSON.stringify(summaryPicture(summaryFixture(), DECEMBER))
		).not.toMatch(/Hogar|Otros/);
	});

	it("leaves a single column when the other one is empty", () => {
		const { columns } = summaryPicture(
			summaryFixture({ shared: EMPTY }),
			DECEMBER
		);

		expect(columns).toHaveLength(1);
	});

	it("omits every empty group", () => {
		const picture = summaryPicture(
			summaryFixture({
				shared: EMPTY,
				owed: EMPTY,
				adjustments: EMPTY,
				total: 0
			}),
			DECEMBER
		);

		expect(picture.columns).toEqual([]);
		expect(picture.totalLabel).toBe("Total");
	});

	it.each([
		[-160000, "tu parte de un ingreso que recibí, se descuenta"],
		[20000, "tu parte de un ingreso que recibí"]
	])("explains a shared income of %i", (amount, detail) => {
		const picture = summaryPicture(
			summaryFixture({
				shared: {
					lines: [lineFixture({ sectionType: "income", amount })],
					subtotal: amount
				}
			}),
			DECEMBER
		);

		expect(picture.columns[0][0].lines[0].detail).toBe(detail);
	});

	it("says that a negative total is in favor of the contact", () => {
		expect(
			summaryPicture(summaryFixture({ total: -50000 }), DECEMBER)
		).toMatchObject({ totalLabel: "Total a tu favor", total: "−$50.000" });
	});
});
