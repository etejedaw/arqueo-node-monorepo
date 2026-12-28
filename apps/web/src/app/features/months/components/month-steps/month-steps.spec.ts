import "@testing-library/jest-dom/vitest";

import { provideRouter } from "@angular/router";
import { render, screen } from "@testing-library/angular";

import { type Period } from "../../../../core/models";
import { MonthSteps } from "./month-steps";

const periods: Period[] = [
	{ id: "p-jan", year: 2027, month: 1, closedAt: null },
	{ id: "p-nov", year: 2026, month: 11, closedAt: null },
	{ id: "p-dec", year: 2026, month: 12, closedAt: null }
];

describe("MonthSteps", () => {
	async function renderSteps(shownPeriods: Period[] = periods) {
		await render(MonthSteps, {
			providers: [provideRouter([])],
			inputs: {
				periods: shownPeriods,
				current: { year: 2026, month: 12 }
			}
		});
	}

	it("steps to the months before and after the one shown", async () => {
		await renderSteps();

		expect(
			screen.getByRole("link", { name: "Mes anterior: Noviembre 2026" })
		).toHaveAttribute("href", "/months/2026/11");
		expect(
			screen.getByRole("link", { name: "Mes siguiente: Enero 2027" })
		).toHaveAttribute("href", "/months/2027/1");
	});

	it("drops the step when there is no month on that side", async () => {
		await renderSteps([
			{ id: "p-dec", year: 2026, month: 12, closedAt: null }
		]);

		expect(
			screen.queryByRole("link", { name: /^Mes anterior/ })
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("link", { name: /^Mes siguiente/ })
		).not.toBeInTheDocument();
	});
});
