import "@testing-library/jest-dom/vitest";

import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { form, required } from "@angular/forms/signals";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type ShareType } from "../../../../core/models";
import { IncomeShareValue } from "./income-share-value";

@Component({
	selector: "app-income-share-value-host",
	imports: [IncomeShareValue],
	template: `<app-income-share-value
		label="Tu parte"
		[(unit)]="unit"
		[valueField]="shareForm.value"
	/>`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
class IncomeShareValueHost {
	readonly unit = signal<ShareType>("percent");
	readonly shareForm = form(signal({ value: "" }), path => {
		required(path.value, { message: "Escribe tu parte." });
	});
}

describe("IncomeShareValue", () => {
	it("keeps the value when the unit changes", async () => {
		const user = userEvent.setup();
		const { fixture } = await render(IncomeShareValueHost);

		await user.type(screen.getByLabelText("Tu parte"), "5000");
		await user.click(screen.getByRole("radio", { name: "Monto en pesos" }));

		expect(fixture.componentInstance.unit()).toBe("fixed");
		expect(screen.getByLabelText("Tu parte")).toHaveValue("5000");
	});

	it("shows the error of the field once it was touched", async () => {
		const user = userEvent.setup();
		await render(IncomeShareValueHost);

		expect(screen.queryByText("Escribe tu parte.")).not.toBeInTheDocument();
		await user.click(screen.getByLabelText("Tu parte"));
		await user.tab();

		expect(screen.getByLabelText("Tu parte")).toHaveAccessibleDescription(
			"Escribe tu parte."
		);
	});
});
