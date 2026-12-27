import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";

import {
	UiIconButton,
	type UiIconButtonShape,
	type UiIconButtonSize,
	type UiIconButtonVariant
} from "./ui-icon-button";

@Component({
	imports: [UiIconButton],
	template: `
		<button uiIconButton aria-label="Cerrar">x</button>
		<button
			uiIconButton
			[shape]="shape()"
			[size]="size()"
			[variant]="variant()"
			aria-label="Agregar asiento"
		>
			+
		</button>
	`
})
class Host {
	readonly shape = signal<UiIconButtonShape>("rounded");
	readonly size = signal<UiIconButtonSize>("md");
	readonly variant = signal<UiIconButtonVariant>("ghost");
}

describe("UiIconButton", () => {
	function render() {
		const fixture = TestBed.createComponent(Host);
		fixture.detectChanges();
		const [plain, configured] = Array.from(
			(fixture.nativeElement as HTMLElement).querySelectorAll("button")
		);
		return { fixture, plain, configured };
	}

	it("is a round, ghost, medium icon button by default", () => {
		const { plain } = render();

		expect(plain.classList).toContain("ui-icon-button");
		expect(plain.getAttribute("data-shape")).toBe("circle");
		expect(plain.getAttribute("data-variant")).toBe("ghost");
		expect(plain.getAttribute("data-size")).toBe("md");
		expect(plain.getAttribute("aria-label")).toBe("Cerrar");
	});

	it("keeps the rounded shape when it is asked for", () => {
		const { configured } = render();

		expect(configured.getAttribute("data-shape")).toBe("rounded");
	});

	it("switches shape, size and variant", () => {
		const { fixture, configured } = render();
		fixture.componentInstance.shape.set("circle");
		fixture.componentInstance.size.set("xl");
		fixture.componentInstance.variant.set("primary");
		fixture.detectChanges();

		expect(configured.getAttribute("data-shape")).toBe("circle");
		expect(configured.getAttribute("data-size")).toBe("xl");
		expect(configured.getAttribute("data-variant")).toBe("primary");
	});

	it("offers an outline variant for navigation arrows", () => {
		const { fixture, configured } = render();
		fixture.componentInstance.variant.set("outline");
		fixture.componentInstance.size.set("lg");
		fixture.detectChanges();

		expect(configured.getAttribute("data-variant")).toBe("outline");
		expect(configured.getAttribute("data-size")).toBe("lg");
	});
});
