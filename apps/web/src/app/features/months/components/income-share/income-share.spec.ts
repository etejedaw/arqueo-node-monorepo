import "@testing-library/jest-dom/vitest";

import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { form } from "@angular/forms/signals";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type ShareType } from "../../../../core/models";
import { IncomeShare } from "./income-share";

@Component({
	selector: "app-income-share-host",
	imports: [IncomeShare],
	template: `<app-income-share
		label="Parte de otra persona"
		[(shareType)]="shareType"
		[valueField]="shareForm.value"
	/>`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
class IncomeShareHost {
	readonly shareType = signal<ShareType | null>(null);
	readonly shareForm = form(signal({ value: "" }));
}

describe("IncomeShare", () => {
	it("asks for the value only when it is on and remembers the unit", async () => {
		const user = userEvent.setup();
		const { fixture } = await render(IncomeShareHost);
		const { shareType } = fixture.componentInstance;
		const toggle = screen.getByRole("switch", {
			name: "Parte de otra persona"
		});

		expect(
			screen.queryByLabelText("¿Cuánto es tuyo?")
		).not.toBeInTheDocument();
		await user.click(toggle);
		expect(shareType()).toBe("percent");
		await user.type(screen.getByLabelText("¿Cuánto es tuyo?"), "5000");
		await user.click(screen.getByRole("radio", { name: "Monto en pesos" }));
		expect(shareType()).toBe("fixed");

		await user.click(toggle);
		expect(shareType()).toBeNull();
		await user.click(toggle);
		expect(shareType()).toBe("fixed");
		expect(screen.getByLabelText("¿Cuánto es tuyo?")).toHaveValue("5000");
	});
});
