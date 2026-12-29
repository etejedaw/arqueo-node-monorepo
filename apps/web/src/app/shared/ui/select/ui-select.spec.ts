import "@testing-library/jest-dom/vitest";

import { Component, signal } from "@angular/core";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { UiSelect } from "./ui-select";

@Component({
	imports: [UiSelect],
	template: `
		<label for="fruit">Fruit</label>
		<ui-select selectId="fruit" [options]="options()" [(value)]="fruit" />
	`
})
class Host {
	readonly options = signal([
		{ value: "", label: "All" },
		{ value: "pear", label: "Pear" }
	]);
	readonly fruit = signal("pear");
}

describe("UiSelect", () => {
	it("shows the chosen option under its label and tells when it changes", async () => {
		const { fixture } = await render(Host);
		const select = screen.getByRole("combobox", { name: "Fruit" });
		expect(select).toHaveDisplayValue("Pear");

		await userEvent.setup().selectOptions(select, "All");

		expect(fixture.componentInstance.fruit()).toBe("");
	});

	it("follows a value changed from outside", async () => {
		const { fixture } = await render(Host);

		fixture.componentInstance.fruit.set("");
		await fixture.whenStable();

		expect(screen.getByRole("combobox")).toHaveDisplayValue("All");
	});

	it("keeps the value selected when its option arrives later", async () => {
		const { fixture } = await render(Host);
		fixture.componentInstance.fruit.set("plum");
		fixture.componentInstance.options.update(options => [
			...options,
			{ value: "plum", label: "Plum" }
		]);
		await fixture.whenStable();

		expect(screen.getByRole("combobox")).toHaveDisplayValue("Plum");
	});
});
