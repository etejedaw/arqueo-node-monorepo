import "@testing-library/jest-dom/vitest";

import { render, screen, within } from "@testing-library/angular";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { type ContactSummaryLine } from "../../../../core/models";
import { summaryFixture } from "../../testing/contact-summary-fixtures";
import { SummaryLine } from "./summary-line";

describe("SummaryLine", () => {
	async function renderLine(line: ContactSummaryLine) {
		await render(SummaryLine, {
			providers: [provideAppLocale()],
			inputs: { line }
		});
	}

	const [installment, debt] = summaryFixture().owed.lines;

	it("shows the number of the installment and its section", async () => {
		await renderLine(installment);

		expect(screen.getByText("cuota 3 de 8")).toBeInTheDocument();
		expect(screen.getByText("Otros")).toBeInTheDocument();
		expect(screen.getByText("$210.000")).toBeInTheDocument();
		expect(screen.queryByRole("list")).not.toBeInTheDocument();
		expect(screen.queryByRole("time")).not.toBeInTheDocument();
	});

	it("shows the date of the entry only when it has one", async () => {
		await renderLine({ ...installment, date: "2026-12-05" });

		expect(screen.getByText(/^0?5.dic/)).toHaveAttribute(
			"datetime",
			"2026-12-05"
		);
	});

	it("details the items of a debt", async () => {
		await renderLine(debt);

		const detail = within(
			screen.getByRole("list", { name: "Detalle de Deuda Prici" })
		);
		expect(detail.getByText("Farmacia")).toBeInTheDocument();
		expect(detail.getByText("$35.000")).toBeInTheDocument();
		expect(detail.getByText(/^0?3.dic/)).toBeInTheDocument();
	});
});
