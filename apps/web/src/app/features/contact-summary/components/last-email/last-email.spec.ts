import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";

import { type LastSummaryEmail } from "../../../../core/models";
import { lastEmailFixture } from "../../testing/contact-summary-fixtures";
import { LastEmail } from "./last-email";

describe("LastEmail", () => {
	beforeEach(() => {
		vi.useFakeTimers({
			now: new Date("2026-12-30T15:00:00Z"),
			toFake: ["Date"]
		});
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	async function show(extra: Partial<LastSummaryEmail> = {}) {
		await render(LastEmail, { inputs: { sent: lastEmailFixture(extra) } });
	}

	it("tells the day and the address, without the current year", async () => {
		await show();

		expect(
			screen.getByText("Enviado el 28 dic a prici@example.com")
		).toBeInTheDocument();
		expect(screen.queryByText(/cambió/)).not.toBeInTheDocument();
	});

	it("names every copy", async () => {
		await show({ cc: ["ana@example.com", "beto@example.com"] });

		expect(
			screen.getByText(
				"Enviado el 28 dic a prici@example.com, con copia a ana@example.com, beto@example.com"
			)
		).toBeInTheDocument();
	});

	it("keeps the year out until it ends in Santiago, not in UTC", async () => {
		vi.setSystemTime(new Date("2027-01-01T02:59:59Z"));
		await show();
		expect(screen.getByText(/^Enviado el 28 dic a /)).toBeInTheDocument();
	});

	it("adds the year once the next one starts in Santiago", async () => {
		vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));
		await show({ sentAt: "2027-01-01T02:59:59.000Z" });
		expect(
			screen.getByText(/^Enviado el 31 dic 2026 a /)
		).toBeInTheDocument();
	});

	it("warns that the summary changed since", async () => {
		await show({ hasChanged: true });

		expect(
			screen.getByText("El resumen cambió desde entonces")
		).toBeInTheDocument();
	});
});
