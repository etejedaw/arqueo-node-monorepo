import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { IncomeOutcome } from "./income-outcome";
import { type IncomeParts } from "./income-outcome.model";

const halfOfSale: IncomeParts = {
	amount: 100000,
	myShare: 50000,
	debtorId: "",
	debtorName: null,
	restOwnerId: "",
	restOwnerName: null
};
const camila = { restOwnerId: "c-camila", restOwnerName: "Camila" };
const owedByCamila = { debtorId: "c-camila", debtorName: "Camila" };
const owedByDiego = { debtorId: "c-diego", debtorName: "Diego" };

describe("IncomeOutcome", () => {
	async function shownLines(parts: IncomeParts | null) {
		await render(IncomeOutcome, {
			providers: [provideAppLocale()],
			inputs: { parts, pendingText: "Escribe el monto." }
		});
		const amounts = screen.queryAllByRole("definition");
		return screen
			.queryAllByRole("term")
			.map((term, index) => [
				term.textContent?.trim(),
				amounts[index].textContent?.trim()
			]);
	}

	it.each([
		["nobody else is involved", {}, [["Queda para ti", "$50.000"]]],
		[
			"one contact owes it and another owns the rest",
			{ ...owedByDiego, ...camila },
			[
				["Diego te debe", "$100.000"],
				["Le debes a Camila", "$50.000"],
				["Queda para ti", "$50.000"]
			]
		],
		[
			"the same contact owes it and owns the rest",
			{ ...owedByCamila, ...camila },
			[
				["Camila te debe", "$50.000"],
				["Queda para ti", "$50.000"]
			]
		],
		[
			"the rest belongs to nobody in the contacts",
			owedByDiego,
			[
				["Diego te debe", "$50.000"],
				["Queda para ti", "$50.000"]
			]
		],
		[
			"the money was already received",
			camila,
			[
				["Le debes a Camila", "$50.000"],
				["Queda para ti", "$50.000"]
			]
		]
	])("says who owes whom when %s", async (_case, people, expected) => {
		expect(await shownLines({ ...halfOfSale, ...people })).toEqual(
			expected
		);
	});

	it("turns the debts around when the amount is negative", async () => {
		const lines = await shownLines({
			...halfOfSale,
			...owedByDiego,
			...camila,
			amount: -100000,
			myShare: -50000
		});

		expect(lines.slice(0, 2)).toEqual([
			["Le debes a Diego", "$100.000"],
			["Camila te debe", "$50.000"]
		]);
	});

	it("says what is missing while there is nothing to show", async () => {
		expect(await shownLines(null)).toEqual([]);
		expect(screen.getByText("Escribe el monto.")).toBeInTheDocument();
	});
});
