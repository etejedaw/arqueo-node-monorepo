import { computed, Directive, input } from "@angular/core";

export type UiEyebrowTone = "muted" | "brand";

const TONE_CLASSES: Record<UiEyebrowTone, string> = {
	muted: "text-fg-muted",
	brand: "text-brand"
};

@Directive({
	selector: "[uiEyebrow]",
	host: {
		class: "block text-sm leading-tight font-medium",
		"[class]": "toneClass()"
	}
})
export class UiEyebrow {
	readonly tone = input<UiEyebrowTone>("muted");

	protected readonly toneClass = computed(() => TONE_CLASSES[this.tone()]);
}
