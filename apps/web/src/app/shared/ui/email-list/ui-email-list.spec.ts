import "@testing-library/jest-dom/vitest";

import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { UiEmailList } from "./ui-email-list";

@Component({
	imports: [UiEmailList],
	template: `
		<form (submit)="submit($event)">
			<label for="copies">Copias</label>
			<ui-email-list inputId="copies" [(value)]="emails" />
		</form>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
class Host {
	readonly emails = signal<string[]>([]);
	readonly submitted = vi.fn();

	protected submit(event: Event) {
		event.preventDefault();
		this.submitted();
	}
}

describe("UiEmailList", () => {
	async function setup() {
		const { fixture } = await render(Host);
		return {
			user: userEvent.setup(),
			host: fixture.componentInstance,
			field: screen.getByLabelText("Copias")
		};
	}

	function shownTags() {
		return screen.queryAllByRole("listitem").map(tag => tag.textContent);
	}

	it("turns each address into a tag when a separator is typed", async () => {
		const { user, host, field } = await setup();

		await user.type(field, "ana@x.cl,beto@x.cl;caro@x.cl ");

		expect(
			screen
				.getAllByRole("button")
				.map(button => button.getAttribute("aria-label"))
		).toEqual(["Quitar ana@x.cl", "Quitar beto@x.cl", "Quitar caro@x.cl"]);
		expect(field).toHaveValue("");
		expect(host.emails()).toEqual(["ana@x.cl", "beto@x.cl", "caro@x.cl"]);
	});

	it("counts the address still being written, without waiting for a separator", async () => {
		const { user, host, field } = await setup();

		await user.type(field, "ana@x.cl, beto@x.cl");

		expect(shownTags()).toHaveLength(1);
		expect(field).toHaveValue("beto@x.cl");
		expect(host.emails()).toEqual(["ana@x.cl", "beto@x.cl"]);
	});

	it("splits a pasted list", async () => {
		const { user, host, field } = await setup();

		await user.click(field);
		await user.paste("ana@x.cl, beto@x.cl\tcaro@x.cl");

		expect(host.emails()).toEqual(["ana@x.cl", "beto@x.cl", "caro@x.cl"]);
	});

	it("adds the address with Enter and submits only with nothing pending", async () => {
		const { user, host, field } = await setup();

		await user.type(field, "ana@x.cl{Enter}");
		expect(shownTags()).toHaveLength(1);
		expect(host.submitted).not.toHaveBeenCalled();

		await user.type(field, "{Enter}");
		expect(host.submitted).toHaveBeenCalledOnce();
	});

	it("ignores a repeated address and lone separators", async () => {
		const { user, host, field } = await setup();

		await user.type(field, " ,ana@x.cl,ana@x.cl,, ");

		expect(host.emails()).toEqual(["ana@x.cl"]);
		expect(field).toHaveValue("");
	});

	it("removes a tag and keeps writing", async () => {
		const { user, host, field } = await setup();
		await user.type(field, "ana@x.cl,beto@x.cl,");

		await user.click(
			screen.getByRole("button", { name: "Quitar ana@x.cl" })
		);

		expect(host.emails()).toEqual(["beto@x.cl"]);
		expect(field).toHaveFocus();
	});

	it("brings the last tag back to correct it with Backspace", async () => {
		const { user, host, field } = await setup();
		await user.type(field, "ana@x.cl,beto@x,");

		await user.type(field, "{Backspace}");
		expect(field).toHaveValue("beto@x");
		expect(shownTags()).toHaveLength(1);

		await user.type(field, ".cl,");
		expect(host.emails()).toEqual(["ana@x.cl", "beto@x.cl"]);
	});
});
