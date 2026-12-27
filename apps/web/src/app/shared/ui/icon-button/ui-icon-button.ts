import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { NgpButton } from "ng-primitives/button";

export type UiIconButtonSize = "md" | "lg" | "xl";
export type UiIconButtonShape = "rounded" | "circle";
export type UiIconButtonVariant = "ghost" | "outline" | "primary";

@Component({
	selector: "button[uiIconButton], a[uiIconButton]",
	template: "<ng-content />",
	changeDetection: ChangeDetectionStrategy.OnPush,
	hostDirectives: [{ directive: NgpButton, inputs: ["disabled"] }],
	host: {
		class: "ui-icon-button",
		"[attr.data-size]": "size()",
		"[attr.data-shape]": "shape()",
		"[attr.data-variant]": "variant()"
	}
})
export class UiIconButton {
	readonly size = input<UiIconButtonSize>("md");
	readonly shape = input<UiIconButtonShape>("circle");
	readonly variant = input<UiIconButtonVariant>("ghost");
}
