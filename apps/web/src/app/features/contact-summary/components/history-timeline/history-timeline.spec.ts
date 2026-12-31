import "@testing-library/jest-dom/vitest";

import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../../../core/locale/app-locale";
import { paidHistoryFixture } from "../../testing/contact-summary-fixtures";
import { HistoryTimeline } from "./history-timeline";

describe("HistoryTimeline", () => {
	const opened = vi.fn();
	const undone = vi.fn();

	beforeEach(async () => {
		vi.clearAllMocks();
		await render(HistoryTimeline, {
			providers: [provideAppLocale()],
			inputs: { history: paidHistoryFixture() },
			on: { opened, undone }
		});
	});

	function entries() {
		return screen.getAllByRole("listitem");
	}

	it("tells what happened from the newest to the oldest", () => {
		const [saved, payment, email, oldEmail] = entries();

		expect(saved).toHaveTextContent("Versión 2 guardada");
		expect(payment).toHaveTextContent("Pago de $800.000");
		expect(payment).toHaveTextContent("versión 1");
		expect(email).toHaveTextContent("Pagada");
		expect(email).toHaveTextContent(
			"a prici@example.com, con copia a ana@example.com"
		);
		expect(oldEmail).toHaveTextContent("a old@example.com");
		expect(oldEmail).not.toHaveTextContent(/versión|Pagada/i);
		expect(within(oldEmail).queryByRole("button")).not.toBeInTheDocument();
	});

	it("asks to open a version and to undo the last payment", async () => {
		const user = userEvent.setup();
		const [saved, payment] = entries();

		await user.click(
			within(saved).getByRole("button", { name: "Ver versión 2" })
		);
		await user.click(
			within(payment).getByRole("button", { name: "Deshacer pago" })
		);

		expect(opened).toHaveBeenCalledExactlyOnceWith(2);
		expect(undone).toHaveBeenCalledExactlyOnceWith(
			paidHistoryFixture().payments[0]
		);
		expect(
			screen.getAllByRole("button", { name: "Deshacer pago" })
		).toHaveLength(1);
	});
});
