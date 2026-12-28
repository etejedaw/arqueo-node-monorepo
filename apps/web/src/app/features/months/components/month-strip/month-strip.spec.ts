import "@testing-library/jest-dom/vitest";

import { provideRouter } from "@angular/router";
import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type Period } from "../../../../core/models";
import { MonthStrip } from "./month-strip";

const periods: Period[] = [
	{ id: "p-jan", year: 2027, month: 1, closedAt: null },
	{ id: "p-nov", year: 2026, month: 11, closedAt: null },
	{ id: "p-dec", year: 2026, month: 12, closedAt: null }
];

describe("MonthStrip", () => {
	async function renderStrip(
		inputs: { periods?: Period[]; creating?: boolean } = {}
	) {
		const create = vi.fn();
		const otherRequested = vi.fn();
		await render(MonthStrip, {
			providers: [provideRouter([])],
			inputs: {
				periods: inputs.periods ?? periods,
				current: { year: 2026, month: 12 },
				today: { year: 2026, month: 12 },
				creating: inputs.creating ?? false
			},
			on: { create, otherRequested }
		});
		return {
			create,
			otherRequested,
			strip: within(screen.getByRole("navigation", { name: "Meses" }))
		};
	}

	it("links every month in order and marks the one shown", async () => {
		const { strip } = await renderStrip();

		const links = within(strip.getByRole("list")).getAllByRole("link");
		expect(links.map(link => link.getAttribute("href"))).toEqual([
			"/months/2026/11",
			"/months/2026/12",
			"/months/2027/1"
		]);
		expect(
			strip.getByRole("link", { name: "Diciembre 2026" })
		).toHaveAttribute("aria-current", "page");
		expect(
			strip.getByRole("link", { name: "Noviembre 2026" })
		).not.toHaveAttribute("aria-current");
	});

	it("shows the months after today as a projection", async () => {
		const { strip } = await renderStrip();

		expect(
			strip.getByRole("link", { name: "Enero 2027, proyección" })
		).toHaveClass("italic");
	});

	it("marks the closed months with a lock and says it", async () => {
		const { strip } = await renderStrip({
			periods: periods.map(period => ({
				...period,
				closedAt:
					period.month === 11 ? "2026-12-01T12:00:00.000Z" : null
			}))
		});

		expect(
			strip.getByRole("link", { name: "Noviembre 2026, cerrado" })
		).toHaveTextContent("lock");
		expect(
			strip.getByRole("link", { name: "Diciembre 2026" })
		).not.toHaveTextContent("lock");
	});

	it("creates the month after the last one", async () => {
		const user = userEvent.setup();
		const { strip, create } = await renderStrip();

		await user.click(
			strip.getByRole("button", { name: "Crear febrero 2027" })
		);

		expect(create).toHaveBeenCalledExactlyOnceWith({
			year: 2027,
			month: 2
		});
	});

	it("ignores more clicks while a month is being created", async () => {
		const user = userEvent.setup();
		const { strip, create } = await renderStrip({ creating: true });

		const button = strip.getByRole("button", {
			name: "Crear febrero 2027"
		});
		expect(button).toHaveAttribute("aria-busy", "true");
		await user.click(button);

		expect(create).not.toHaveBeenCalled();
	});

	it("asks for another month", async () => {
		const user = userEvent.setup();
		const { strip, otherRequested } = await renderStrip();
		await user.click(strip.getByRole("button", { name: "Otro mes" }));
		expect(otherRequested).toHaveBeenCalledOnce();
	});

	it("does not ask for another month while one is being created", async () => {
		const user = userEvent.setup();
		const { strip, otherRequested } = await renderStrip({ creating: true });

		await user.click(strip.getByRole("button", { name: "Otro mes" }));

		expect(otherRequested).not.toHaveBeenCalled();
	});

	it("stops offering the next month after the last one allowed", async () => {
		const { strip } = await renderStrip({
			periods: [{ id: "p-last", year: 2100, month: 12, closedAt: null }]
		});

		expect(
			strip.queryByRole("button", { name: /^Crear/ })
		).not.toBeInTheDocument();
		expect(
			strip.getByRole("button", { name: "Otro mes" })
		).toBeInTheDocument();
	});

	it("offers the current month when there are none yet", async () => {
		const { strip } = await renderStrip({ periods: [] });

		expect(
			strip.getByRole("button", { name: "Crear diciembre 2026" })
		).toBeInTheDocument();
	});
});
