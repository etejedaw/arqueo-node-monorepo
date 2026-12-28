import "@testing-library/jest-dom/vitest";

import { ChangeDetectionStrategy, Component } from "@angular/core";
import { render, screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { NgpTooltipTrigger } from "ng-primitives/tooltip";

import { UiTooltip } from "./ui-tooltip";

@Component({
	imports: [NgpTooltipTrigger, UiTooltip],
	template: `
		<button type="button" [ngpTooltipTrigger]="hint">Enviar</button>
		<ng-template #hint
			><ui-tooltip>No tiene correo</ui-tooltip></ng-template
		>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
class Host {}

describe("UiTooltip", () => {
	it("describes its trigger while the pointer is over it", async () => {
		const user = userEvent.setup();
		await render(Host);
		const button = screen.getByRole("button", { name: "Enviar" });
		expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

		await user.hover(button);
		expect(await screen.findByRole("tooltip")).toHaveTextContent(
			"No tiene correo"
		);
		await waitFor(() =>
			expect(button).toHaveAccessibleDescription("No tiene correo")
		);

		await user.unhover(button);
		await waitFor(() =>
			expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
		);
	});

	it("also shows when the trigger is reached with the keyboard", async () => {
		const user = userEvent.setup();
		await render(Host);

		await user.tab();

		expect(await screen.findByRole("tooltip")).toBeInTheDocument();
	});
});
